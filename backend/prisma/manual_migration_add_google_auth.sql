-- =============================================================================
-- manual_migration_add_google_auth.sql
-- Menambahkan dukungan autentikasi Google OAuth pada tabel users:
--   - google_id (unik, nullable)
--   - auth_provider ('local' | 'google', default 'local')
--   - password_hash menjadi nullable (untuk akun yang daftar via Google)
-- Aman dijalankan berulang (idempoten) tanpa menghapus data lama.
-- =============================================================================

BEGIN;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS google_id TEXT;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'local';

ALTER TABLE public.users
  ALTER COLUMN password_hash DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_key
  ON public.users USING btree (google_id);

DO $BLOCK$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_auth_provider_check') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_auth_provider_check
      CHECK (auth_provider = ANY (ARRAY['local'::text, 'google'::text]));
  END IF;
END
$BLOCK$;

COMMIT;
