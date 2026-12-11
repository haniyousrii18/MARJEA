-- 011: Knowledge base for retrieval-augmented answers (RAG), for the patient assistant and a future clinician session.
--
-- Two audiences live in the same tables and are NEVER mixed by a query: 'patient' (plain-language education,
-- reviewed public sources) and 'clinician' (guideline-style summaries). Every retrieval filters by audience.
--
-- Embeddings are stored as REAL[] and cosine similarity is computed in the service layer: the knowledge base is
-- small (tens of sources, hundreds of chunks), so an in-process scan is fast and portable. Where the pgvector
-- extension is available it is enabled and a mirrored vector column is maintained for a future SQL-side search;
-- where it is not (e.g. stock Ubuntu packages ship no pgvector), the migration still succeeds.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS vector;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pgvector extension unavailable on this server; knowledge embeddings stay in REAL[] (service-layer cosine).';
END $$;

CREATE TABLE IF NOT EXISTS knowledge_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  audience TEXT NOT NULL CHECK (audience IN ('patient', 'clinician')),
  title TEXT NOT NULL,
  publisher TEXT NOT NULL,
  url TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('ar', 'en')),
  version TEXT,
  reviewed_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES knowledge_sources(id) ON DELETE CASCADE,
  chunk_index INT NOT NULL,
  heading TEXT,
  content TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('ar', 'en')),
  embedding REAL[] NOT NULL,
  embedding_model TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_source ON knowledge_chunks (source_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_sources_audience ON knowledge_sources (audience, language);

-- Mirror embeddings into a pgvector column when the extension exists (populated by the ingest script when present).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
    ALTER TABLE knowledge_chunks ADD COLUMN IF NOT EXISTS embedding_vec vector(384);
  END IF;
END $$;
