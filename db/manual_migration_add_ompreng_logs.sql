-- =============================================================================
-- manual_migration_add_ompreng_logs.sql
-- Menambahkan tabel ompreng_logs untuk pencatatan ompreng datang & kembali
-- oleh PIC Sekolah (role SCHOOL_PIC).
-- Idempoten (aman dijalankan berulang).
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.ompreng_logs (
  id             TEXT         PRIMARY KEY DEFAULT gen_random_uuid()::text,
  school_id      TEXT         NOT NULL,
  sppg_id        TEXT,
  pic_user_id    TEXT         NOT NULL,
  date           DATE         NOT NULL,
  received_count INTEGER      NOT NULL DEFAULT 0,
  received_at    TIMESTAMP(3),
  food_condition TEXT         NOT NULL DEFAULT 'BAIK',
  received_notes TEXT,
  returned_count INTEGER,
  damaged_count  INTEGER      NOT NULL DEFAULT 0,
  missing_count  INTEGER      NOT NULL DEFAULT 0,
  returned_at    TIMESTAMP(3),
  returned_notes TEXT,
  status         TEXT         NOT NULL DEFAULT 'RECEIVED',
  created_at     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $BLOCK$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ompreng_logs_food_condition_check') THEN
    ALTER TABLE public.ompreng_logs ADD CONSTRAINT ompreng_logs_food_condition_check
      CHECK (food_condition IN ('BAIK', 'BERMASALAH'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ompreng_logs_status_check') THEN
    ALTER TABLE public.ompreng_logs ADD CONSTRAINT ompreng_logs_status_check
      CHECK (status IN ('RECEIVED', 'RETURNED', 'DISCREPANCY'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ompreng_logs_school') THEN
    ALTER TABLE public.ompreng_logs ADD CONSTRAINT fk_ompreng_logs_school
      FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ompreng_logs_sppg') THEN
    ALTER TABLE public.ompreng_logs ADD CONSTRAINT fk_ompreng_logs_sppg
      FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ompreng_logs_pic_user') THEN
    ALTER TABLE public.ompreng_logs ADD CONSTRAINT fk_ompreng_logs_pic_user
      FOREIGN KEY (pic_user_id) REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$BLOCK$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_ompreng_logs_school_date
  ON public.ompreng_logs (school_id, date);
CREATE INDEX IF NOT EXISTS idx_ompreng_logs_sppg_date
  ON public.ompreng_logs (sppg_id, date);
CREATE INDEX IF NOT EXISTS idx_ompreng_logs_pic_user
  ON public.ompreng_logs (pic_user_id);

COMMIT;
