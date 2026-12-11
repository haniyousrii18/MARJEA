import { ENV } from '../../config/env.js';
import { ProviderError } from './types.js';

/**
 * The boundary between the patient assistant and any language-model provider. A provider receives a system
 * instruction, a short conversation and a JSON schema, and returns ONE structured object. It gets no tools, no database
 * access and no way to write anything: the server turns the object into a reply after validating it.
 */
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface JsonSchema {
  type: 'object';
  properties: Record<string, unknown>;
  required?: string[];
}

export interface StructuredRequest {
  system: string;
  messages: ChatMessage[];
  schemaName: string;
  schemaDescription: string;
  schema: JsonSchema;
  maxTokens: number;
}

export interface ChatProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  complete(req: StructuredRequest): Promise<unknown>;
}

/** The SDK loads only when a call is made, so a machine without it can still start the API. */
async function loadAnthropic(): Promise<any> {
  try {
    const mod: any = await import('@anthropic-ai/sdk');
    return mod.default?.default ?? mod.default ?? mod;
  } catch {
    throw new ProviderError('NOT_CONFIGURED', 'The AI SDK is not installed. Run npm install.');
  }
}

class AnthropicChat implements ChatProvider {
  readonly name = 'anthropic';
  readonly model = ENV.AI_MODEL || 'claude-sonnet-5-5';
  isConfigured() {
    return ENV.AI_PROVIDER === 'anthropic' && ENV.ANTHROPIC_API_KEY.length > 0;
  }
  async complete(req: StructuredRequest): Promise<unknown> {
    if (!this.isConfigured()) throw new ProviderError('NOT_CONFIGURED', 'The AI provider is not configured.');
    const Client = await loadAnthropic();
    const client = new Client({ apiKey: ENV.ANTHROPIC_API_KEY, timeout: ENV.AI_CHAT_TIMEOUT_MS, maxRetries: 1 });
    let message: any;
    try {
      message = await client.messages.create({
        model: this.model,
        max_tokens: req.maxTokens,
        system: req.system,
        tools: [{ name: req.schemaName, description: req.schemaDescription, input_schema: req.schema }],
        tool_choice: { type: 'tool', name: req.schemaName },
        messages: req.messages,
      });
    } catch (err: any) {
      const status = err?.status;
      if (status === 401 || status === 403) throw new ProviderError('AUTH', 'The AI provider rejected the credentials.');
      if (status === 429) throw new ProviderError('RATE_LIMIT', 'The AI provider is rate limiting requests.');
      if (status === 404) throw new ProviderError('MODEL_NOT_FOUND', 'The AI provider does not know this model.');
      if (status === 400) throw new ProviderError('BAD_REQUEST', 'The AI provider rejected the request.');
      if (err?.name === 'APIConnectionTimeoutError') throw new ProviderError('TIMEOUT', 'The AI provider timed out.');
      throw new ProviderError('PROVIDER_ERROR', 'The AI provider request failed.');
    }
    const block = message?.content?.find((b: any) => b.type === 'tool_use');
    if (!block) throw new ProviderError('INVALID_OUTPUT', 'The provider returned no structured result.');
    return block.input;
  }
}

/** Gemini's responseSchema wants upper-case type names; this converts the small JSON-schema subset used here. */
export function toGeminiSchema(schema: any): any {
  if (!schema || typeof schema !== 'object') return schema;
  const out: any = {};
  if (schema.type) out.type = String(schema.type).toUpperCase();
  if (schema.enum) out.enum = schema.enum;
  if (schema.description) out.description = schema.description;
  if (schema.properties) {
    out.properties = Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, toGeminiSchema(v)]));
  }
  if (schema.items) out.items = toGeminiSchema(schema.items);
  if (schema.required) out.required = schema.required;
  return out;
}


/**
 * Least-thinking config per model generation. Flash-Lite already defaults to minimal
 * thinking and gateways send it NO thinkingConfig — an explicit thinkingLevel can itself
 * be rejected (400) on some Lite models, so Lite gets none. Gemini 2.x takes
 * thinkingBudget (0 = off); other Gemini 3+ / -latest aliases take thinkingLevel LOW
 * (MINIMAL is not accepted by every Flash). Exactly one field is ever sent.
 */
export function thinkingConfigFor(model: string) {
  if (/lite/.test(model)) return undefined;
  const version = model.match(/gemini-(\d+)\./);
  if (version && Number(version[1]) <= 2) return { thinkingBudget: 0 };
  return { thinkingLevel: 'LOW' };
}

/** Request body for one Gemini structured call. Exported for tests (thinking must stay OFF: see below). */
export function geminiBody(model: string, req: StructuredRequest) {
  return {
    systemInstruction: { parts: [{ text: req.system }] },
    contents: req.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: toGeminiSchema(req.schema),
      maxOutputTokens: req.maxTokens,
      temperature: 0.2,
      // The reply is a short structured object grounded in text we already selected; prolonged model
      // "thinking" only adds seconds of latency (and free-tier timeouts) without improving it.
      ...(thinkingConfigFor(model) ? { thinkingConfig: thinkingConfigFor(model) } : {}),
    },
  };
}

class GeminiChat implements ChatProvider {
  readonly name = 'gemini';
  readonly model = ENV.AI_MODEL || 'gemini-flash-lite-latest';
  isConfigured() {
    return ENV.AI_PROVIDER === 'gemini' && ENV.GEMINI_API_KEY.length > 0;
  }
  async complete(req: StructuredRequest): Promise<unknown> {
    if (!this.isConfigured()) throw new ProviderError('NOT_CONFIGURED', 'The AI provider is not configured.');
    // One automatic retry on a transient stall (timeout / rate limit) so the patient does not have to
    // re-send the question by hand. Other failures (auth, bad request, bad output) fail immediately.
    try {
      return await this.attempt(req);
    } catch (err) {
      const code = err instanceof ProviderError ? err.code : '';
      if (code !== 'TIMEOUT' && code !== 'RATE_LIMIT') throw err;
      await new Promise((r) => setTimeout(r, 800));
      return this.attempt(req);
    }
  }
  private async attempt(req: StructuredRequest): Promise<unknown> {
    const body = geminiBody(this.model, req);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ENV.AI_CHAT_TIMEOUT_MS);
    let res: Response;
    try {
      // The key travels in a header, never in the URL.
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ENV.GEMINI_API_KEY },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err: any) {
      throw new ProviderError(err?.name === 'AbortError' ? 'TIMEOUT' : 'PROVIDER_ERROR', err?.name === 'AbortError' ? 'The AI provider timed out.' : 'The AI provider request failed.');
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      // Log the provider's own error message server-side so a bare BAD_REQUEST is diagnosable
      // from the backend terminal. Sanitized: status + error.message only, capped — never the
      // API key, never the request body or patient content. User-facing errors stay unchanged.
      const detail: any = await res.json().catch(() => null);
      const providerMessage = String(detail?.error?.message ?? '').slice(0, 300);
      const providerStatus = String(detail?.error?.status ?? '').slice(0, 60);
      console.error(`[AI] gemini ${this.model} HTTP ${res.status}${providerStatus ? ` ${providerStatus}` : ''}${providerMessage ? `: ${providerMessage}` : ''}`);
      if (res.status === 401 || res.status === 403) throw new ProviderError('AUTH', 'The AI provider rejected the credentials.');
      if (res.status === 429) throw new ProviderError('RATE_LIMIT', 'The AI provider is rate limiting requests.');
      if (res.status === 404) throw new ProviderError('MODEL_NOT_FOUND', 'The AI provider does not know this model.');
      if (res.status === 400) throw new ProviderError('BAD_REQUEST', 'The AI provider rejected the request.');
      throw new ProviderError('PROVIDER_ERROR', 'The AI provider request failed.');
    }
    try {
      const json: any = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text ?? '').join('') ?? '';
      return JSON.parse(text);
    } catch {
      throw new ProviderError('INVALID_OUTPUT', 'The provider returned no structured result.');
    }
  }
}

/** The configured chat provider, or null when AI is off. Add a provider by implementing ChatProvider and selecting it here. */
export function getChatProvider(): ChatProvider | null {
  if (ENV.AI_PROVIDER === 'anthropic') return new AnthropicChat();
  if (ENV.AI_PROVIDER === 'gemini') return new GeminiChat();
  return null;
}

export function chatStatus() {
  const p = getChatProvider();
  const configured = !!p?.isConfigured();
  return { configured, provider: configured ? p!.name : null, model: configured ? p!.model : null };
}
