// src/modules/products/kxwork/db/employment-history.db.js

import prisma from '../../../../database/postgres/prisma.js';

export const STATE_CHANGE_TYPES = [
  'CREATED',
  'HIRED',
  'STATE_CHANGED',
  'RESIGNED',
  'TERMINATED',
  'ARCHIVED',
];

const appendHistory = async (data) => {
  return prisma.kxWorkEmploymentHistory.create({ data });
};

const findHistoryByEmployee = async (organizationId, employeeId, filters = {}) => {
  const { limit = 50, offset = 0, changeType, from, to } = filters;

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
        actor: { select: { id: true, firstName: true, lastName: true } },
      },
    }),
    prisma.kxWorkEmploymentHistory.count({ where }),
  ]);

  return { items, total, limit, offset };
};

export default {
  appendHistory,
  findHistoryByEmployee,
};