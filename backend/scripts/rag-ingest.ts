import { pool } from '../src/config/db.js';
import { ingestKnowledge } from '../src/services/rag/ingest.js';

/** `npm run rag:ingest` — (re)builds the knowledge library with local embeddings. Downloads the embedding model once. */
async function main() {
  const stats = await ingestKnowledge();
  console.log(`[rag:ingest] Done: ${stats.sources} sources, ${stats.chunks} chunks ` +
    `(patient: ${stats.perAudience.patient.sources} sources/${stats.perAudience.patient.chunks} chunks, ` +
    `clinician: ${stats.perAudience.clinician.sources} sources/${stats.perAudience.clinician.chunks} chunks)`);
  await pool.end();
}

main().catch((err) => {
  console.error('[rag:ingest] Failed:', err);
  process.exit(1);
});
