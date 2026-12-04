// src/modules/products/kxwork/db/employment-history.db.js

import prisma from '../../../../database/postgres/prisma.js';

// ============================================================
// EMPLOYMENT HISTORY
// ============================================================

const appendHistory = async (data) => {
  return prisma.kxWorkEmploymentHistory.create({ data });
};

const findHistoryByEmployee = async (organizationId, employeeId, filters = {}) => {
  const {
    limit = 50,
    offset = 0,
    changeType,
    from,
    to,
  } = filters;

  const where = { organizationId, employeeId };

  if (changeType) where.changeType = changeType;
  if (from) where.effectiveFrom = { gte: new Date(from) };
  if (to) {
    where.effectiveFrom = {
      ...(where.effectiveFrom || {}),
      lte: new Date(to),
    };
  }

  const [items, total] = await Promise.all([
    prisma.kxWorkEmploymentHistory.findMany({
      where,
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
      skip: offset,
      take: limit,
      include: {
        actor: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.kxWorkEmploymentHistory.count({ where }),
  ]);

  return { items, total, limit, offset };
};

const findCurrentSnapshot = async (organizationId, employeeId) => {
  return prisma.kxWorkEmploymentHistory.findFirst({
    where: {
      organizationId,
      employeeId,
      effectiveTo: null,
    },
    orderBy: { effectiveFrom: 'desc' },
  });
};

const closeCurrentSnapshot = async (organizationId, employeeId, effectiveTo) => {
  const result = await prisma.kxWorkEmploymentHistory.updateMany({
    where: {
      organizationId,
      employeeId,
      effectiveTo: null,
    },
    data: { effectiveTo },
  });
  return result.count;
};

export default {
  appendHistory,
  findHistoryByEmployee,
  findCurrentSnapshot,
  closeCurrentSnapshot,
};
