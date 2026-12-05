-- ============================================================
-- KxWork: add CREATED to employment history change type
-- ============================================================

ALTER TYPE "KxWorkHistoryChangeType" ADD VALUE IF NOT EXISTS 'CREATED';