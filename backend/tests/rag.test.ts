import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { as } from './helpers.js';
import { chunkText, chunkSections } from '../src/services/rag/chunk.js';
import { cosineSimilarity, keywordOverlap, normalizeArabic, rankChunks, tokenize, type KnowledgeChunkRow } from '../src/services/rag/retrieve.js';
import { expandQuery } from '../src/services/rag/synonyms.js';
import { ENV } from '../src/config/env.js';

// Pure ranking/chunking tests use synthetic vectors — no model, no database — plus route-guard tests.
// The DB-backed retrieval quality is measured by `npm run rag:eval` over the golden set (see scripts/rag-eval.ts).

const row = (over: Partial<KnowledgeChunkRow>): KnowledgeChunkRow => ({
  chunk_id: 'c1',
  heading: 'H',
  content: 'fasting blood test preparation water eight hours',
  embedding: [1, 0, 0],
  language: 'en',
  source_slug: 'fasting-en',
  title: 'Fasting',
  publisher: 'MedlinePlus',
  url: 'https://medlineplus.gov/',
  audience: 'patient',
  ...over,
});

describe('chunking', () => {
  it('keeps a short section as one chunk with its heading', () => {
    const out = chunkText('one two three', 'Head');
    expect(out).toEqual([{ heading: 'Head', content: 'one two three' }]);
  });

  it('splits a long section into overlapping chunks within the target size', () => {
    const words = Array.from({ length: 1000 }, (_, i) => `w${i}`);
    const out = chunkText(words.join(' '), null, 400, 50);
    expect(out.length).toBeGreaterThanOrEqual(3);
    for (const piece of out.slice(0, -1)) expect(piece.content.split(' ').length).toBeLessThanOrEqual(400);
    // overlap: the second chunk starts before the first one ended
    expect(out[1].content.startsWith('w350')).toBe(true);
  });

  it('chunks every section and preserves headings', () => {
    const out = chunkSections([
      { heading: 'A', text: 'alpha beta' },
      { heading: 'B', text: 'gamma delta' },
    ]);
    expect(out.map((c) => c.heading)).toEqual(['A', 'B']);
  });
});

describe('ranking core', () => {
  it('cosine similarity is 1 for identical vectors and 0 for orthogonal ones', () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([], [])).toBe(0);
  });

  it('keyword overlap counts shared content tokens', () => {
    expect(keywordOverlap('fasting blood test', 'the fasting blood test needs water')).toBe(1);
    expect(keywordOverlap('chocolate cake recipe', 'fasting blood test preparation')).toBe(0);
  });

  it('ranks the matching passage first and returns its citation', () => {
    const rows = [
      row({ chunk_id: 'a', content: 'unrelated text about cake frosting recipes', embedding: [0, 1, 0], source_slug: 'cake-en' }),
      row({ chunk_id: 'b' }),
    ];
    const out = rankChunks(rows, 'fasting blood test preparation', [1, 0, 0], { audience: 'patient', language: 'en' });
    expect(out[0].chunkId).toBe('b');
    expect(out[0].source).toMatchObject({ slug: 'fasting-en', publisher: 'MedlinePlus' });
  });

  it('never returns the other audience, even for a perfect vector match', () => {
    const rows = [row({ audience: 'clinician', source_slug: 'clin-en' })];
    expect(rankChunks(rows, 'fasting blood test', [1, 0, 0], { audience: 'patient' })).toEqual([]);
    expect(rankChunks(rows, 'fasting blood test', [1, 0, 0], { audience: 'clinician' })).toHaveLength(1);
  });

  it('respects the language filter', () => {
    const rows = [row({ language: 'ar', source_slug: 'fasting-ar' })];
    expect(rankChunks(rows, 'fasting blood test', [1, 0, 0], { audience: 'patient', language: 'en' })).toEqual([]);
  });

  it('rejects weak matches instead of guessing (threshold behaviour)', () => {
    // Orthogonal vector and no shared vocabulary: nothing may come back.
    const rows = [row({ content: 'completely different subject matter', embedding: [0, 1, 0] })];
    expect(rankChunks(rows, 'fasting blood test', [1, 0, 0], { audience: 'patient' })).toEqual([]);
  });
});

describe('knowledge routes: guards', () => {
  it('patient knowledge search requires a signed-in patient', async () => {
    const res = await request(app).post('/api/assistant/knowledge-search').send({ question: 'fasting?' });
    expect(res.status).toBe(401);
  });

  it('patient knowledge search refuses the clinician audience', async () => {
    const token = await as.patient();
    const res = await request(app)
      .post('/api/assistant/knowledge-search')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'hypertension guidelines', audience: 'clinician' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('AUDIENCE_FORBIDDEN');
  });

  it('clinician knowledge search is not reachable with a patient bearer token alone', async () => {
    const token = await as.patient();
    const res = await request(app)
      .post('/api/clinician-knowledge/search')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'hypertension grading' });
    // Either disabled (no placeholder token configured) or unauthorised: never 200 for a patient session.
    expect([401, 503]).toContain(res.status);
  });

  it('clinician knowledge search rejects a wrong session token when configured', async () => {
    const original = ENV.CLINICIAN_SESSION_TOKEN;
    ENV.CLINICIAN_SESSION_TOKEN = 'test-session-token';
    try {
      const res = await request(app)
        .post('/api/clinician-knowledge/search')
        .set('X-Clinician-Session', 'wrong-token')
        .send({ question: 'hypertension grading' });
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('CLINICIAN_SESSION_REQUIRED');
    } finally {
      ENV.CLINICIAN_SESSION_TOKEN = original;
    }
  });
});

describe('Arabic search quality', () => {
  it('normalizes ة/ه, ى/ي, hamza forms and diacritics', () => {
    expect(normalizeArabic('الكُلْيَة')).toBe('الكليه');
    expect(normalizeArabic('إلى')).toBe('الي');
    expect(tokenize('الكوليسترول')).toContain('كوليسترول');
    expect(keywordOverlap('وظايف الكليه', 'وظائف الكلى والكرياتينين')).toBeGreaterThan(0);
  });

  it('expands dialect and abbreviations to library vocabulary', () => {
    expect(expandQuery('يعني ايه LDL في تحليل الدم', normalizeArabic)).toContain('الكوليسترول الضار');
    expect(expandQuery('السكر التراكمي عندي عالي', normalizeArabic)).toContain('HbA1c');
    expect(expandQuery('سؤال عادي تماما', normalizeArabic)).toBe('سؤال عادي تماما');
  });
});
