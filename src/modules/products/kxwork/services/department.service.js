// src/modules/products/kxwork/services/department.service.js

import departmentDb from '../db/department.db.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import prisma from '../../../../database/postgres/prisma.js';
import audit from '../../../platform/audit/index.js';

// ============================================================
// HELPERS
// ============================================================

const normalizeCode = (code) => {
  if (code === undefined || code === null) return null;
  const trimmed = String(code).trim();
  return trimmed === '' ? null : trimmed;
};

const assertBranchBelongsToOrg = async (branchId, organizationId) => {
  if (branchId === undefined || branchId === null) return null;
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, organizationId },
    select: { id: true },
  });
  if (!branch) {
    throw new Error('Branch not found in this organization');
  }
  return branch.id;
};

const assertParentValid = async (parentId, departmentId, organizationId) => {
  if (parentId === undefined || parentId === null) return null;

  if (departmentId && parentId === departmentId) {
    throw new Error('A department cannot be its own parent');
  }

  const parent = await departmentDb.findDepartmentById(parentId, organizationId);
  if (!parent) {
    throw new Error('Parent department not found in this organization');
  }

  if (departmentId) {
    const { chain, cycleDetected, brokenParentId } =
      await departmentDb.findAncestors(parentId, organizationId);

    if (cycleDetected) {
      throw new Error('Invalid department hierarchy: cycle detected');
    }
    if (brokenParentId) {
      throw new Error('Invalid department hierarchy: broken parent reference');
    }
    if (chain.includes(departmentId)) {
      throw new Error('Cannot set a descendant as parent (would create a cycle)');
    }
  }

  return parent.id;
};

// ============================================================
// CREATE
// ============================================================

const createDepartment = async (userId, organizationId, payload) => {
  const organization = await orgDb.findOrganizationById(organizationId);
  if (!organization) {
    throw new Error('Organization not found');
  }

  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const name = (payload.name || '').trim();
  if (!name) throw new Error('Department name is required');

  const code = normalizeCode(payload.code);

  if (code) {
    const existing = await departmentDb.findDepartmentByCode(organizationId, code);
    if (existing) throw new Error(`Department code "${code}" already exists`);
  }

  const branchId = await assertBranchBelongsToOrg(payload.branchId, organizationId);
  const parentId = await assertParentValid(payload.parentId, null, organizationId);

  const department = await departmentDb.createDepartment({
    organizationId,
    name,
    code,
    description: payload.description ?? null,
    branchId,
    parentId,
    isActive: payload.isActive !== false,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_DEPARTMENT_CREATED',
    resource: 'department',
    resourceId: department.id,
    metadata: { name: department.name, code: department.code },
  });

  return department;
};

// ============================================================
// READ
// ============================================================

const getDepartment = async (userId, organizationId, departmentId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const department = await departmentDb.findDepartmentById(departmentId, organizationId);
  if (!department) {
    throw new Error('Department not found');
  }
  return department;
};

const listDepartments = async (userId, organizationId, filters = {}) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  return departmentDb.findDepartmentsByOrganization(organizationId, filters);
};

// ============================================================
// UPDATE
// ============================================================

const updateDepartment = async (userId, organizationId, departmentId, payload) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const existing = await departmentDb.findDepartmentById(departmentId, organizationId);
  if (!existing) throw new Error('Department not found');

  const data = {};

  if (payload.name !== undefined) {
    const name = (payload.name || '').trim();
    if (!name) throw new Error('Department name cannot be empty');
    data.name = name;
  }

  if (payload.code !== undefined) {
    const code = normalizeCode(payload.code);
    if (code && code !== existing.code) {
      const dup = await departmentDb.findDepartmentByCode(organizationId, code);
      if (dup) throw new Error(`Department code "${code}" already exists`);
    }
    data.code = code;
  }

  if (payload.description !== undefined) {
    data.description = payload.description;
  }

  if (payload.branchId !== undefined) {
    data.branchId = await assertBranchBelongsToOrg(payload.branchId, organizationId);
  }

  if (payload.parentId !== undefined) {
    data.parentId = await assertParentValid(payload.parentId, departmentId, organizationId);
  }

  if (payload.isActive !== undefined) {
    data.isActive = !!payload.isActive;
  }

  if (Object.keys(data).length === 0) return existing;

  const updated = await departmentDb.updateDepartment(departmentId, organizationId, data);
  if (!updated) throw new Error('Department not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_DEPARTMENT_UPDATED',
    resource: 'department',
    resourceId: updated.id,
    metadata: { updatedFields: Object.keys(data) },
  });

  return updated;
};

// ============================================================
// DELETE (soft)
// ============================================================

const deleteDepartment = async (userId, organizationId, departmentId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const existing = await departmentDb.findDepartmentById(departmentId, organizationId);
  if (!existing) throw new Error('Department not found');

  const activeChildren = await departmentDb.countActiveChildren(departmentId, organizationId);
  if (activeChildren > 0) {
    throw new Error(
      `Cannot delete department: ${activeChildren} active child department(s) exist. Reassign or delete them first.`
    );
  }

  const employeeCount = await departmentDb.countActiveEmployees(departmentId, organizationId);
  if (employeeCount > 0) {
    throw new Error(
      `Cannot delete department: ${employeeCount} active employee(s) are assigned. Reassign them first.`
    );
  }

  const positionCount = await departmentDb.countActivePositions(departmentId, organizationId);
  if (positionCount > 0) {
    throw new Error(
      `Cannot delete department: ${positionCount} active position(s) reference it. Reassign or deactivate them first.`
    );
  }

  const deleted = await departmentDb.softDeleteDepartment(departmentId, organizationId);
  if (!deleted) throw new Error('Department not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_DEPARTMENT_DELETED',
    resource: 'department',
    resourceId: deleted.id,
    metadata: { name: deleted.name, code: deleted.code },
  });

  return deleted;
};

export default {
  createDepartment,
  getDepartment,
  listDepartments,
  updateDepartment,
  deleteDepartment,
};