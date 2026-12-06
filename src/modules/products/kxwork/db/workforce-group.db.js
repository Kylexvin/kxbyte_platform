// src/modules/products/kxwork/db/workforce-group.db.js

import prisma from '../../../../database/postgres/prisma.js';

// ============================================================
// WORKFORCE GROUP CRUD
// ============================================================

const createGroup = async (data) => {
  return prisma.kxWorkWorkforceGroup.create({ data });
};

const findGroupById = async (id, organizationId) => {
  return prisma.kxWorkWorkforceGroup.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
};

const findGroupByName = async (organizationId, name) => {
  if (!name) return null;
  return prisma.kxWorkWorkforceGroup.findFirst({
    where: { organizationId, name, deletedAt: null },
  });
};

const findGroupsByOrganization = async (organizationId, filters = {}) => {
  const { limit = 50, offset = 0, search, isActive } = filters;

  const where = { organizationId, deletedAt: null };
  if (isActive !== undefined) where.isActive = isActive;
  if (search) where.name = { contains: search, mode: 'insensitive' };

  const [items, total] = await Promise.all([
    prisma.kxWorkWorkforceGroup.findMany({
      where,
      include: { _count: { select: { memberships: true, schedules: true } } },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      skip: offset,
      take: limit,
    }),
    prisma.kxWorkWorkforceGroup.count({ where }),
  ]);

  return { items, total, limit, offset };
};

const updateGroup = async (id, organizationId, data) => {
  const result = await prisma.kxWorkWorkforceGroup.updateMany({
    where: { id, organizationId, deletedAt: null },
    data,
  });
  if (result.count === 0) return null;
  return prisma.kxWorkWorkforceGroup.findFirst({ where: { id, organizationId } });
};

const softDeleteGroup = async (id, organizationId) => {
  const result = await prisma.kxWorkWorkforceGroup.updateMany({
    where: { id, organizationId, deletedAt: null },
    data: { isActive: false, deletedAt: new Date() },
  });
  if (result.count === 0) return null;
  return prisma.kxWorkWorkforceGroup.findFirst({ where: { id, organizationId } });
};

const countActiveSchedules = async (groupId, organizationId) => {
  return prisma.kxWorkSchedule.count({
    where: {
      organizationId,
      workforceGroupId: groupId,
      deletedAt: null,
      isActive: true,
    },
  });
};

// ============================================================
// MEMBERSHIP — READ
// ============================================================

const findActiveMembershipForEmployee = async (organizationId, employeeId) => {
  return prisma.kxWorkWorkforceGroupMembership.findFirst({
    where: {
      organizationId,
      employeeId,
      effectiveTo: null,
    },
    include: {
      workforceGroup: { select: { id: true, name: true } },
    },
  });
};

const listMembersOfGroup = async (groupId, organizationId) => {
  return prisma.kxWorkWorkforceGroupMembership.findMany({
    where: {
      organizationId,
      workforceGroupId: groupId,
      effectiveTo: null,
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeNumber: true,
          employmentState: true,
        },
      },
    },
    orderBy: { effectiveFrom: 'desc' },
  });
};

// ============================================================
// MEMBERSHIP — WRITE (atomic)
// ============================================================

const assignMember = async ({
  organizationId,
  groupId,
  employeeId,
  effectiveFrom,
}) => {
  return prisma.$transaction(async (tx) => {
    const group = await tx.kxWorkWorkforceGroup.findFirst({
      where: { id: groupId, organizationId, deletedAt: null },
      select: { id: true, isActive: true },
    });
    if (!group) throw new Error('Workforce group not found');
    if (!group.isActive) throw new Error('Workforce group is inactive');

    const employee = await tx.kxWorkEmployee.findFirst({
      where: { id: employeeId, organizationId, deletedAt: null },
      select: { id: true, employmentState: true },
    });
    if (!employee) throw new Error('Employee not found');
    if (['RESIGNED', 'TERMINATED', 'ARCHIVED'].includes(employee.employmentState)) {
      throw new Error('Cannot assign an employee who has left');
    }

    const current = await tx.kxWorkWorkforceGroupMembership.findFirst({
      where: { organizationId, employeeId, effectiveTo: null },
      select: { id: true, workforceGroupId: true, effectiveFrom: true },
    });

    if (current && current.workforceGroupId === groupId) {
      throw new Error('Employee is already a member of this group');
    }

    if (current) {
      if (effectiveFrom < current.effectiveFrom) {
        throw new Error(
          'effectiveFrom cannot be earlier than the current membership start'
        );
      }
      await tx.kxWorkWorkforceGroupMembership.update({
        where: { id: current.id },
        data: { effectiveTo: effectiveFrom },
      });
    }

    return tx.kxWorkWorkforceGroupMembership.create({
      data: {
        organizationId,
        workforceGroupId: groupId,
        employeeId,
        effectiveFrom,
      },
    });
  });
};

const endMembership = async ({ organizationId, groupId, employeeId }) => {
  return prisma.$transaction(async (tx) => {
    const current = await tx.kxWorkWorkforceGroupMembership.findFirst({
      where: {
        organizationId,
        workforceGroupId: groupId,
        employeeId,
        effectiveTo: null,
      },
      select: { id: true, effectiveFrom: true },
    });

    if (!current) throw new Error('No active membership found for this employee in this group');

    const now = new Date();
    if (now < current.effectiveFrom) {
      throw new Error('Cannot end a membership before its effective start date');
    }

    return tx.kxWorkWorkforceGroupMembership.update({
      where: { id: current.id },
      data: { effectiveTo: now },
    });
  });
};

const countActiveMembers = async (groupId, organizationId) => {
  return prisma.kxWorkWorkforceGroupMembership.count({
    where: {
      organizationId,
      workforceGroupId: groupId,
      effectiveTo: null,
    },
  });
};

const findMembershipAtDate = async (organizationId, employeeId, atDate) => {
  return prisma.kxWorkWorkforceGroupMembership.findFirst({
    where: {
      organizationId,
      employeeId,
      effectiveFrom: { lte: atDate },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: atDate } }],
    },
    include: {
      workforceGroup: {
        select: { id: true, name: true, isActive: true, deletedAt: true },
      },
    },
  });
};

export default {
  createGroup,
  findGroupById,
  findGroupByName,
  findGroupsByOrganization,
  updateGroup,
  softDeleteGroup,
  countActiveSchedules,
  findActiveMembershipForEmployee,
  listMembersOfGroup,
  assignMember,
  endMembership,
  countActiveMembers,
  findMembershipAtDate,
};