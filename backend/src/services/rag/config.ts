import path from 'path';

/**
 * RAG (retrieval over the reviewed knowledge library) configuration.
 *
 * Everything here is LOCAL: the embedding model runs on this server via @huggingface/transformers — the same
 * library the translation engine already uses — so no AI provider key is involved and nothing leaves the
 * server. The generation layer (turning retrieved passages into a written answer) stays behind the existing
 * AI provider boundary in services/ai and is NOT part of this module; retrieval works fully on its own.
 */
export const RAG_EMBEDDING_MODEL = process.env.RAG_EMBEDDING_MODEL || 'Xenova/multilingual-e5-small';
export const RAG_EMBEDDING_DIM = 384; // multilingual-e5-small and paraphrase-multilingual-MiniLM-L12-v2 are both 384-dim
export const RAG_MODEL_DIR = path.resolve(process.cwd(), process.env.RAG_MODEL_DIR || 'models/rag');

/**
 * Acceptance rule for a passage (calibrated on the golden set with multilingual-e5-small, whose raw cosine
 * runs high — ~0.69–0.79 even for unrelated questions): a passage is accepted when it clears the combined
 * floor AND either shares real vocabulary with the question (keyword >= RAG_MIN_KEYWORD) or is a very strong
 * vector match on its own (>= RAG_STRONG_SCORE). Anything else is honestly "not in the library".
 */
export const RAG_MIN_SCORE = Number(process.env.RAG_MIN_SCORE || '0.60');
export const RAG_MIN_KEYWORD = Number(process.env.RAG_MIN_KEYWORD || '0.25');
export const RAG_STRONG_SCORE = Number(process.env.RAG_STRONG_SCORE || '0.80');
export const RAG_TOP_K = Number(process.env.RAG_TOP_K || '5');

/** Weight of vector similarity vs keyword overlap in the hybrid rank (they sum to 1). */
export const RAG_VECTOR_WEIGHT = 0.75;

export type Audience = 'patient' | 'clinician';
export type KnowledgeLang = 'ar' | 'en';
