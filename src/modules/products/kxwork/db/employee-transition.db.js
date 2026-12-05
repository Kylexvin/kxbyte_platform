
// src/modules/products/kxwork/db/employee-transition.db.js

import prisma from '../../../../database/postgres/prisma.js';
import { STATE_CHANGE_TYPES } from './employment-history.db.js';

const createEmployeeWithHistory = async (employeeData, historyData) => {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.kxWorkEmployee.create({ data: employeeData });

    const history = await tx.kxWorkEmploymentHistory.create({
      data: {
        ...historyData,
        employeeId: employee.id,
        organizationId: employee.organizationId,
      },
    });

    return { employee, history };
  });
};

const transitionEmployee = async ({
  organizationId,
  employeeId,
  employeeUpdate,
  historyData,
  closeCurrentAt,
  requireOpenSnapshot = true,
}) => {
  if (
    !(closeCurrentAt instanceof Date) ||
    Number.isNaN(closeCurrentAt.getTime())
  ) {
    throw new Error('Valid closeCurrentAt date is required');
  }

  return prisma.$transaction(async (tx) => {
    const employee = await tx.kxWorkEmployee.findFirst({
      where: { id: employeeId, organizationId, deletedAt: null },
      select: { id: true },
    });

    if (!employee) throw new Error('Employee not found');

    const openCount = await tx.kxWorkEmploymentHistory.count({
      where: {
        organizationId,
        employeeId,
        effectiveTo: null,
        changeType: { in: STATE_CHANGE_TYPES },
      },
    });

    if (openCount > 1) {
      throw new Error('Integrity error: multiple open employment history snapshots');
    }

    if (openCount === 0 && requireOpenSnapshot) {
      throw new Error('No open employment history snapshot to close');
    }

    if (openCount === 1) {
      const openSnapshot = await tx.kxWorkEmploymentHistory.findFirst({
        where: {
          organizationId,
          employeeId,
          effectiveTo: null,
          changeType: { in: STATE_CHANGE_TYPES },
        },
        select: { id: true, effectiveFrom: true },
      });

      if (closeCurrentAt < openSnapshot.effectiveFrom) {
        throw new Error(
          'closeCurrentAt cannot be earlier than the open snapshot effectiveFrom'
        );
      }

      await tx.kxWorkEmploymentHistory.update({
        where: { id: openSnapshot.id },
        data: { effectiveTo: closeCurrentAt },
      });
    }

    const history = await tx.kxWorkEmploymentHistory.create({
      data: { ...historyData, employeeId, organizationId },
    });

    const updateResult = await tx.kxWorkEmployee.updateMany({
      where: { id: employeeId, organizationId, deletedAt: null },
      data: employeeUpdate,
    });

    if (updateResult.count === 0) throw new Error('Employee not found');

    const updated = await tx.kxWorkEmployee.findFirst({
      where: { id: employeeId, organizationId, deletedAt: null },
    });

    return { employee: updated, history };
  });
};

const transitionBranches = async ({
  organizationId,
  employeeId,
  newBranchIds,
  historyTemplate,
}) => {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.kxWorkEmployee.findFirst({
      where: { id: employeeId, organizationId, deletedAt: null },
      select: { id: true },
    });

    if (!employee) throw new Error('Employee not found');

    const existing = await tx.kxWorkEmployeeBranch.findMany({
      where: { employeeId },
      select: { branchId: true },
    });

    const existingIds = new Set(existing.map((r) => r.branchId));
    const desiredIds = new Set(newBranchIds);

    const toAdd = [...desiredIds].filter((id) => !existingIds.has(id));
    const toRemove = [...existingIds].filter((id) => !desiredIds.has(id));

    if (toRemove.length > 0) {
      await tx.kxWorkEmployeeBranch.deleteMany({
        where: { employeeId, branchId: { in: toRemove } },
      });
    }

    if (toAdd.length > 0) {
      await tx.kxWorkEmployeeBranch.createMany({
        data: toAdd.map((branchId) => ({
          organizationId,
          employeeId,
          branchId,
        })),
      });
    }

    const historyRows = [
      ...toAdd.map((branchId) => ({
        ...historyTemplate,
        organizationId,
        employeeId,
        branchId,
        changeType: 'BRANCH_ASSIGNED',
      })),
      ...toRemove.map((branchId) => ({
        ...historyTemplate,
        organizationId,
        employeeId,
        branchId,
        changeType: 'BRANCH_REMOVED',
      })),
    ];

    if (historyRows.length > 0) {
      await tx.kxWorkEmploymentHistory.createMany({ data: historyRows });
    }

    const current = await tx.kxWorkEmployeeBranch.findMany({
      where: { employeeId },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    return { branches: current, added: toAdd, removed: toRemove };
  });
};

const transitionEvents = async ({
  organizationId,
  employeeId,
  employeeUpdate,
  events,
}) => {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.kxWorkEmployee.findFirst({
      where: { id: employeeId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!employee) throw new Error('Employee not found');

    const updateResult = await tx.kxWorkEmployee.updateMany({
      where: { id: employeeId, organizationId, deletedAt: null },
      data: employeeUpdate,
    });
    if (updateResult.count === 0) throw new Error('Employee not found');

    if (events.length > 0) {
      await tx.kxWorkEmploymentHistory.createMany({
        data: events.map((e) => ({ ...e, organizationId, employeeId })),
      });
    }

    const updated = await tx.kxWorkEmployee.findFirst({
      where: { id: employeeId, organizationId, deletedAt: null },
    });

    return { employee: updated, eventCount: events.length };
  });
};
export default {
  createEmployeeWithHistory,
  transitionEmployee,
  transitionBranches,
  transitionEvents,

};
