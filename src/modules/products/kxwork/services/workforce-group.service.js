// src/modules/products/kxwork/services/workforce-group.service.js

import workforceGroupDb from '../db/workforce-group.db.js';
import employeeDb from '../db/employee.db.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import audit from '../../../platform/audit/index.js';

// ============================================================
// HELPERS
// ============================================================

const requireMembership = async (userId, organizationId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) throw new Error('You do not have access to this organization');
};

// ============================================================
// CREATE
// ============================================================

const createGroup = async (userId, organizationId, payload) => {
  await requireMembership(userId, organizationId);

  const name = (payload.name || '').trim();
  if (!name) throw new Error('Workforce group name is required');

  if (await workforceGroupDb.findGroupByName(organizationId, name)) {
    throw new Error(`Workforce group "${name}" already exists`);
  }

  if (payload.isActive !== undefined && typeof payload.isActive !== 'boolean') {
    throw new Error('isActive must be a boolean');
  }

  const group = await workforceGroupDb.createGroup({
    organizationId,
    name,
    description: payload.description ?? null,
    isActive: payload.isActive !== false,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_WORKFORCE_GROUP_CREATED',
    resource: 'workforce_group',
    resourceId: group.id,
    metadata: { name: group.name },
  });

  return group;
};

// ============================================================
// READ
// ============================================================

const getGroup = async (userId, organizationId, groupId) => {
  await requireMembership(userId, organizationId);
  const group = await workforceGroupDb.findGroupById(groupId, organizationId);
  if (!group) throw new Error('Workforce group not found');
  return group;
};

const listGroups = async (userId, organizationId, filters = {}) => {
  await requireMembership(userId, organizationId);
  return workforceGroupDb.findGroupsByOrganization(organizationId, filters);
};

// ============================================================
// UPDATE
// ============================================================

const updateGroup = async (userId, organizationId, groupId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await workforceGroupDb.findGroupById(groupId, organizationId);
  if (!existing) throw new Error('Workforce group not found');

  const data = {};

  if (payload.name !== undefined) {
    const name = (payload.name || '').trim();
    if (!name) throw new Error('Workforce group name cannot be empty');
    if (name !== existing.name) {
      const dup = await workforceGroupDb.findGroupByName(organizationId, name);
      if (dup && dup.id !== groupId) {
        throw new Error(`Workforce group "${name}" already exists`);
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

  const updated = await workforceGroupDb.updateGroup(groupId, organizationId, data);
  if (!updated) throw new Error('Workforce group not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_WORKFORCE_GROUP_UPDATED',
    resource: 'workforce_group',
    resourceId: groupId,
    metadata: { updatedFields: Object.keys(data) },
  });

  return updated;
};

// ============================================================
// DELETE (soft)
// ============================================================

const deleteGroup = async (userId, organizationId, groupId) => {
  await requireMembership(userId, organizationId);

  const existing = await workforceGroupDb.findGroupById(groupId, organizationId);
  if (!existing) throw new Error('Workforce group not found');

  const memberCount = await workforceGroupDb.countActiveMembers(groupId, organizationId);
  if (memberCount > 0) {
    throw new Error(
      `Cannot delete workforce group: ${memberCount} active member(s) are assigned. Reassign or end their memberships first.`
    );
  }

  const scheduleCount = await workforceGroupDb.countActiveSchedules(groupId, organizationId);
  if (scheduleCount > 0) {
    throw new Error(
      `Cannot delete workforce group: ${scheduleCount} active schedule(s) reference it. Reassign or deactivate them first.`
    );
  }

  const deleted = await workforceGroupDb.softDeleteGroup(groupId, organizationId);
  if (!deleted) throw new Error('Workforce group not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_WORKFORCE_GROUP_DELETED',
    resource: 'workforce_group',
    resourceId: groupId,
    metadata: { name: deleted.name },
  });

  return deleted;
};

// ============================================================
// MEMBERSHIP
// ============================================================

const listMembers = async (userId, organizationId, groupId) => {
  await requireMembership(userId, organizationId);
  const group = await workforceGroupDb.findGroupById(groupId, organizationId);
  if (!group) throw new Error('Workforce group not found');
  return workforceGroupDb.listMembersOfGroup(groupId, organizationId);
};

const assignMember = async (userId, organizationId, groupId, payload) => {
  await requireMembership(userId, organizationId);

  const employeeId = payload.employeeId;
  if (!employeeId || typeof employeeId !== 'string') {
    throw new Error('employeeId is required');
  }

  let effectiveFrom = payload.effectiveFrom ? new Date(payload.effectiveFrom) : new Date();
  if (Number.isNaN(effectiveFrom.getTime())) {
    throw new Error('effectiveFrom must be a valid date');
  }

  const membership = await workforceGroupDb.assignMember({
    organizationId,
    groupId,
    employeeId,
    effectiveFrom,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_WORKFORCE_GROUP_MEMBER_ASSIGNED',
    resource: 'workforce_group_membership',
    resourceId: membership.id,
    metadata: {
      workforceGroupId: groupId,
      employeeId,
      effectiveFrom: effectiveFrom.toISOString(),
    },
  });

  return membership;
};

const endMembership = async (userId, organizationId, groupId, employeeId) => {
  await requireMembership(userId, organizationId);

  const membership = await workforceGroupDb.endMembership({
    organizationId,
    groupId,
    employeeId,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_WORKFORCE_GROUP_MEMBER_ENDED',
    resource: 'workforce_group_membership',
    resourceId: membership.id,
    metadata: { workforceGroupId: groupId, employeeId },
  });

  return membership;
};

export default {
  createGroup,
  getGroup,
  listGroups,
  updateGroup,
  deleteGroup,
  listMembers,
  assignMember,
  endMembership,
};