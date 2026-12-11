import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../src/config/db.js';
import { searchKnowledge } from '../src/services/rag/retrieve.js';
import type { Audience, KnowledgeLang } from '../src/services/rag/config.js';

/**
 * `npm run rag:eval` — retrieval evaluation over the golden question set.
 * For every question it reports the top-1 source and whether the expected source appears in the top 5
 * (Recall@5 / hit rate). Questions with expectedSlug=null are off-topic controls: the honest result is
 * "not found" (empty passages), counted separately as correct rejections.
 */
interface GoldenItem {
  question: string;
  language: KnowledgeLang;
  audience: Audience;
  expectedSlug: string | null;
}

async function main() {
  const goldenPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/services/rag/eval/golden.json');
  const golden = JSON.parse(fs.readFileSync(goldenPath, 'utf-8')) as GoldenItem[];
  let hits = 0;
  let answerable = 0;
  let reciprocalRankSum = 0;
  const perLang: Record<string, { hits: number; total: number; rr: number }> = {};
  let rejections = 0;
  let rejectionTotal = 0;
  const misses: string[] = [];

  for (const item of golden) {
    const { passages } = await searchKnowledge(item.question, { audience: item.audience, language: item.language, topK: 5 });
    const slugs = passages.map((p) => p.source.slug);
    if (item.expectedSlug === null) {
      rejectionTotal++;
      const ok = passages.length === 0;
      if (ok) rejections++;
      console.log(`${ok ? 'REJECT-OK ' : 'REJECT-FAIL'} | ${item.question} -> [${slugs.join(', ') || '∅'}]`);
      continue;
    }
    answerable++;
    const rank = slugs.indexOf(item.expectedSlug);
    const bucket = (perLang[item.language] ??= { hits: 0, total: 0, rr: 0 });
    bucket.total++;
    if (rank >= 0) {
      hits++;
      reciprocalRankSum += 1 / (rank + 1);
      bucket.hits++;
      bucket.rr += 1 / (rank + 1);
    }
    else misses.push(item.question);
    console.log(`${rank === 0 ? 'HIT@1    ' : rank > 0 ? `HIT@${rank + 1}    ` : 'MISS     '} | ${item.question} -> top1=${slugs[0] ?? '∅'} (expected ${item.expectedSlug})`);
  }

  console.log('\n[rag:eval] ===== summary =====');
  console.log(`[rag:eval] answerable questions: ${answerable}, Recall@5 (hit rate): ${answerable ? ((hits / answerable) * 100).toFixed(1) : '0'}% (${hits}/${answerable})`);
  console.log(`[rag:eval] MRR: ${answerable ? (reciprocalRankSum / answerable).toFixed(3) : '0'}`);
  for (const [lang, b] of Object.entries(perLang)) {
    console.log(`[rag:eval] ${lang}: Recall@5 ${((b.hits / b.total) * 100).toFixed(1)}% (${b.hits}/${b.total}), MRR ${(b.rr / b.total).toFixed(3)}`);
  }
  console.log(`[rag:eval] off-topic controls: ${rejectionTotal}, correct rejections: ${rejections}/${rejectionTotal}`);
  if (misses.length) console.log(`[rag:eval] misses: ${misses.join(' | ')}`);
  await pool.end();
}

main().catch((err) => {
  console.error('[rag:eval] Failed:', err);
  process.exit(1);
});
