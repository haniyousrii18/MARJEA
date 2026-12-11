import fs from 'fs';
import path from 'path';
import { pool } from '../../config/db.js';
import { chunkSections, type KnowledgeSection } from './chunk.js';
import { embedPassage } from './embed.js';
import { RAG_EMBEDDING_MODEL, type Audience, type KnowledgeLang } from './config.js';

/**
 * Ingests the reviewed knowledge library (services/rag/knowledge/**.json) into knowledge_sources /
 * knowledge_chunks with LOCAL embeddings. The JSON files hold ORIGINAL team-written summaries that cite a
 * public source (MedlinePlus / NHS / WHO / NICE) in their metadata — no third-party text is copied.
 * Re-running ingest replaces each source's chunks, so editing a summary and re-ingesting is the update path.
 */
export interface KnowledgeFile {
  slug: string;
  audience: Audience;
  publisher: string;
  url: string;
  /** Canonical source page (same as url today; kept explicit so citations never depend on a bare field name). */
  source_url?: string;
  /** Licence posture of the summary, e.g. original wording grounded in MedlinePlus public domain / NHS OGL / WHO CC. */
  license?: string;
  /** 'pending' until a clinician has reviewed the summary; expansion content ships pending by design. */
  clinical_review?: 'pending' | 'reviewed';
  version?: string;
  reviewed_at?: string;
  title: Record<KnowledgeLang, string>;
  sections: Record<KnowledgeLang, KnowledgeSection[]>;
}

/** Knowledge JSON files live beside this source file; resolved from the backend cwd like the translation models. */
const KNOWLEDGE_DIR = [path.resolve(process.cwd(), 'src/services/rag/knowledge'), path.resolve(process.cwd(), 'dist/services/rag/knowledge')].find((p) => fs.existsSync(p)) ?? path.resolve(process.cwd(), 'src/services/rag/knowledge');

export function loadKnowledgeFiles(dir = KNOWLEDGE_DIR): KnowledgeFile[] {
  const files: KnowledgeFile[] = [];
  for (const audience of ['patient', 'clinician'] as const) {
    const sub = path.join(dir, audience);
    if (!fs.existsSync(sub)) continue;
    for (const name of fs.readdirSync(sub).filter((f) => f.endsWith('.json')).sort()) {
      const parsed = JSON.parse(fs.readFileSync(path.join(sub, name), 'utf-8')) as KnowledgeFile;
      if (parsed.audience !== audience) throw new Error(`${name}: audience field "${parsed.audience}" does not match folder "${audience}"`);
      // Every topic must carry its provenance: publisher, source page, licence posture and review state.
      for (const field of ['slug', 'publisher', 'license', 'clinical_review', 'reviewed_at'] as const) {
        if (!parsed[field]) throw new Error(`${name}: missing required metadata "${field}"`);
      }
      if (!parsed.url && !parsed.source_url) throw new Error(`${name}: missing required metadata "url"/"source_url"`);
      parsed.url = parsed.source_url ?? parsed.url;
      for (const lang of ['ar', 'en'] as const) {
        if (!parsed.title?.[lang] || !parsed.sections?.[lang]?.length) throw new Error(`${name}: missing ${lang} title/sections`);
      }
      files.push(parsed);
    }
  }
  return files;
}

export interface IngestStats {
  sources: number;
  chunks: number;
  perAudience: Record<Audience, { sources: number; chunks: number }>;
}

export async function ingestKnowledge(log: (msg: string) => void = console.log): Promise<IngestStats> {
  const files = loadKnowledgeFiles();
  const hasVec = (await pool.query(`SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_chunks' AND column_name = 'embedding_vec'`)).rowCount === 1;
  const stats: IngestStats = { sources: 0, chunks: 0, perAudience: { patient: { sources: 0, chunks: 0 }, clinician: { sources: 0, chunks: 0 } } };

  for (const file of files) {
    for (const lang of ['ar', 'en'] as KnowledgeLang[]) {
      const sections = file.sections[lang];
      if (!sections?.length) continue;
      const slug = `${file.slug}-${lang}`;
      const src = await pool.query(
        `INSERT INTO knowledge_sources (slug, audience, title, publisher, url, language, version, reviewed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (slug) DO UPDATE SET audience = EXCLUDED.audience, title = EXCLUDED.title, publisher = EXCLUDED.publisher,
           url = EXCLUDED.url, language = EXCLUDED.language, version = EXCLUDED.version, reviewed_at = EXCLUDED.reviewed_at
         RETURNING id`,
        [slug, file.audience, file.title[lang], file.publisher, file.url, lang, file.version ?? null, file.reviewed_at ?? null],
      );
      const sourceId = src.rows[0].id as string;
      await pool.query('DELETE FROM knowledge_chunks WHERE source_id = $1', [sourceId]);
      const pieces = chunkSections(sections);
      let idx = 0;
      for (const piece of pieces) {
        // Title + heading prefix (contextual chunking): short sections retrieve by their topic, not only their words.
        const embedding = await embedPassage(`${file.title[lang]}. ${piece.heading ?? ''}. ${piece.content}`);
        if (hasVec) {
          await pool.query(
            `INSERT INTO knowledge_chunks (source_id, chunk_index, heading, content, language, embedding, embedding_model, embedding_vec)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8::vector)`,
            [sourceId, idx, piece.heading, piece.content, lang, embedding, RAG_EMBEDDING_MODEL, `[${embedding.join(',')}]`],
          );
        } else {
          await pool.query(
            `INSERT INTO knowledge_chunks (source_id, chunk_index, heading, content, language, embedding, embedding_model)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [sourceId, idx, piece.heading, piece.content, lang, embedding, RAG_EMBEDDING_MODEL],
          );
        }
        idx++;
        stats.chunks++;
        stats.perAudience[file.audience].chunks++;
      }
      stats.sources++;
      stats.perAudience[file.audience].sources++;
      log(`[rag:ingest] ${slug}: ${pieces.length} chunks`);
    }
  }
  return stats;
}
