-- ============================================================
-- KxWork: employee email becomes required and unique per org
-- ============================================================

ALTER TABLE "kxwork_employees"
  ALTER COLUMN "email" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employees_organizationId_email_key"
  ON "kxwork_employees"("organizationId","email");