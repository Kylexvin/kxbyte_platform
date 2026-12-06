-- ============================================================
-- KxWork: workforce groups, group memberships, schedules
-- ============================================================

DO $$ BEGIN
  CREATE TYPE "KxWorkScheduleScope" AS ENUM (
    'ORG','BRANCH','DEPARTMENT','WORKFORCE_GROUP','EMPLOYEE'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- kxwork_workforce_groups ----------

CREATE TABLE IF NOT EXISTS "kxwork_workforce_groups" (
  "id"             TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name"           TEXT NOT NULL,
  "description"    TEXT,
  "isActive"       BOOLEAN NOT NULL DEFAULT true,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  "deletedAt"      TIMESTAMP(3),
  CONSTRAINT "kxwork_workforce_groups_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_workforce_groups_organizationId_id_key"
  ON "kxwork_workforce_groups"("organizationId","id");
CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_workforce_groups_organizationId_name_key"
  ON "kxwork_workforce_groups"("organizationId","name");
CREATE INDEX IF NOT EXISTS "kxwork_workforce_groups_organizationId_idx"
  ON "kxwork_workforce_groups"("organizationId");
CREATE INDEX IF NOT EXISTS "kxwork_workforce_groups_organizationId_isActive_idx"
  ON "kxwork_workforce_groups"("organizationId","isActive");

-- ---------- kxwork_workforce_group_memberships ----------

CREATE TABLE IF NOT EXISTS "kxwork_workforce_group_memberships" (
  "id"                TEXT NOT NULL,
  "organizationId"    TEXT NOT NULL,
  "workforceGroupId"  TEXT NOT NULL,
  "employeeId"        TEXT NOT NULL,
  "effectiveFrom"     TIMESTAMP(3) NOT NULL,
  "effectiveTo"       TIMESTAMP(3),
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kxwork_workforce_group_memberships_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_workforce_group_memberships_organizationId_id_key"
  ON "kxwork_workforce_group_memberships"("organizationId","id");
CREATE INDEX IF NOT EXISTS "kxwork_workforce_group_memberships_organizationId_employeeId_effectiveFrom_idx"
  ON "kxwork_workforce_group_memberships"("organizationId","employeeId","effectiveFrom");
CREATE INDEX IF NOT EXISTS "kxwork_workforce_group_memberships_organizationId_workforceGroupId_idx"
  ON "kxwork_workforce_group_memberships"("organizationId","workforceGroupId");

-- ---------- kxwork_schedules ----------

CREATE TABLE IF NOT EXISTS "kxwork_schedules" (
  "id"                TEXT NOT NULL,
  "organizationId"    TEXT NOT NULL,
  "name"              TEXT NOT NULL,
  "description"       TEXT,
  "scopeType"         "KxWorkScheduleScope" NOT NULL,
  "branchId"          TEXT,
  "departmentId"      TEXT,
  "workforceGroupId"  TEXT,
  "employeeId"        TEXT,
  "effectiveFrom"     TIMESTAMP(3) NOT NULL,
  "effectiveTo"       TIMESTAMP(3),
  "isActive"          BOOLEAN NOT NULL DEFAULT true,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMP(3) NOT NULL,
  "deletedAt"         TIMESTAMP(3),
  CONSTRAINT "kxwork_schedules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_id_key"
  ON "kxwork_schedules"("organizationId","id");
CREATE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_idx"
  ON "kxwork_schedules"("organizationId");
CREATE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_scopeType_idx"
  ON "kxwork_schedules"("organizationId","scopeType");
CREATE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_branchId_idx"
  ON "kxwork_schedules"("organizationId","branchId");
CREATE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_departmentId_idx"
  ON "kxwork_schedules"("organizationId","departmentId");
CREATE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_workforceGroupId_idx"
  ON "kxwork_schedules"("organizationId","workforceGroupId");
CREATE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_employeeId_idx"
  ON "kxwork_schedules"("organizationId","employeeId");
CREATE INDEX IF NOT EXISTS "kxwork_schedules_organizationId_effectiveFrom_effectiveTo_idx"
  ON "kxwork_schedules"("organizationId","effectiveFrom","effectiveTo");

-- ---------- kxwork_schedule_days ----------

CREATE TABLE IF NOT EXISTS "kxwork_schedule_days" (
  "id"               TEXT NOT NULL,
  "scheduleId"       TEXT NOT NULL,
  "dayOfWeek"        INTEGER NOT NULL,
  "startTime"        TEXT NOT NULL,
  "endTime"          TEXT NOT NULL,
  "expectedMinutes"  INTEGER NOT NULL,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  CONSTRAINT "kxwork_schedule_days_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_schedule_days_scheduleId_dayOfWeek_key"
  ON "kxwork_schedule_days"("scheduleId","dayOfWeek");
CREATE INDEX IF NOT EXISTS "kxwork_schedule_days_scheduleId_idx"
  ON "kxwork_schedule_days"("scheduleId");

-- ---------- kxwork_schedule_breaks ----------

CREATE TABLE IF NOT EXISTS "kxwork_schedule_breaks" (
  "id"             TEXT NOT NULL,
  "scheduleDayId"  TEXT NOT NULL,
  "name"           TEXT NOT NULL,
  "startTime"      TEXT NOT NULL,
  "endTime"        TEXT NOT NULL,
  "sortOrder"      INTEGER NOT NULL DEFAULT 0,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kxwork_schedule_breaks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "kxwork_schedule_breaks_scheduleDayId_idx"
  ON "kxwork_schedule_breaks"("scheduleDayId");

-- ---------- foreign keys ----------

DO $$ BEGIN
  ALTER TABLE "kxwork_workforce_groups"
    ADD CONSTRAINT "kxwork_workforce_groups_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_workforce_group_memberships"
    ADD CONSTRAINT "kxwork_workforce_group_memberships_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_workforce_group_memberships"
    ADD CONSTRAINT "kxwork_workforce_group_memberships_workforceGroupId_fkey"
    FOREIGN KEY ("workforceGroupId") REFERENCES "kxwork_workforce_groups"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_workforce_group_memberships"
    ADD CONSTRAINT "kxwork_workforce_group_memberships_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "kxwork_employees"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_schedules"
    ADD CONSTRAINT "kxwork_schedules_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_schedules"
    ADD CONSTRAINT "kxwork_schedules_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_schedules"
    ADD CONSTRAINT "kxwork_schedules_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "kxwork_departments"("id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_schedules"
    ADD CONSTRAINT "kxwork_schedules_workforceGroupId_fkey"
    FOREIGN KEY ("workforceGroupId") REFERENCES "kxwork_workforce_groups"("id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_schedules"
    ADD CONSTRAINT "kxwork_schedules_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "kxwork_employees"("id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_schedule_days"
    ADD CONSTRAINT "kxwork_schedule_days_scheduleId_fkey"
    FOREIGN KEY ("scheduleId") REFERENCES "kxwork_schedules"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_schedule_breaks"
    ADD CONSTRAINT "kxwork_schedule_breaks_scheduleDayId_fkey"
    FOREIGN KEY ("scheduleDayId") REFERENCES "kxwork_schedule_days"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;