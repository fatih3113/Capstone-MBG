-- Migrasi idempoten untuk menyimpan token reset password (OTP hash + kedaluwarsa)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS reset_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMPTZ(6);
