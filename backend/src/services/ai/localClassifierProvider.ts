import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { AnalyzeInput, DocumentAnalysis, DocumentAnalysisProvider, DOCUMENT_TYPES, ProviderError, SuggestedDocumentType } from './types.js';

/**
 * Local deep-learning document classifier — a DistilBERT-multilingual model fine-tuned by the team on a
 * SYNTHETIC template-generated dataset (see ml/ in the repository: generate_dataset.py, train.py, REPORT.md),
 * exported to ONNX and run entirely on this server via @huggingface/transformers. No file ever leaves the
 * server and no API key exists.
 *
 * Honest scope, by design:
 * - It classifies the document TYPE only (a suggestion with a confidence). It extracts NO facts — `facts`
 *   is always empty; fact extraction remains the job of the external providers.
 * - It reads the embedded text layer of PDFs. Scanned images and image-only PDFs need OCR, which this
 *   provider does not have: those fail with UNREADABLE instead of guessing.
 * - Enable with AI_PROVIDER=local after placing the exported model in models/classifier
 *   (ml/export_onnx.py; the folder is not committed, like the translation models).
 */
export const CLASSIFIER_MODEL_DIR = path.resolve(process.cwd(), process.env.CLASSIFIER_MODEL_DIR || 'models/classifier');
const MODEL_NAME = 'marjea-doc-classifier/distilbert-multilingual-finetuned (local ONNX)';

export function classifierModelPresent(dir = CLASSIFIER_MODEL_DIR): boolean {
  return fs.existsSync(path.join(dir, 'config.json')) && fs.existsSync(path.join(dir, 'onnx', 'model.onnx'));
}

/** Extracts the text layer of a PDF: inflates FlateDecode streams and collects Tj/TJ string operands. */
export function extractPdfText(buffer: Buffer): string {
  const chunks: string[] = [];
  const raw = buffer.toString('latin1');
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;
  const collect = (s: string) => {
    const textRe = /\(((?:\\.|[^\\()])*)\)\s*(?:Tj|TJ|')/g;
    let t: RegExpExecArray | null;
    while ((t = textRe.exec(s))) {
      chunks.push(t[1].replace(/\\([()\\])/g, '$1').replace(/\\n/g, ' '));
    }
  };
  while ((m = streamRe.exec(raw))) {
    const data = Buffer.from(m[1], 'latin1');
    try {
      collect(zlib.inflateSync(data).toString('latin1'));
    } catch {
      collect(m[1]); // uncompressed stream
    }
  }
  if (chunks.length === 0) collect(raw);
  return chunks.join(' ').replace(/\s+/g, ' ').trim().slice(0, 8000);
}

type Pipe = (text: string, opts?: Record<string, unknown>) => Promise<Array<{ label: string; score: number }>>;
let pipePromise: Promise<Pipe> | null = null;

async function loadClassifier(): Promise<Pipe> {
  if (!pipePromise) {
    pipePromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = CLASSIFIER_MODEL_DIR;
      env.allowRemoteModels = false; // local files only — this provider never touches the network
      const pipe = await pipeline('text-classification', CLASSIFIER_MODEL_DIR as any, {} as any);
      return pipe as unknown as Pipe;
    })();
    pipePromise.catch(() => (pipePromise = null));
  }
  return pipePromise;
}

export class LocalClassifierProvider implements DocumentAnalysisProvider {
  readonly name = 'local';
  readonly model = MODEL_NAME;

  isConfigured(): boolean {
    return classifierModelPresent();
  }

  async analyze(input: AnalyzeInput): Promise<DocumentAnalysis> {
    if (!this.isConfigured()) throw new ProviderError('NOT_CONFIGURED', 'The local classifier model is not installed. Run ml/export_onnx.py and copy the model to models/classifier.');
    if (input.mimeType !== 'application/pdf') {
      throw new ProviderError('UNREADABLE', 'The local classifier reads text-layer PDFs only; image OCR is not available locally.');
    }
    const text = extractPdfText(input.buffer);
    if (text.length < 20) {
      throw new ProviderError('UNREADABLE', 'No readable text layer was found in this PDF; the local classifier cannot read scanned images.');
    }
    let out: Array<{ label: string; score: number }>;
    try {
      const pipe = await loadClassifier();
      out = await pipe(text.slice(0, 1500), { top_k: 1 } as any);
    } catch (err) {
      throw new ProviderError('PROVIDER_ERROR', `The local classifier failed to run: ${(err as Error).message?.slice(0, 120)}`);
    }
    const top = out?.[0];
    const documentType = (DOCUMENT_TYPES as readonly string[]).includes(top?.label ?? '') ? (top!.label as SuggestedDocumentType) : 'other';
    return {
      documentType,
      documentTypeConfidence: typeof top?.score === 'number' ? Math.round(top.score * 1000) / 1000 : null,
      pageCount: null,
      facts: [], // classification only — see the header comment
      model: MODEL_NAME,
    };
  }
}
