-- ============================================================
-- KxWork Phase 1 foundation
-- Creates:
--   enums:  KxWorkEmploymentState, KxWorkHistoryChangeType
--   tables: kxwork_departments, kxwork_employment_types,
--           kxwork_positions, kxwork_employees,
--           kxwork_employment_history, kxwork_employee_branches
-- ============================================================

-- ---------- enums ----------

DO $$ BEGIN
  CREATE TYPE "KxWorkEmploymentState" AS ENUM (
    'DRAFT','ACTIVE','SUSPENDED','RESIGNED','TERMINATED','ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "KxWorkHistoryChangeType" AS ENUM (
    'HIRED','DEPARTMENT_CHANGED','POSITION_CHANGED','MANAGER_CHANGED',
    'BRANCH_ASSIGNED','BRANCH_REMOVED','PROMOTED','SALARY_CHANGED',
    'STATE_CHANGED','RESIGNED','TERMINATED','ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- kxwork_departments ----------

CREATE TABLE IF NOT EXISTS "kxwork_departments" (
  "id"             TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name"           TEXT NOT NULL,
  "code"           TEXT,
  "description"    TEXT,
  "branchId"       TEXT,
  "parentId"       TEXT,
  "isActive"       BOOLEAN NOT NULL DEFAULT true,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  "deletedAt"      TIMESTAMP(3),
  CONSTRAINT "kxwork_departments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_departments_organizationId_id_key"
  ON "kxwork_departments"("organizationId","id");
CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_departments_organizationId_code_key"
  ON "kxwork_departments"("organizationId","code");
CREATE INDEX IF NOT EXISTS "kxwork_departments_organizationId_idx"
  ON "kxwork_departments"("organizationId");
CREATE INDEX IF NOT EXISTS "kxwork_departments_organizationId_isActive_idx"
  ON "kxwork_departments"("organizationId","isActive");
CREATE INDEX IF NOT EXISTS "kxwork_departments_organizationId_branchId_idx"
  ON "kxwork_departments"("organizationId","branchId");
CREATE INDEX IF NOT EXISTS "kxwork_departments_organizationId_parentId_idx"
  ON "kxwork_departments"("organizationId","parentId");

-- ---------- kxwork_employment_types ----------

CREATE TABLE IF NOT EXISTS "kxwork_employment_types" (
  "id"             TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name"           TEXT NOT NULL,
  "description"    TEXT,
  "isActive"       BOOLEAN NOT NULL DEFAULT true,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  "deletedAt"      TIMESTAMP(3),
  CONSTRAINT "kxwork_employment_types_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employment_types_organizationId_id_key"
  ON "kxwork_employment_types"("organizationId","id");
CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employment_types_organizationId_name_key"
  ON "kxwork_employment_types"("organizationId","name");
CREATE INDEX IF NOT EXISTS "kxwork_employment_types_organizationId_idx"
  ON "kxwork_employment_types"("organizationId");
CREATE INDEX IF NOT EXISTS "kxwork_employment_types_organizationId_isActive_idx"
  ON "kxwork_employment_types"("organizationId","isActive");

-- ---------- kxwork_positions ----------

CREATE TABLE IF NOT EXISTS "kxwork_positions" (
  "id"             TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name"           TEXT NOT NULL,
  "code"           TEXT,
  "description"    TEXT,
  "departmentId"   TEXT,
  "grade"          TEXT,
  "isActive"       BOOLEAN NOT NULL DEFAULT true,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  "deletedAt"      TIMESTAMP(3),
  CONSTRAINT "kxwork_positions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_positions_organizationId_id_key"
  ON "kxwork_positions"("organizationId","id");
CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_positions_organizationId_code_key"
  ON "kxwork_positions"("organizationId","code");
CREATE INDEX IF NOT EXISTS "kxwork_positions_organizationId_idx"
  ON "kxwork_positions"("organizationId");
CREATE INDEX IF NOT EXISTS "kxwork_positions_organizationId_isActive_idx"
  ON "kxwork_positions"("organizationId","isActive");
CREATE INDEX IF NOT EXISTS "kxwork_positions_organizationId_departmentId_idx"
  ON "kxwork_positions"("organizationId","departmentId");

-- ---------- kxwork_employees ----------

CREATE TABLE IF NOT EXISTS "kxwork_employees" (
  "id"               TEXT NOT NULL,
  "organizationId"   TEXT NOT NULL,
  "employeeNumber"   TEXT NOT NULL,
  "firstName"        TEXT NOT NULL,
  "lastName"         TEXT NOT NULL,
  "email"            TEXT,
  "phone"            TEXT,
  "employmentState"  "KxWorkEmploymentState" NOT NULL DEFAULT 'DRAFT',
  "dateJoined"       TIMESTAMP(3),
  "departmentId"     TEXT,
  "positionId"       TEXT,
  "employmentTypeId" TEXT,
  "managerId"        TEXT,
  "userId"           TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  "deletedAt"        TIMESTAMP(3),
  CONSTRAINT "kxwork_employees_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employees_organizationId_id_key"
  ON "kxwork_employees"("organizationId","id");
CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employees_organizationId_employeeNumber_key"
  ON "kxwork_employees"("organizationId","employeeNumber");
CREATE INDEX IF NOT EXISTS "kxwork_employees_organizationId_idx"
  ON "kxwork_employees"("organizationId");
CREATE INDEX IF NOT EXISTS "kxwork_employees_organizationId_employmentState_idx"
  ON "kxwork_employees"("organizationId","employmentState");
CREATE INDEX IF NOT EXISTS "kxwork_employees_organizationId_departmentId_idx"
  ON "kxwork_employees"("organizationId","departmentId");
CREATE INDEX IF NOT EXISTS "kxwork_employees_organizationId_managerId_idx"
  ON "kxwork_employees"("organizationId","managerId");
CREATE INDEX IF NOT EXISTS "kxwork_employees_organizationId_userId_idx"
  ON "kxwork_employees"("organizationId","userId");

-- ---------- kxwork_employment_history ----------

CREATE TABLE IF NOT EXISTS "kxwork_employment_history" (
  "id"               TEXT NOT NULL,
  "organizationId"   TEXT NOT NULL,
  "employeeId"       TEXT NOT NULL,
  "changeType"       "KxWorkHistoryChangeType" NOT NULL,
  "employmentState"  "KxWorkEmploymentState",
  "departmentId"     TEXT,
  "positionId"       TEXT,
  "managerId"        TEXT,
  "branchId"         TEXT,
  "employmentTypeId" TEXT,
  "salary"           DECIMAL(12,2),
  "currency"         TEXT NOT NULL DEFAULT 'KES',
  "effectiveFrom"    TIMESTAMP(3) NOT NULL,
  "effectiveTo"      TIMESTAMP(3),
  "reason"           TEXT,
  "actorId"          TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kxwork_employment_history_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employment_history_organizationId_id_key"
  ON "kxwork_employment_history"("organizationId","id");
CREATE INDEX IF NOT EXISTS "kxwork_history_org_emp_from_idx"
  ON "kxwork_employment_history"("organizationId","employeeId","effectiveFrom");
CREATE INDEX IF NOT EXISTS "kxwork_history_org_emp_to_idx"
  ON "kxwork_employment_history"("organizationId","employeeId","effectiveTo");
CREATE INDEX IF NOT EXISTS "kxwork_employment_history_organizationId_changeType_idx"
  ON "kxwork_employment_history"("organizationId","changeType");

-- ---------- kxwork_employee_branches ----------

CREATE TABLE IF NOT EXISTS "kxwork_employee_branches" (
  "id"             TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "employeeId"     TEXT NOT NULL,
  "branchId"       TEXT NOT NULL,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kxwork_employee_branches_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kxwork_employee_branches_organizationId_employeeId_branchId_key"
  ON "kxwork_employee_branches"("organizationId","employeeId","branchId");
CREATE INDEX IF NOT EXISTS "kxwork_employee_branches_organizationId_employeeId_idx"
  ON "kxwork_employee_branches"("organizationId","employeeId");
CREATE INDEX IF NOT EXISTS "kxwork_employee_branches_organizationId_branchId_idx"
  ON "kxwork_employee_branches"("organizationId","branchId");

-- ---------- foreign keys ----------

DO $$ BEGIN
  ALTER TABLE "kxwork_departments"
    ADD CONSTRAINT "kxwork_departments_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_departments"
    ADD CONSTRAINT "kxwork_departments_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_departments"
    ADD CONSTRAINT "kxwork_departments_parentId_fkey"
    FOREIGN KEY ("parentId") REFERENCES "kxwork_departments"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employment_types"
    ADD CONSTRAINT "kxwork_employment_types_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_positions"
    ADD CONSTRAINT "kxwork_positions_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_positions"
    ADD CONSTRAINT "kxwork_positions_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "kxwork_departments"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employees"
    ADD CONSTRAINT "kxwork_employees_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employees"
    ADD CONSTRAINT "kxwork_employees_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "kxwork_departments"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employees"
    ADD CONSTRAINT "kxwork_employees_positionId_fkey"
    FOREIGN KEY ("positionId") REFERENCES "kxwork_positions"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employees"
    ADD CONSTRAINT "kxwork_employees_employmentTypeId_fkey"
    FOREIGN KEY ("employmentTypeId") REFERENCES "kxwork_employment_types"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employees"
    ADD CONSTRAINT "kxwork_employees_managerId_fkey"
    FOREIGN KEY ("managerId") REFERENCES "kxwork_employees"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employees"
    ADD CONSTRAINT "kxwork_employees_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employment_history"
    ADD CONSTRAINT "kxwork_employment_history_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employment_history"
    ADD CONSTRAINT "kxwork_employment_history_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "kxwork_employees"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employment_history"
    ADD CONSTRAINT "kxwork_employment_history_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employee_branches"
    ADD CONSTRAINT "kxwork_employee_branches_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employee_branches"
    ADD CONSTRAINT "kxwork_employee_branches_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "kxwork_employees"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "kxwork_employee_branches"
    ADD CONSTRAINT "kxwork_employee_branches_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;