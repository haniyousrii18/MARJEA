import { ENV } from '../../config/env.js';
import { AnthropicProvider } from './anthropicProvider.js';
import { GeminiProvider } from './geminiProvider.js';
import { LocalClassifierProvider } from './localClassifierProvider.js';
import { DocumentAnalysisProvider } from './types.js';

/**
 * The configured provider, or null when AI processing is off. To add another provider, implement
 * DocumentAnalysisProvider and select it here by AI_PROVIDER; the document workflow does not change.
 * 'local' is the team's own fine-tuned document classifier (ml/): it runs on this server, sends nothing
 * anywhere, and suggests a document TYPE only — it extracts no facts.
 */
export function getProvider(): DocumentAnalysisProvider | null {
  if (ENV.AI_PROVIDER === 'anthropic') return new AnthropicProvider();
  if (ENV.AI_PROVIDER === 'gemini') return new GeminiProvider();
  if (ENV.AI_PROVIDER === 'local') return new LocalClassifierProvider();
  return null;
}

export function aiStatus() {
  const provider = getProvider();
  const configured = !!provider?.isConfigured();
  return {
    configured,
    provider: configured ? provider!.name : null,
    model: configured ? provider!.model : null,
    // Where the file goes when processing runs. 'external_provider' = it is sent to a third-party API;
    // 'local_model' = it is processed by the team's own model on this server and never leaves it.
    dataHandling: configured ? (provider!.name === 'local' ? ('local_model' as const) : ('external_provider' as const)) : ('none' as const),
  };
}
