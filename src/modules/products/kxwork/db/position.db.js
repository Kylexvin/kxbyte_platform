// src/modules/products/kxwork/db/position.db.js

import prisma from '../../../../database/postgres/prisma.js';

// ============================================================
// POSITION CRUD (Organization-level)
// ============================================================

const createPosition = async (data) => {
  return prisma.kxWorkPosition.create({ data });
};

const findPositionById = async (id, organizationId) => {
  return prisma.kxWorkPosition.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
};

const findPositionByCode = async (organizationId, code) => {
  if (!code) return null;
  return prisma.kxWorkPosition.findFirst({
    where: { organizationId, code, deletedAt: null },
  });
};

const findPositionsByOrganization = async (organizationId, filters = {}) => {
  const {
    limit = 50,
    offset = 0,
    search,
    departmentId,
    isActive,
    includeDeleted,
  } = filters;

  const where = { organizationId };

  if (!includeDeleted) where.deletedAt = null;
  if (isActive !== undefined) where.isActive = isActive;
  if (departmentId !== undefined) where.departmentId = departmentId;

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { code: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.kxWorkPosition.findMany({
      where,
      include: {
        department: { select: { id: true, name: true } },
        _count: { select: { employees: true } },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      skip: offset,
      take: limit,
    }),
    prisma.kxWorkPosition.count({ where }),
  ]);

  return { items, total, limit, offset };
};

const updatePosition = async (id, organizationId, data) => {
  const result = await prisma.kxWorkPosition.updateMany({
    where: { id, organizationId, deletedAt: null },
    data,
  });
  if (result.count === 0) return null;
  return prisma.kxWorkPosition.findFirst({ where: { id, organizationId } });
};

const softDeletePosition = async (id, organizationId) => {
  const result = await prisma.kxWorkPosition.updateMany({
    where: { id, organizationId, deletedAt: null },
    data: { isActive: false, deletedAt: new Date() },
  });
  if (result.count === 0) return null;
  return prisma.kxWorkPosition.findFirst({ where: { id, organizationId } });
};

const countActiveEmployees = async (positionId, organizationId) => {
  return prisma.kxWorkEmployee.count({
    where: {
      organizationId,
      positionId,
      deletedAt: null,
      employmentState: { in: ['DRAFT', 'ACTIVE', 'SUSPENDED'] },
    },
  });
};

export default {
  createPosition,
  findPositionById,
  findPositionByCode,
  findPositionsByOrganization,
  updatePosition,
  softDeletePosition,
  countActiveEmployees,
};