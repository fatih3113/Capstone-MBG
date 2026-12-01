-- Migration: Drop scan-related tables (scan_history, predictions, daily_nutrition)
-- Idempotent script for dropping tables and constraints safely

DROP TABLE IF EXISTS "predictions" CASCADE;
DROP TABLE IF EXISTS "scan_history" CASCADE;
DROP TABLE IF EXISTS "daily_nutrition" CASCADE;
