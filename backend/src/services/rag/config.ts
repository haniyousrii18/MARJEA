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
export const RAG_EMBEDDING_DIM = Number(process.env.RAG_EMBEDDING_DIM || '384'); // e5-small/MiniLM: 384; e5-base/mpnet: 768
export const RAG_MODEL_DIR = path.resolve(process.cwd(), process.env.RAG_MODEL_DIR || 'models/rag');

/**
 * Acceptance rule for a passage, calibrated on the expanded golden set (108 questions, 63% Arabic) with
 * multilingual-e5-small: answerable questions' best vector match ran 0.85–0.94 (one dialect outlier 0.80),
 * off-topic controls topped out at 0.81. A passage is accepted when it is a strong semantic match on its own
 * (vector >= RAG_STRONG_VECTOR), or a solid combined match with real shared vocabulary
 * (score >= RAG_MIN_SCORE, keyword >= RAG_MIN_KEYWORD, vector >= RAG_MIN_VECTOR). Anything else is honestly
 * "not in the library".
 */
export const RAG_MIN_SCORE = Number(process.env.RAG_MIN_SCORE || '0.70');
export const RAG_MIN_KEYWORD = Number(process.env.RAG_MIN_KEYWORD || '0.30');
export const RAG_STRONG_VECTOR = Number(process.env.RAG_STRONG_VECTOR || '0.84');
export const RAG_MIN_VECTOR = Number(process.env.RAG_MIN_VECTOR || '0.81');
export const RAG_TOP_K = Number(process.env.RAG_TOP_K || '5');

/** Weight of vector similarity vs keyword overlap in the hybrid rank (they sum to 1). */
export const RAG_VECTOR_WEIGHT = Number(process.env.RAG_VECTOR_WEIGHT || '0.9');

export type Audience = 'patient' | 'clinician';
export type KnowledgeLang = 'ar' | 'en';
