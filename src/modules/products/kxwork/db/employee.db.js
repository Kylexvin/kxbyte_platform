// src/modules/products/kxwork/db/employee.db.js

import prisma from '../../../../database/postgres/prisma.js';

// ============================================================
// EMPLOYEE CRUD
// ============================================================

const createEmployee = async (data) => {
  return prisma.kxWorkEmployee.create({ data });
};

const findEmployeeById = async (id, organizationId) => {
  return prisma.kxWorkEmployee.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      department: { select: { id: true, name: true } },
      position: { select: { id: true, name: true } },
      employmentType: { select: { id: true, name: true } },
      manager: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeNumber: true,
        },
      },
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
        },
      },
      branchAssignments: {
        include: {
          branch: {
            select: { id: true, name: true, code: true },
          },
        },
      },
    },
  });
};

const findByEmployeeNumber = async (organizationId, employeeNumber) => {
  if (!employeeNumber) return null;
  return prisma.kxWorkEmployee.findFirst({
    where: { organizationId, employeeNumber, deletedAt: null },
  });
};

const findByEmail = async (organizationId, email) => {
  if (!email) return null;
  return prisma.kxWorkEmployee.findFirst({
    where: { organizationId, email, deletedAt: null },
  });
};

const findByUserId = async (organizationId, userId) => {
  if (!userId) return null;
  return prisma.kxWorkEmployee.findFirst({
    where: { organizationId, userId, deletedAt: null },
  });
};

// ============================================================
// EMPLOYEE LIST
// ============================================================

const findEmployeesByOrganization = async (organizationId, filters = {}) => {
  const {
    limit = 50,
    offset = 0,
    search,
    departmentId,
    positionId,
    employmentTypeId,
    managerId,
    employmentState,
    branchId,
    isLinked,
    includeDeleted,
  } = filters;

  const where = { organizationId };

  if (!includeDeleted) where.deletedAt = null;

  if (departmentId !== undefined) where.departmentId = departmentId;
  if (positionId !== undefined) where.positionId = positionId;
  if (employmentTypeId !== undefined) where.employmentTypeId = employmentTypeId;
  if (managerId !== undefined) where.managerId = managerId;
  if (employmentState) where.employmentState = employmentState;

  if (branchId !== undefined) {
    where.branchAssignments = branchId === null
      ? { none: {} }
      : { some: { branchId } };
  }

  if (isLinked !== undefined) {
    where.userId = isLinked ? { not: null } : null;
  }

  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { employeeNumber: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.kxWorkEmployee.findMany({
      where,
      include: {
        department: { select: { id: true, name: true } },
        position: { select: { id: true, name: true } },
        employmentType: { select: { id: true, name: true } },
        branchAssignments: {
          include: {
            branch: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [
        { employmentState: 'asc' },
        { lastName: 'asc' },
        { firstName: 'asc' },
      ],
      skip: offset,
      take: limit,
    }),
    prisma.kxWorkEmployee.count({ where }),
  ]);

  return { items, total, limit, offset };
};

// ============================================================
// EMPLOYEE UPDATE
// ============================================================

const updateEmployee = async (id, organizationId, data) => {
  const result = await prisma.kxWorkEmployee.updateMany({
    where: { id, organizationId, deletedAt: null },
    data,
  });

  if (result.count === 0) return null;

  return prisma.kxWorkEmployee.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
};

// ============================================================
// MANAGER CHAIN (cycle detection)
// ============================================================

const findManagerChain = async (employeeId, organizationId) => {
  const chain = [];
  const seen = new Set();
  let currentId = employeeId;

  while (currentId) {
    if (seen.has(currentId)) {
      return { chain, cycleDetected: true, brokenManagerId: null };
    }
    seen.add(currentId);

    const row = await prisma.kxWorkEmployee.findFirst({
      where: { id: currentId, organizationId, deletedAt: null },
      select: { id: true, managerId: true },
    });

    if (!row) {
      return { chain, cycleDetected: false, brokenManagerId: currentId };
    }

    chain.push(row.id);
    currentId = row.managerId;
  }

  return { chain, cycleDetected: false, brokenManagerId: null };
};

// ============================================================
// EMPLOYEE BRANCH ASSIGNMENTS
// ============================================================

const replaceEmployeeBranches = async (employeeId, organizationId, branchIds) => {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.kxWorkEmployee.findFirst({
      where: {
        id: employeeId,
        organizationId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!employee) return null;

    await tx.kxWorkEmployeeBranch.deleteMany({
      where: { employeeId },
    });

    const uniqueBranchIds = [...new Set(branchIds)];

    if (uniqueBranchIds.length > 0) {
      await tx.kxWorkEmployeeBranch.createMany({
        data: uniqueBranchIds.map((branchId) => ({
          organizationId,
          employeeId,
          branchId,
        })),
      });
    }

    return tx.kxWorkEmployeeBranch.findMany({
      where: { employeeId },
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
      },
    });
  });
};

// ============================================================
// EXPORTS
// ============================================================

export default {
  createEmployee,
  findEmployeeById,
  findByEmployeeNumber,
  findByEmail,
  findByUserId,
  findEmployeesByOrganization,
  updateEmployee,
  findManagerChain,
  replaceEmployeeBranches,
};