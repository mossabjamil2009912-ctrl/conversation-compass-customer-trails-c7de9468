ALTER TABLE public.catalogs ADD COLUMN IF NOT EXISTS source_id text, ADD COLUMN IF NOT EXISTS source_rev text, ADD COLUMN IF NOT EXISTS file_sha256 text;
CREATE UNIQUE INDEX IF NOT EXISTS catalogs_source_id_key ON public.catalogs (source_id);
CREATE INDEX IF NOT EXISTS catalogs_file_sha256_idx ON public.catalogs (file_sha256);
CREATE TABLE IF NOT EXISTS public.catalog_sync_skips (source_id text PRIMARY KEY, source_rev text, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.catalog_sync_skips TO service_role;
ALTER TABLE public.catalog_sync_skips ENABLE ROW LEVEL SECURITY;