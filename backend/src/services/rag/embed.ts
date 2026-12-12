import { RAG_EMBEDDING_MODEL, RAG_MODEL_DIR } from './config.js';

/**
 * Local embeddings via @huggingface/transformers (feature-extraction), following the same pattern as the
 * translation engine in services/translation/localEngine.ts: one lazily loaded pipeline, inferences queued
 * one at a time because the runtime is CPU-bound.
 *
 * The default model is Xenova/multilingual-e5-small (384 dimensions, strong Arabic+English). E5 models are
 * trained with instruction prefixes, so passages are embedded as "passage: …" and questions as "query: …".
 * The model is downloaded ONCE (by `npm run rag:ingest` or the first search) into RAG_MODEL_DIR; it is not
 * committed to the repository.
 */
type Pipe = (text: string, opts?: Record<string, unknown>) => Promise<{ data: Float32Array | number[] }>;

let pipePromise: Promise<Pipe> | null = null;

async function load(): Promise<Pipe> {
  if (!pipePromise) {
    pipePromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = RAG_MODEL_DIR;
      const pipe = await pipeline('feature-extraction', RAG_EMBEDDING_MODEL, { dtype: 'q8' } as any);
      return pipe as unknown as Pipe;
    })();
    pipePromise.catch(() => (pipePromise = null));
  }
  return pipePromise;
}

let chain: Promise<unknown> = Promise.resolve();
function run<T>(work: () => Promise<T>): Promise<T> {
  const next = chain.then(work, work);
  chain = next.catch(() => undefined);
  return next;
}

async function embedRaw(text: string): Promise<number[]> {
  return run(async () => {
    const pipe = await load();
    const out = await pipe(text, { pooling: 'mean', normalize: true });
    return Array.from(out.data as Float32Array, (v) => Number(v));
  });
}

/** Embeds a library passage (stored at ingest time). */
export const embedPassage = (text: string) => embedRaw(`passage: ${text}`);
/** Embeds a search question (used at retrieval time). */
export const embedQuery = (text: string) => embedRaw(`query: ${text}`);

/**
 * Warms the embedding model at server startup so the first patient question does not pay model-load time.
 * Only when the model is already downloaded (cache dir exists): a fresh machine downloads it via
 * `npm run rag:ingest`, not silently at boot. Fire-and-forget; failures are logged, never fatal.
 */
export function warmEmbeddings(): void {
  import('fs')
    .then(({ existsSync }) => {
      if (!existsSync(RAG_MODEL_DIR)) return;
      return embedQuery('warm up');
    })
    .catch((err) => console.error('[rag] embedding warm-up failed:', err?.message));
}
