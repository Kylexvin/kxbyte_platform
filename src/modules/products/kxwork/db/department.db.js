// src/modules/products/kxwork/db/department.db.js

import prisma from '../../../../database/postgres/prisma.js';

// ============================================================
// DEPARTMENT CRUD (Organization-level)
// ============================================================

const createDepartment = async (data) => {
  return prisma.kxWorkDepartment.create({ data });
};

const findDepartmentById = async (id, organizationId) => {
  return prisma.kxWorkDepartment.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
};

const findDepartmentByCode = async (organizationId, code) => {
  if (!code) return null;
  return prisma.kxWorkDepartment.findFirst({
    where: { organizationId, code, deletedAt: null },
  });
};

const findDepartmentsByOrganization = async (organizationId, filters = {}) => {
  const {
    limit = 50,
    offset = 0,
    search,
    branchId,
    parentId,
    isActive,
    includeDeleted,
  } = filters;

  const where = { organizationId };

  if (!includeDeleted) where.deletedAt = null;
  if (isActive !== undefined) where.isActive = isActive;
  if (branchId !== undefined) where.branchId = branchId;
  if (parentId !== undefined) where.parentId = parentId;

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { code: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.kxWorkDepartment.findMany({
      where,
      include: {
        branch: true,
        parent: { select: { id: true, name: true } },
        _count: { select: { children: true, employees: true } },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      skip: offset,
      take: limit,
    }),
    prisma.kxWorkDepartment.count({ where }),
  ]);

  return { items, total, limit, offset };
};

const updateDepartment = async (id, organizationId, data) => {
  const result = await prisma.kxWorkDepartment.updateMany({
    where: { id, organizationId, deletedAt: null },
    data,
  });
  if (result.count === 0) return null;
  return prisma.kxWorkDepartment.findFirst({ where: { id, organizationId } });
};

const softDeleteDepartment = async (id, organizationId) => {
  const result = await prisma.kxWorkDepartment.updateMany({
    where: { id, organizationId, deletedAt: null },
    data: { isActive: false, deletedAt: new Date() },
  });
  if (result.count === 0) return null;
  return prisma.kxWorkDepartment.findFirst({ where: { id, organizationId } });
};

// ============================================================
// HIERARCHY HELPERS
// ============================================================

const findAncestors = async (departmentId, organizationId) => {
  // Walk parentId upward until null.
  // Returns { chain, cycleDetected, brokenParentId }.
  //   cycleDetected  → a parent appeared twice (integrity violation)
  //   brokenParentId → a parentId referenced a row that doesn't exist in
  //                    this organization (integrity violation)
  // Caller (service) must reject when either is set.
  const chain = [];
  const seen = new Set();
  let currentId = departmentId;

  while (currentId) {
    if (seen.has(currentId)) {
      return { chain, cycleDetected: true, brokenParentId: null };
    }
    seen.add(currentId);

    const row = await prisma.kxWorkDepartment.findFirst({
      where: { id: currentId, organizationId },
      select: { id: true, parentId: true },
    });

    if (!row) {
      // currentId was referenced as a parent but the row is missing
      // (wrong org, hard-deleted, or corrupted FK). This is not a valid root.
      return { chain, cycleDetected: false, brokenParentId: currentId };
    }

    chain.push(row.id);
    currentId = row.parentId;
  }

  return { chain, cycleDetected: false, brokenParentId: null };
};

const countActiveEmployees = async (departmentId, organizationId) => {
  return prisma.kxWorkEmployee.count({
    where: {
      organizationId,
      departmentId,
      deletedAt: null,
      employmentState: { in: ['DRAFT', 'ACTIVE', 'SUSPENDED'] },
    },
  });
};

const countActivePositions = async (departmentId, organizationId) => {
  return prisma.kxWorkPosition.count({
    where: {
      organizationId,
      departmentId,
      deletedAt: null,
      isActive: true,
    },
  });
};

const countActiveChildren = async (departmentId, organizationId) => {
  return prisma.kxWorkDepartment.count({
    where: {
      organizationId,
      parentId: departmentId,
      deletedAt: null,
    },
  });
};

export default {
  createDepartment,
  findDepartmentById,
  findDepartmentByCode,
  findDepartmentsByOrganization,
  updateDepartment,
  softDeleteDepartment,
  findAncestors,
  countActiveEmployees,
  countActivePositions,
  countActiveChildren,
};