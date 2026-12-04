// src/modules/products/kxwork/services/employment-type.service.js

import employmentTypeDb from '../db/employment-type.db.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import audit from '../../../platform/audit/index.js';

// ============================================================
// CREATE
// ============================================================

const createEmploymentType = async (userId, organizationId, payload) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const name = (payload.name || '').trim();
  if (!name) throw new Error('Employment type name is required');

  const existing = await employmentTypeDb.findEmploymentTypeByName(organizationId, name);
  if (existing) throw new Error(`Employment type "${name}" already exists`);
  
  if (payload.isActive !== undefined && typeof payload.isActive !== 'boolean') {
    throw new Error('isActive must be a boolean');
  }
  const employmentType = await employmentTypeDb.createEmploymentType({
    organizationId,
    name,
    description: payload.description ?? null,
    isActive: payload.isActive !== false,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYMENT_TYPE_CREATED',
    resource: 'employment_type',
    resourceId: employmentType.id,
    metadata: { name: employmentType.name },
  });

  return employmentType;
};

// ============================================================
// READ
// ============================================================

const getEmploymentType = async (userId, organizationId, employmentTypeId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const employmentType = await employmentTypeDb.findEmploymentTypeById(
    employmentTypeId,
    organizationId
  );
  if (!employmentType) {
    throw new Error('Employment type not found');
  }
  return employmentType;
};

const listEmploymentTypes = async (userId, organizationId, filters = {}) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  return employmentTypeDb.findEmploymentTypesByOrganization(organizationId, filters);
};

// ============================================================
// UPDATE (includes isActive toggle — no delete)
// ============================================================

const updateEmploymentType = async (userId, organizationId, employmentTypeId, payload) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('You do not have access to this organization');
  }

  const existing = await employmentTypeDb.findEmploymentTypeById(
    employmentTypeId,
    organizationId
  );
  if (!existing) throw new Error('Employment type not found');

  const data = {};

  if (payload.name !== undefined) {
    const name = (payload.name || '').trim();
    if (!name) throw new Error('Employment type name cannot be empty');

    if (name !== existing.name) {
      const dup = await employmentTypeDb.findEmploymentTypeByName(organizationId, name);
      if (dup && dup.id !== employmentTypeId) {
        throw new Error(`Employment type "${name}" already exists`);
      }
    }
    data.name = name;
  }

  if (payload.description !== undefined) {
    data.description = payload.description ?? null;
  }

  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== 'boolean') {
      throw new Error('isActive must be a boolean');
    }
    data.isActive = payload.isActive;
  }

  if (Object.keys(data).length === 0) return existing;

  const updated = await employmentTypeDb.updateEmploymentType(
    employmentTypeId,
    organizationId,
    data
  );
  if (!updated) throw new Error('Employment type not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYMENT_TYPE_UPDATED',
    resource: 'employment_type',
    resourceId: updated.id,
    metadata: { updatedFields: Object.keys(data) },
  });

  return updated;
};

export default {
  createEmploymentType,
  getEmploymentType,
  listEmploymentTypes,
  updateEmploymentType,
};