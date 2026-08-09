CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS rag_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT NOT NULL,
  corpus_version INT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1024) NOT NULL,
  topics TEXT[] NOT NULL DEFAULT '{}',
  print_langs TEXT[] NOT NULL DEFAULT '{any}',
  locale TEXT NOT NULL DEFAULT 'en',
  source_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rag_chunks_topics_gin ON rag_chunks USING GIN (topics);
CREATE INDEX IF NOT EXISTS rag_chunks_source_id_idx ON rag_chunks (source_id);
