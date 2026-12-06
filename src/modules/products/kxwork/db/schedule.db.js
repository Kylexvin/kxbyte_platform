// src/modules/products/kxwork/db/schedule.db.js

import prisma from '../../../../database/postgres/prisma.js';

// ============================================================
// HELPERS
// ============================================================

const SCOPE_ID_FIELD = {
  ORG: null,
  BRANCH: 'branchId',
  DEPARTMENT: 'departmentId',
  WORKFORCE_GROUP: 'workforceGroupId',
  EMPLOYEE: 'employeeId',
};

const scopeWhereClause = (scopeType, scopeId) => {
  const field = SCOPE_ID_FIELD[scopeType];
  if (!field) return {}; // ORG — no id
  return { [field]: scopeId };
};

const FULL_INCLUDE = {
  days: {
    orderBy: { dayOfWeek: 'asc' },
    include: {
      breaks: { orderBy: [{ sortOrder: 'asc' }, { startTime: 'asc' }] },
    },
  },
};

// ============================================================
// CREATE (atomic parent + days + breaks)
// ============================================================

const createScheduleWithDays = async (scheduleData, days) => {
  return prisma.$transaction(async (tx) => {
    const schedule = await tx.kxWorkSchedule.create({ data: scheduleData });

    for (const day of days) {
      const dayRow = await tx.kxWorkScheduleDay.create({
        data: {
          scheduleId: schedule.id,
          dayOfWeek: day.dayOfWeek,
          startTime: day.startTime,
          endTime: day.endTime,
          expectedMinutes: day.expectedMinutes,
        },
      });

      if (day.breaks && day.breaks.length > 0) {
        await tx.kxWorkScheduleBreak.createMany({
          data: day.breaks.map((b, idx) => ({
            scheduleDayId: dayRow.id,
            name: b.name,
            startTime: b.startTime,
            endTime: b.endTime,
            sortOrder: b.sortOrder ?? idx,
          })),
        });
      }
    }

    return tx.kxWorkSchedule.findUnique({
      where: { id: schedule.id },
      include: FULL_INCLUDE,
    });
  });
};

// ============================================================
// READ
// ============================================================

const findScheduleById = async (id, organizationId) => {
  return prisma.kxWorkSchedule.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: FULL_INCLUDE,
  });
};

const findSchedulesByOrganization = async (organizationId, filters = {}) => {
  const {
    limit = 50,
    offset = 0,
    search,
    scopeType,
    branchId,
    departmentId,
    workforceGroupId,
    employeeId,
    isActive,
    includeDeleted,
  } = filters;

  const where = { organizationId };
  if (!includeDeleted) where.deletedAt = null;
  if (scopeType) where.scopeType = scopeType;
  if (branchId !== undefined) where.branchId = branchId;
  if (departmentId !== undefined) where.departmentId = departmentId;
  if (workforceGroupId !== undefined) where.workforceGroupId = workforceGroupId;
  if (employeeId !== undefined) where.employeeId = employeeId;
  if (isActive !== undefined) where.isActive = isActive;
  if (search) where.name = { contains: search, mode: 'insensitive' };

  const [items, total] = await Promise.all([
    prisma.kxWorkSchedule.findMany({
      where,
      include: FULL_INCLUDE,
      orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }, { name: 'asc' }],
      skip: offset,
      take: limit,
    }),
    prisma.kxWorkSchedule.count({ where }),
  ]);

  return { items, total, limit, offset };
};

// ============================================================
// UPDATE (atomic replace days + breaks)
// ============================================================

const replaceScheduleWithDays = async (scheduleId, organizationId, parentData, days) => {
  return prisma.$transaction(async (tx) => {
    const schedule = await tx.kxWorkSchedule.findFirst({
      where: { id: scheduleId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!schedule) throw new Error('Schedule not found');

    if (Object.keys(parentData).length > 0) {
      await tx.kxWorkSchedule.update({
        where: { id: scheduleId },
        data: parentData,
      });
    }

    // Fetch existing day IDs so we can delete their breaks via cascade
    const existingDays = await tx.kxWorkScheduleDay.findMany({
      where: { scheduleId },
      select: { id: true },
    });
    const dayIds = existingDays.map((d) => d.id);

    if (dayIds.length > 0) {
      await tx.kxWorkScheduleBreak.deleteMany({
        where: { scheduleDayId: { in: dayIds } },
      });
      await tx.kxWorkScheduleDay.deleteMany({ where: { scheduleId } });
    }

    for (const day of days) {
      const dayRow = await tx.kxWorkScheduleDay.create({
        data: {
          scheduleId,
          dayOfWeek: day.dayOfWeek,
          startTime: day.startTime,
          endTime: day.endTime,
          expectedMinutes: day.expectedMinutes,
        },
      });

      if (day.breaks && day.breaks.length > 0) {
        await tx.kxWorkScheduleBreak.createMany({
          data: day.breaks.map((b, idx) => ({
            scheduleDayId: dayRow.id,
            name: b.name,
            startTime: b.startTime,
            endTime: b.endTime,
            sortOrder: b.sortOrder ?? idx,
          })),
        });
      }
    }

    return tx.kxWorkSchedule.findUnique({
      where: { id: scheduleId },
      include: FULL_INCLUDE,
    });
  });
};

// ============================================================
// DELETE (soft)
// ============================================================

const softDeleteSchedule = async (id, organizationId) => {
  const result = await prisma.kxWorkSchedule.updateMany({
    where: { id, organizationId, deletedAt: null },
    data: { isActive: false, deletedAt: new Date() },
  });
  if (result.count === 0) return null;
  return prisma.kxWorkSchedule.findFirst({ where: { id, organizationId } });
};

// ============================================================
// OVERLAP DETECTION
// ============================================================

const findOverlapping = async (
  organizationId,
  scopeType,
  scopeId,
  effectiveFrom,
  effectiveTo,
  excludeId = null
) => {
  const where = {
    organizationId,
    scopeType,
    ...scopeWhereClause(scopeType, scopeId),
    deletedAt: null,
    isActive: true,
    AND: [
      { effectiveFrom: { lte: effectiveTo ?? new Date('9999-12-31') } },
      { OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveFrom } }] },
    ],
  };

  if (excludeId) where.id = { not: excludeId };

  return prisma.kxWorkSchedule.findFirst({
    where,
    select: { id: true, name: true, effectiveFrom: true, effectiveTo: true },
  });
};

// ============================================================
// UPDATE (parent only — days/breaks untouched)
// ============================================================

const updateScheduleParent = async (scheduleId, organizationId, parentData) => {
  const result = await prisma.kxWorkSchedule.updateMany({
    where: { id: scheduleId, organizationId, deletedAt: null },
    data: parentData,
  });
  if (result.count === 0) return null;
  return prisma.kxWorkSchedule.findFirst({
    where: { id: scheduleId, organizationId },
    include: FULL_INCLUDE,
  });
};

const findActiveScheduleForScope = async (organizationId, scopeType, scopeId, atDate) => {
  const where = {
    organizationId,
    scopeType,
    deletedAt: null,
    isActive: true,
    effectiveFrom: { lte: atDate },
    OR: [{ effectiveTo: null }, { effectiveTo: { gte: atDate } }],
  };

  const field = {
    BRANCH: 'branchId',
    DEPARTMENT: 'departmentId',
    WORKFORCE_GROUP: 'workforceGroupId',
    EMPLOYEE: 'employeeId',
  }[scopeType];

  if (scopeType === 'ORG') {
    where.branchId = null;
    where.departmentId = null;
    where.workforceGroupId = null;
    where.employeeId = null;
  } else if (field) {
    where[field] = scopeId;
  } else {
    throw new Error('Invalid scopeType');
  }

  return prisma.kxWorkSchedule.findFirst({
    where,
    include: FULL_INCLUDE,
    orderBy: { effectiveFrom: 'desc' },
  });
};

const findActiveSchedulesForBranches = async (organizationId, branchIds, atDate) => {
  if (!branchIds || branchIds.length === 0) return [];
  return prisma.kxWorkSchedule.findMany({
    where: {
      organizationId,
      scopeType: 'BRANCH',
      branchId: { in: branchIds },
      deletedAt: null,
      isActive: true,
      effectiveFrom: { lte: atDate },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: atDate } }],
    },
    include: FULL_INCLUDE,
  });
};

export default {
  createScheduleWithDays,
  findScheduleById,
  findSchedulesByOrganization,
  findActiveScheduleForScope,
  findActiveSchedulesForBranches,
  updateScheduleParent,
  replaceScheduleWithDays,
  softDeleteSchedule,
  findOverlapping,
};