// src/modules/products/kxwork/services/employee.service.js

import employeeDb from '../db/employee.db.js';
import employeeTransitionDb from '../db/employee-transition.db.js';
import employmentHistoryDb from '../db/employment-history.db.js';
import departmentDb from '../db/department.db.js';
import positionDb from '../db/position.db.js';
import employmentTypeDb from '../db/employment-type.db.js';
import linkingService from './employee-linking.service.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import audit from '../../../platform/audit/index.js';
import prisma from '../../../../database/postgres/prisma.js';
import invitationService from '../../../platform/organizations/services/invitation.service.js';
import roleDb from '../../../platform/authorization/db/role.db.js';

// ============================================================
// STATE MACHINE
// ============================================================

const STATE_TRANSITIONS = {
  DRAFT: ['TERMINATED', 'ARCHIVED'],
  ACTIVE: ['SUSPENDED', 'RESIGNED', 'TERMINATED', 'ARCHIVED'],
  SUSPENDED: ['ACTIVE', 'RESIGNED', 'TERMINATED', 'ARCHIVED'],
  RESIGNED: ['ARCHIVED'],
  TERMINATED: ['ARCHIVED'],
  ARCHIVED: [],
};

const changeTypeForTransition = (fromState, toState) => {
  if (toState === 'RESIGNED') return 'RESIGNED';
  if (toState === 'TERMINATED') return 'TERMINATED';
  if (toState === 'ARCHIVED') return 'ARCHIVED';
  if (toState === 'ACTIVE' && fromState === 'SUSPENDED') return 'STATE_CHANGED';
  return 'STATE_CHANGED';
};

// ============================================================
// HELPERS
// ============================================================

const requireMembership = async (userId, organizationId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) throw new Error('You do not have access to this organization');
};

const validateDepartment = async (departmentId, organizationId) => {
  if (departmentId === undefined || departmentId === null) return null;
  const department = await departmentDb.findDepartmentById(departmentId, organizationId);
  if (!department) throw new Error('Department not found');
  if (!department.isActive) throw new Error('Department is inactive');
  return department.id;
};

const validatePosition = async (positionId, organizationId) => {
  if (positionId === undefined || positionId === null) return null;
  const position = await positionDb.findPositionById(positionId, organizationId);
  if (!position) throw new Error('Position not found');
  if (!position.isActive) throw new Error('Position is inactive');
  return position.id;
};

const validateEmploymentType = async (employmentTypeId, organizationId) => {
  if (employmentTypeId === undefined || employmentTypeId === null) return null;
  const employmentType = await employmentTypeDb.findEmploymentTypeById(
    employmentTypeId, organizationId
  );
  if (!employmentType) throw new Error('Employment type not found');
  if (!employmentType.isActive) throw new Error('Employment type is inactive');
  return employmentType.id;
};

const validateManager = async (managerId, employeeId, organizationId) => {
  if (managerId === undefined || managerId === null) return null;

  if (managerId === employeeId) {
    throw new Error('An employee cannot be their own manager');
  }

  const manager = await employeeDb.findEmployeeById(managerId, organizationId);
  if (!manager) throw new Error('Manager not found');
  if (!['DRAFT', 'ACTIVE', 'SUSPENDED'].includes(manager.employmentState)) {
    throw new Error('Manager is not in an active employment state');
  }

  if (employeeId) {
    const { chain, cycleDetected, brokenManagerId } =
      await employeeDb.findManagerChain(managerId, organizationId);
    if (cycleDetected) throw new Error('Invalid manager chain: cycle detected');
    if (brokenManagerId) throw new Error('Invalid manager chain: broken reference');
    if (chain.includes(employeeId)) {
      throw new Error('Cannot set a subordinate as manager (would create a cycle)');
    }
  }

  return manager.id;
};

const validateUserId = async (userId, employeeId, organizationId) => {
  if (userId === undefined || userId === null) return null;

  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) throw new Error('User is not a member of this organization');

  const existing = await employeeDb.findByUserId(organizationId, userId);
  if (existing && existing.id !== employeeId) {
    throw new Error('This user is already linked to another employee in this organization');
  }

  return userId;
};

const validateBranchIds = async (branchIds, organizationId) => {
  if (!Array.isArray(branchIds)) throw new Error('branchIds must be an array');
  const unique = [...new Set(branchIds)];
  if (unique.length === 0) return unique;

  const branches = await prisma.branch.findMany({
    where: { id: { in: unique }, organizationId },
    select: { id: true },
  });

  if (branches.length !== unique.length) {
    throw new Error('One or more branches do not belong to this organization');
  }

  return unique;
};

// ============================================================
// CREATE
// ============================================================

const createEmployee = async (userId, organizationId, payload) => {
  await requireMembership(userId, organizationId);

  const employeeNumber = (payload.employeeNumber || '').trim();
  if (!employeeNumber) throw new Error('Employee number is required');
  if (await employeeDb.findByEmployeeNumber(organizationId, employeeNumber)) {
    throw new Error(`Employee number "${employeeNumber}" already exists`);
  }

  const email = (payload.email || '').trim().toLowerCase();
  if (!email) throw new Error('Email is required');
  if (await employeeDb.findByEmail(organizationId, email)) {
    throw new Error(`Email "${email}" already exists for this organization`);
  }

  const firstName = (payload.firstName || '').trim();
  const lastName = (payload.lastName || '').trim();
  if (!firstName) throw new Error('First name is required');
  if (!lastName) throw new Error('Last name is required');

  const departmentId = await validateDepartment(payload.departmentId, organizationId);
  const positionId = await validatePosition(payload.positionId, organizationId);
  const employmentTypeId = await validateEmploymentType(
    payload.employmentTypeId, organizationId
  );
  const managerId = await validateManager(payload.managerId, null, organizationId);
  const linkedUserId = await validateUserId(payload.userId, null, organizationId);

  const now = new Date();

  const employeeData = {
    organizationId,
    employeeNumber,
    firstName,
    lastName,
    email,
    phone: payload.phone ?? null,
    employmentState: 'DRAFT',
    dateJoined: null,
    departmentId,
    positionId,
    employmentTypeId,
    managerId,
    userId: linkedUserId,
  };

  const historyData = {
    changeType: 'CREATED',
    employmentState: 'DRAFT',
    departmentId,
    positionId,
    managerId,
    employmentTypeId,
    branchId: null,
    salary: null,
    currency: 'KES',
    effectiveFrom: now,
    effectiveTo: null,
    reason: null,
    actorId: userId,
  };

  const { employee } = await employeeTransitionDb.createEmployeeWithHistory(
    employeeData, historyData
  );

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_CREATED',
    resource: 'employee',
    resourceId: employee.id,
    metadata: { employeeNumber, email },
  });

  // Auto-link: if this email already belongs to an org member, link now.
  try {
    const linkResult = await linkingService.tryLinkForEmployee(organizationId, employee);
    if (linkResult.status === 'linked') {
      console.log(`[KxWork] Employee ${linkResult.employeeId} auto-linked to a Suite user`);
    }
  } catch (err) {
    console.error('[KxWork] Auto-link on create failed:', err.message);
  }

  const fresh = await employeeDb.findEmployeeById(employee.id, organizationId);
  if (fresh && !fresh.userId) {
    fresh.pendingInvitation = await employeeDb.findPendingInvitationForEmployee(
      organizationId, fresh.email
    );
  } else if (fresh) {
    fresh.pendingInvitation = null;
  }
  return fresh;
};

// ============================================================
// INVITE EMPLOYEE TO SUITE
// ============================================================

const inviteEmployee = async (userId, organizationId, employeeId, payload = {}) => {
  await requireMembership(userId, organizationId);

  const emp = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!emp) throw new Error('Employee not found');
  if (emp.userId) throw new Error('Employee is already linked to a user');
  if (!emp.email) throw new Error('Employee has no email');
  if (['RESIGNED', 'TERMINATED', 'ARCHIVED'].includes(emp.employmentState)) {
    throw new Error('Cannot invite an employee who has left');
  }

  let roleId = null;
  if (payload.roleId) {
    const role = await roleDb.findRoleById(payload.roleId);
    if (!role || (role.organizationId && role.organizationId !== organizationId)) {
      throw new Error('Role not found in this organization');
    }
    roleId = role.id;
  }

  const branchIds = payload.branchIds?.length
    ? await validateBranchIds(payload.branchIds, organizationId)
    : [];

  const invitation = await invitationService.sendInvitation(
    userId, organizationId, emp.email, roleId, branchIds
  );

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_INVITED',
    resource: 'employee',
    resourceId: employeeId,
    metadata: { email: emp.email, roleId, invitationId: invitation.id },
  });

  return invitation;
};


// ============================================================
// READ
// ============================================================

const getEmployee = async (userId, organizationId, employeeId) => {
  await requireMembership(userId, organizationId);
  const employee = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!employee) throw new Error('Employee not found');

  // Attach pending invitation when unlinked, so the UI can distinguish
  // "never invited" from "invite sent, awaiting acceptance".
  if (!employee.userId) {
    employee.pendingInvitation = await employeeDb.findPendingInvitationForEmployee(
      organizationId,
      employee.email
    );
  } else {
    employee.pendingInvitation = null;
  }

  return employee;
};

const listEmployees = async (userId, organizationId, filters = {}) => {
  await requireMembership(userId, organizationId);
  return employeeDb.findEmployeesByOrganization(organizationId, filters);
};

const getHistory = async (userId, organizationId, employeeId, filters = {}) => {
  await requireMembership(userId, organizationId);
  const employee = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!employee) throw new Error('Employee not found');
  return employmentHistoryDb.findHistoryByEmployee(organizationId, employeeId, filters);
};

// ============================================================
// UPDATE — profile (no history)
// ============================================================

const updateProfile = async (userId, organizationId, employeeId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!existing) throw new Error('Employee not found');

  const data = {};

  if (payload.firstName !== undefined) {
    const v = (payload.firstName || '').trim();
    if (!v) throw new Error('First name cannot be empty');
    data.firstName = v;
  }
  if (payload.lastName !== undefined) {
    const v = (payload.lastName || '').trim();
    if (!v) throw new Error('Last name cannot be empty');
    data.lastName = v;
  }
  if (payload.phone !== undefined) {
    data.phone = payload.phone ?? null;
  }
  if (payload.email !== undefined) {
    const v = (payload.email || '').trim().toLowerCase();
    if (!v) throw new Error('Email cannot be empty');
    if (v !== existing.email) {
      const dup = await employeeDb.findByEmail(organizationId, v);
      if (dup) throw new Error(`Email "${v}" already exists for this organization`);
    }
    data.email = v;
  }

  if (Object.keys(data).length === 0) return existing;

  const updated = await employeeDb.updateEmployee(employeeId, organizationId, data);
  if (!updated) throw new Error('Employee not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_PROFILE_UPDATED',
    resource: 'employee',
    resourceId: employeeId,
    metadata: { updatedFields: Object.keys(data) },
  });

  // If email changed on an unlinked employee, re-check for a match.
  if (data.email && !existing.userId) {
    try {
      await linkingService.tryLinkForEmployee(organizationId, updated);
    } catch (err) {
      console.error('[KxWork] Auto-link on email change failed:', err.message);
    }
  }

  return employeeDb.findEmployeeById(employeeId, organizationId);
};

// ============================================================
// UPDATE — tracked fields (writes event history)
// ============================================================

const updateTrackedFields = async (userId, organizationId, employeeId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!existing) throw new Error('Employee not found');
  if (existing.employmentState === 'ARCHIVED') {
    throw new Error('Archived employees cannot be modified');
  }

  const employeeUpdate = {};
  const changes = [];

  if (payload.departmentId !== undefined) {
    const next = await validateDepartment(payload.departmentId, organizationId);
    if (next !== existing.departmentId) {
      employeeUpdate.departmentId = next;
      changes.push({ changeType: 'DEPARTMENT_CHANGED', departmentId: next });
    }
  }

  if (payload.positionId !== undefined) {
    const next = await validatePosition(payload.positionId, organizationId);
    if (next !== existing.positionId) {
      employeeUpdate.positionId = next;
      changes.push({
        changeType: payload.isPromotion === true ? 'PROMOTED' : 'POSITION_CHANGED',
        positionId: next,
      });
    }
  }

  if (payload.managerId !== undefined) {
    const next = await validateManager(payload.managerId, employeeId, organizationId);
    if (next !== existing.managerId) {
      employeeUpdate.managerId = next;
      changes.push({ changeType: 'MANAGER_CHANGED', managerId: next });
    }
  }

  if (payload.employmentTypeId !== undefined) {
    const next = await validateEmploymentType(payload.employmentTypeId, organizationId);
    if (next !== existing.employmentTypeId) {
      employeeUpdate.employmentTypeId = next;
      changes.push({
        changeType: 'EMPLOYMENT_TYPE_CHANGED',
        employmentTypeId: next,
      });
    }
  }

  if (Object.keys(employeeUpdate).length === 0) {
    return employeeDb.findEmployeeById(employeeId, organizationId);
  }

  const now = new Date();

  await employeeTransitionDb.transitionEvents({
    organizationId,
    employeeId,
    employeeUpdate,
    events: changes.map((c) => ({
      changeType: c.changeType,
      employmentState: existing.employmentState,
      departmentId: c.departmentId ?? existing.departmentId,
      positionId: c.positionId ?? existing.positionId,
      managerId: c.managerId ?? existing.managerId,
      employmentTypeId: existing.employmentTypeId,
      effectiveFrom: now,
      effectiveTo: null,
      actorId: userId,
    })),
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_UPDATED',
    resource: 'employee',
    resourceId: employeeId,
    metadata: {
      changes: changes.map((c) => c.changeType)
    },
  });

  return employeeDb.findEmployeeById(employeeId, organizationId);
};

// ============================================================
// ACTIVATE (DRAFT → ACTIVE only)
// ============================================================

const activateEmployee = async (userId, organizationId, employeeId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!existing) throw new Error('Employee not found');
  if (existing.employmentState !== 'DRAFT') {
    throw new Error('Only DRAFT employees can be activated');
  }

  const dateJoined = payload.dateJoined
    ? new Date(payload.dateJoined)
    : existing.dateJoined;
  if (!dateJoined || Number.isNaN(dateJoined.getTime())) {
    throw new Error('dateJoined is required to activate an employee');
  }

  const now = new Date();

  await employeeTransitionDb.transitionEmployee({
    organizationId,
    employeeId,
    employeeUpdate: { employmentState: 'ACTIVE', dateJoined },
    historyData: {
      changeType: 'HIRED',
      employmentState: 'ACTIVE',
      departmentId: existing.departmentId,
      positionId: existing.positionId,
      managerId: existing.managerId,
      employmentTypeId: existing.employmentTypeId,
      branchId: null,
      salary: null,
      currency: 'KES',
      effectiveFrom: now,
      effectiveTo: null,
      reason: null,
      actorId: userId,
    },
    closeCurrentAt: now,
    requireOpenSnapshot: true,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_ACTIVATED',
    resource: 'employee',
    resourceId: employeeId,
    metadata: { dateJoined: dateJoined.toISOString() },
  });

  return employeeDb.findEmployeeById(employeeId, organizationId);
};

// ============================================================
// STATE TRANSITION (PATCH employmentState)
// ============================================================

const transitionState = async (userId, organizationId, employeeId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!existing) throw new Error('Employee not found');

  const toState = payload.employmentState;
  if (!toState) throw new Error('employmentState is required');

  const fromState = existing.employmentState;

  if (fromState === 'DRAFT' && toState === 'ACTIVE') {
    throw new Error('Use /activate to activate a DRAFT employee');
  }

  const allowed = STATE_TRANSITIONS[fromState] || [];
  if (!allowed.includes(toState)) {
    throw new Error(`Invalid state transition: ${fromState} → ${toState}`);
  }

  const now = new Date();
  const changeType = changeTypeForTransition(fromState, toState);

  await employeeTransitionDb.transitionEmployee({
    organizationId,
    employeeId,
    employeeUpdate: { employmentState: toState },
    historyData: {
      changeType,
      employmentState: toState,
      departmentId: existing.departmentId,
      positionId: existing.positionId,
      managerId: existing.managerId,
      employmentTypeId: existing.employmentTypeId,
      branchId: null,
      salary: null,
      currency: 'KES',
      effectiveFrom: now,
      effectiveTo: null,
      reason: payload.reason ?? null,
      actorId: userId,
    },
    closeCurrentAt: now,
    requireOpenSnapshot: true,
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_STATE_CHANGED',
    resource: 'employee',
    resourceId: employeeId,
    metadata: { from: fromState, to: toState },
  });

  return employeeDb.findEmployeeById(employeeId, organizationId);
};

// ============================================================
// LINK SUITE IDENTITY
// ============================================================

const linkUser = async (userId, organizationId, employeeId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!existing) throw new Error('Employee not found');

  const linkedUserId = await validateUserId(payload.userId, employeeId, organizationId);

  const updated = await employeeDb.updateEmployee(employeeId, organizationId, {
    userId: linkedUserId,
  });
  if (!updated) throw new Error('Employee not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_LINKED_USER',
    resource: 'employee',
    resourceId: employeeId,
    metadata: { linkedUserId },
  });

  return employeeDb.findEmployeeById(employeeId, organizationId);
};

// ============================================================
// REPLACE BRANCHES
// ============================================================

const replaceBranches = async (userId, organizationId, employeeId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!existing) throw new Error('Employee not found');
  if (existing.employmentState === 'ARCHIVED') {
    throw new Error('Archived employees cannot be modified');
  }

  const branchIds = await validateBranchIds(payload.branchIds, organizationId);

  const now = new Date();

  const result = await employeeTransitionDb.transitionBranches({
    organizationId,
    employeeId,
    newBranchIds: branchIds,
    historyTemplate: {
      employmentState: existing.employmentState,
      departmentId: existing.departmentId,
      positionId: existing.positionId,
      managerId: existing.managerId,
      employmentTypeId: existing.employmentTypeId,
      effectiveFrom: now,
      effectiveTo: null,
      actorId: userId,
    },
  });

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_BRANCHES_REPLACED',
    resource: 'employee',
    resourceId: employeeId,
    metadata: { added: result.added, removed: result.removed },
  });

  return employeeDb.findEmployeeById(employeeId, organizationId);
};

// ============================================================
// GET MY EMPLOYEE
// ============================================================

const getMyEmployee = async (userId, organizationId) => {
  await requireMembership(userId, organizationId);
  const employee = await employeeDb.findByUserId(organizationId, userId);
  if (!employee) {
    throw new Error('No employee profile linked to your account');
  }
  const full = await employeeDb.findEmployeeById(employee.id, organizationId);
  const directReportsCount = await employeeDb.countDirectReports(employee.id, organizationId);
  return { ...full, directReportsCount };
};
// ============================================================
// EXPORTS
// ============================================================

export default {
  createEmployee,
  inviteEmployee,
  getEmployee,
  listEmployees,
  getHistory,
  updateProfile,
  updateTrackedFields,
  activateEmployee,
  transitionState,
  linkUser,
  replaceBranches,
  getMyEmployee,
};