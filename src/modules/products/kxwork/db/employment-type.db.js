// src/modules/products/kxwork/db/employment-type.db.js

import prisma from '../../../../database/postgres/prisma.js';

// ============================================================
// EMPLOYMENT TYPE CRUD (Organization-level)
// ============================================================

const createEmploymentType = async (data) => {
  return prisma.kxWorkEmploymentType.create({ data });
};

const findEmploymentTypeById = async (id, organizationId) => {
  return prisma.kxWorkEmploymentType.findFirst({
    where: { id, organizationId },
  });
};

const findEmploymentTypeByName = async (organizationId, name) => {
  if (!name) return null;
  return prisma.kxWorkEmploymentType.findFirst({
    where: { organizationId, name },
  });
};

const findEmploymentTypesByOrganization = async (organizationId, filters = {}) => {
  const { limit = 50, offset = 0, search, isActive } = filters;

  const where = { organizationId };

  if (isActive !== undefined) where.isActive = isActive;

  if (search) {
    where.name = { contains: search, mode: 'insensitive' };
  }

  const [items, total] = await Promise.all([
    prisma.kxWorkEmploymentType.findMany({
      where,
      include: {
        _count: { select: { employees: true } },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      skip: offset,
      take: limit,
    }),
    prisma.kxWorkEmploymentType.count({ where }),
  ]);

  return { items, total, limit, offset };
};

const updateEmploymentType = async (id, organizationId, data) => {
  const result = await prisma.kxWorkEmploymentType.updateMany({
    where: { id, organizationId },
    data,
  });
  if (result.count === 0) return null;
  return prisma.kxWorkEmploymentType.findFirst({ where: { id, organizationId } });
};

export default {
  createEmploymentType,
  findEmploymentTypeById,
  findEmploymentTypeByName,
  findEmploymentTypesByOrganization,
  updateEmploymentType,
};