-- ============================================================
-- KxWork: employee userId uniqueness + employment type enum
-- ============================================================

ALTER TYPE "KxWorkHistoryChangeType" ADD VALUE IF NOT EXISTS 'EMPLOYMENT_TYPE_CHANGED';

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employees_organizationId_userId_key"
  ON "kxwork_employees"("organizationId","userId");