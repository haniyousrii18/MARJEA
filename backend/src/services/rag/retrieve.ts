import { query } from '../../config/db.js';
import { expandQuery } from './synonyms.js';
import { embedQuery } from './embed.js';
import { RAG_MIN_KEYWORD, RAG_MIN_SCORE, RAG_MIN_VECTOR, RAG_STRONG_VECTOR, RAG_TOP_K, RAG_VECTOR_WEIGHT, type Audience, type KnowledgeLang } from './config.js';

/**
 * Hybrid retrieval over the knowledge library:
 *   score = VECTOR_WEIGHT * cosine(embedding) + (1 - VECTOR_WEIGHT) * keywordOverlap
 * Keyword overlap reuses the spirit of the bilingual record search (services/search): case-folded tokens,
 * Arabic and Latin words both kept. The audience filter is applied in SQL before any scoring, so a patient
 * query can never rank a clinician chunk (and the reverse) — separation is structural, not a post-filter.
 *
 * This module returns PASSAGES WITH CITATIONS ONLY. It writes nothing, reads no patient record, and calls no
 * AI provider; turning passages into a generated answer is the (separately gated) job of services/ai.
 */

export interface KnowledgeChunkRow {
  chunk_id: string;
  heading: string | null;
  content: string;
  embedding: number[];
  language: KnowledgeLang;
  source_slug: string;
  title: string;
  publisher: string;
  url: string;
  audience: Audience;
}

export interface RankedPassage {
  chunkId: string;
  heading: string | null;
  content: string;
  language: KnowledgeLang;
  score: number;
  vectorScore: number;
  keywordScore: number;
  source: { slug: string; title: string; publisher: string; url: string; audience: Audience };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'how', 'what', 'when', 'should', 'i', 'do', 'does', 'can',
  'في', 'من', 'الي', 'علي', 'ما', 'كيف', 'هل', 'ان', 'هو', 'هي', 'لا', 'لم', 'عند', 'بعد', 'قبل', 'عن', 'مع', 'ايه', 'يعني', 'عاوز', 'عايز', 'ازاي', 'ليه', 'امتي', 'فين', 'مين', 'اعمل', 'اكتب', 'لازم', 'كده', 'ده', 'دي',
]);

/**
 * Arabic normalization for keyword matching: diacritics/tatweel removed, ة→ه, ى→ي, hamza carriers folded
 * (إ أ آ→ا, ؤ→و, ئ→ي). Patients type "الكليه" and "الكلى" and "الكُلْيَة" for the same word; the library
 * should match all of them. Latin text is only lower-cased.
 */
export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

export function tokenize(text: string): string[] {
  return (normalizeArabic(text).match(/[\p{L}\p{N}]+/gu) ?? [])
    // Strip the definite article ال from longer Arabic words so "الكوليسترول" matches "كوليسترول".
    .map((t) => (t.length > 4 && t.startsWith('ال') ? t.slice(2) : t))
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/** Share of distinct question tokens that appear in the passage (0..1). */
export function keywordOverlap(question: string, content: string): number {
  const q = new Set(tokenize(question));
  if (q.size === 0) return 0;
  const c = new Set(tokenize(content));
  let hit = 0;
  for (const t of q) if (c.has(t)) hit++;
  return hit / q.size;
}

/**
 * Pure ranking core (unit-tested without a database): filters by audience (defence in depth on top of the SQL
 * filter), scores, drops everything below the minimum score, and returns at most topK passages.
 */
export function rankChunks(
  rows: KnowledgeChunkRow[],
  question: string,
  questionEmbedding: number[],
  opts: { audience: Audience; language?: KnowledgeLang; topK?: number; minScore?: number },
): RankedPassage[] {
  const topK = opts.topK ?? RAG_TOP_K;
  const minScore = opts.minScore ?? RAG_MIN_SCORE;
  const scored: RankedPassage[] = [];
  for (const r of rows) {
    if (r.audience !== opts.audience) continue;
    if (opts.language && r.language !== opts.language) continue;
    const vectorScore = cosineSimilarity(questionEmbedding, r.embedding);
    const keywordScore = keywordOverlap(question, r.content);
    const score = RAG_VECTOR_WEIGHT * vectorScore + (1 - RAG_VECTOR_WEIGHT) * keywordScore;
    // Acceptance rule (see config.ts): strong semantic match alone, or solid combined match with vocabulary.
    const accepted = vectorScore >= RAG_STRONG_VECTOR || (score >= minScore && keywordScore >= RAG_MIN_KEYWORD && vectorScore >= RAG_MIN_VECTOR);
    if (!accepted) continue;
    scored.push({
      chunkId: r.chunk_id,
      heading: r.heading,
      content: r.content,
      language: r.language,
      score,
      vectorScore,
      keywordScore,
      source: { slug: r.source_slug, title: r.title, publisher: r.publisher, url: r.url, audience: r.audience },
    });
  }
  return scored.sort((x, y) => y.score - x.score).slice(0, topK);
}

// The library is small and changes only on ingest, so chunks are cached in memory briefly instead of
// re-reading every embedding from the database on each question.
const CHUNK_CACHE_TTL_MS = 60_000;
const chunkCache = new Map<string, { at: number; rows: KnowledgeChunkRow[] }>();
export function clearChunkCache(): void {
  chunkCache.clear();
}

async function loadChunks(audience: Audience, language?: KnowledgeLang): Promise<KnowledgeChunkRow[]> {
  const cacheKey = `${audience}:${language ?? 'all'}`;
  const hit = chunkCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CHUNK_CACHE_TTL_MS) return hit.rows;
  const res = await query(
    `SELECT c.id AS chunk_id, c.heading, c.content, c.embedding, c.language,
            s.slug AS source_slug, s.title, s.publisher, s.url, s.audience
       FROM knowledge_chunks c
       JOIN knowledge_sources s ON s.id = c.source_id
      WHERE s.audience = $1 ${language ? 'AND c.language = $2' : ''}`,
    language ? [audience, language] : [audience],
  );
  const rows = res.rows as KnowledgeChunkRow[];
  chunkCache.set(cacheKey, { at: Date.now(), rows });
  return rows;
}

export interface KnowledgeSearchResult {
  passages: RankedPassage[];
  /** True when nothing cleared the minimum score: the honest answer is "not in the library", never a guess. */
  notFound: boolean;
}

/** Full retrieval: embed the question locally, load this audience's chunks, rank. No provider, no record data. */
export async function searchKnowledge(
  question: string,
  opts: { audience: Audience; language?: KnowledgeLang; topK?: number; minScore?: number },
): Promise<KnowledgeSearchResult> {
  const q = question.trim();
  if (!q) return { passages: [], notFound: true };
  // Dialect/abbreviation expansion (LDL, السكر التراكمي, صايم…) before both embedding and keyword scoring.
  const expanded = expandQuery(q, normalizeArabic);
  const [embedding, rows] = await Promise.all([embedQuery(expanded), loadChunks(opts.audience, opts.language)]);
  const passages = rankChunks(rows, expanded, embedding, opts);
  return { passages, notFound: passages.length === 0 };
}
