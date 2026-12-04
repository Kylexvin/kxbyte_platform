// src/modules/products/kxwork/services/position.service.js

import positionDb from '../db/position.db.js';
import departmentDb from '../db/department.db.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import audit from '../../../platform/audit/index.js';

// ============================================================
// HELPERS
// ============================================================

const normalizeCode = (code) => {
  if (code === undefined || code === null) return null;
  const trimmed = String(code).trim();
  return trimmed === '' ? null : trimmed;
};

const assertDepartmentValid = async (departmentId, organizationId) => {
  if (departmentId === undefined || departmentId === null) return null;

  const department = await departmentDb.findDepartmentById(departmentId, organizationId);
  if (!department) {
    throw new Error('Department not found');
  }
  if (!department.isActive) {
    throw new Error('Department is inactive');
  }
  return department.id;
};

// ============================================================
// CREATE
// ============================================================

const createPosition = async (userId, organizationId, payload) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const name = (payload.name || '').trim();
  if (!name) throw new Error('Position name is required');

  const code = normalizeCode(payload.code);

  if (code) {
    const existing = await positionDb.findPositionByCode(organizationId, code);
    if (existing) throw new Error(`Position code "${code}" already exists`);
  }

  const departmentId = await assertDepartmentValid(payload.departmentId, organizationId);

  if (payload.isActive !== undefined && typeof payload.isActive !== 'boolean') {
    throw new Error('isActive must be a boolean');
  }

  const position = await positionDb.createPosition({
    organizationId,
    name,
    code,
    description: payload.description ?? null,
    departmentId,
    grade: payload.grade ?? null,
    isActive: payload.isActive !== false,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_POSITION_CREATED',
    resource: 'position',
    resourceId: position.id,
    metadata: { name: position.name, code: position.code },
  });

  return position;
};

// ============================================================
// READ
// ============================================================

const getPosition = async (userId, organizationId, positionId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const position = await positionDb.findPositionById(positionId, organizationId);
  if (!position) throw new Error('Position not found');
  return position;
};

const listPositions = async (userId, organizationId, filters = {}) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  return positionDb.findPositionsByOrganization(organizationId, filters);
};

// ============================================================
// UPDATE
// ============================================================

const updatePosition = async (userId, organizationId, positionId, payload) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const existing = await positionDb.findPositionById(positionId, organizationId);
  if (!existing) throw new Error('Position not found');

  const data = {};

  if (payload.name !== undefined) {
    const name = (payload.name || '').trim();
    if (!name) throw new Error('Position name cannot be empty');
    data.name = name;
  }

  if (payload.code !== undefined) {
    const code = normalizeCode(payload.code);
    if (code && code !== existing.code) {
      const dup = await positionDb.findPositionByCode(organizationId, code);
      if (dup) throw new Error(`Position code "${code}" already exists`);
    }
    data.code = code;
  }

  if (payload.description !== undefined) {
    data.description = payload.description ?? null;
  }

  if (payload.departmentId !== undefined) {
    data.departmentId = await assertDepartmentValid(payload.departmentId, organizationId);
  }

  if (payload.grade !== undefined) {
    data.grade = payload.grade ?? null;
  }

  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== 'boolean') {
      throw new Error('isActive must be a boolean');
    }
    data.isActive = payload.isActive;
  }

  if (Object.keys(data).length === 0) return existing;

  const updated = await positionDb.updatePosition(positionId, organizationId, data);
  if (!updated) throw new Error('Position not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_POSITION_UPDATED',
    resource: 'position',
    resourceId: updated.id,
    metadata: { updatedFields: Object.keys(data) },
  });

  return updated;
};

// ============================================================
// DELETE (soft)
// ============================================================

const deletePosition = async (userId, organizationId, positionId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const existing = await positionDb.findPositionById(positionId, organizationId);
  if (!existing) throw new Error('Position not found');

  const employeeCount = await positionDb.countActiveEmployees(positionId, organizationId);
  if (employeeCount > 0) {
    throw new Error(
      `Cannot delete position: ${employeeCount} active employee(s) are assigned. Reassign them first.`
    );
  }

  const deleted = await positionDb.softDeletePosition(positionId, organizationId);
  if (!deleted) throw new Error('Position not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_POSITION_DELETED',
    resource: 'position',
    resourceId: deleted.id,
    metadata: { name: deleted.name, code: deleted.code },
  });

  return deleted;
};

export default {
  createPosition,
  getPosition,
  listPositions,
  updatePosition,
  deletePosition,
};