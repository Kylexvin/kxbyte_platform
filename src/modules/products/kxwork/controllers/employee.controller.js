// src/modules/products/kxwork/controllers/employee.controller.js

import employeeService from '../services/employee.service.js';
import employeeValidator from '../validators/employee.validator.js';
import authorizationService from '../../../platform/authorization/services/authorization.service.js';

// ============================================================
// QUERY PARAM PARSING
// ============================================================

const parseIntParam = (value, name) => {
  if (value === undefined) return { ok: true, value: undefined };
  const n = parseInt(value, 10);
  if (Number.isNaN(n) || n < 0) {
    return { ok: false, error: `Invalid "${name}": must be a non-negative integer` };
  }
  return { ok: true, value: n };
};

const parseBoolParam = (value, name) => {
  if (value === undefined) return { ok: true, value: undefined };
  if (value === 'true') return { ok: true, value: true };
  if (value === 'false') return { ok: true, value: false };
  return { ok: false, error: `Invalid "${name}": must be "true" or "false"` };
};

const parseNullableId = (value) => {
  if (value === undefined) return undefined;
  if (value === 'null' || value === '') return null;
  return value;
};

// ============================================================
// FIELD CLASSIFICATION (for unified PATCH)
// ============================================================

const PROFILE_FIELDS = new Set(['firstName', 'lastName', 'email', 'phone']);
const TRACKED_FIELDS = new Set([
  'departmentId', 'positionId', 'managerId', 'employmentTypeId', 'isPromotion',
]);

const splitUpdatePayload = (body) => {
  const profile = {};
  const tracked = {};
  const unknown = [];

  for (const key of Object.keys(body)) {
    if (PROFILE_FIELDS.has(key)) profile[key] = body[key];
    else if (TRACKED_FIELDS.has(key)) tracked[key] = body[key];
    else unknown.push(key);
  }

  return { profile, tracked, unknown };
};

// ============================================================
// CREATE
// ============================================================

const createEmployee = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = employeeValidator.validateCreateEmployee(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.create'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to create employees' });
    }

    const employee = await employeeService.createEmployee(userId, organizationId, req.body);
    res.status(201).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (
      error.message === 'Employee number is required' ||
      error.message === 'Email is required' ||
      error.message === 'First name is required' ||
      error.message === 'Last name is required' ||
      error.message === 'Department not found' ||
      error.message === 'Department is inactive' ||
      error.message === 'Position not found' ||
      error.message === 'Position is inactive' ||
      error.message === 'Employment type not found' ||
      error.message === 'Employment type is inactive' ||
      error.message === 'Manager not found' ||
      error.message === 'Manager is not in an active employment state' ||
      error.message === 'User is not a member of this organization'
    ) {
      return res.status(400).json({ error: error.message });
    }
    if (/^Employee number ".+" already exists$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    if (/^Email ".+" already exists for this organization$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    if (error.message === 'This user is already linked to another employee in this organization') {
      return res.status(409).json({ error: error.message });
    }
    console.error('Create employee error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// INVITE EMPLOYEE
// ============================================================

const inviteEmployee = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.invite'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to invite employees' });
    }

    const invitation = await employeeService.inviteEmployee(
      userId, organizationId, employeeId, req.body
    );
    res.status(201).json({ invitation });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    if (
      error.message === 'Employee is already linked to a user' ||
      error.message === 'Employee has no email' ||
      error.message === 'Cannot invite an employee who has left'
    ) {
      return res.status(409).json({ error: error.message });
    }
    if (error.message === 'Role not found in this organization') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'One or more branches do not belong to this organization') {
      return res.status(400).json({ error: error.message });
    }
    console.error('Invite employee error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// LIST
// ============================================================

const listEmployees = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view employees' });
    }

    const limit = parseIntParam(req.query.limit, 'limit');
    if (!limit.ok) return res.status(400).json({ error: limit.error });

    const offset = parseIntParam(req.query.offset, 'offset');
    if (!offset.ok) return res.status(400).json({ error: offset.error });

    const isLinked = parseBoolParam(req.query.isLinked, 'isLinked');
    if (!isLinked.ok) return res.status(400).json({ error: isLinked.error });

    const includeDeleted = parseBoolParam(req.query.includeDeleted, 'includeDeleted');
    if (!includeDeleted.ok) return res.status(400).json({ error: includeDeleted.error });

    const result = await employeeService.listEmployees(userId, organizationId, {
      limit: limit.value ?? 50,
      offset: offset.value ?? 0,
      search: req.query.search,
      departmentId: parseNullableId(req.query.departmentId),
      positionId: parseNullableId(req.query.positionId),
      employmentTypeId: parseNullableId(req.query.employmentTypeId),
      managerId: parseNullableId(req.query.managerId),
      branchId: parseNullableId(req.query.branchId),
      employmentState: req.query.employmentState,
      isLinked: isLinked.value,
      includeDeleted: includeDeleted.value ?? false,
    });
    res.status(200).json(result);
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    console.error('List employees error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// GET ONE
// ============================================================

const getEmployee = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view employees' });
    }

    const employee = await employeeService.getEmployee(userId, organizationId, employeeId);
    res.status(200).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Get employee error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// GET HISTORY
// ============================================================

const getHistory = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view employees' });
    }

    const limit = parseIntParam(req.query.limit, 'limit');
    if (!limit.ok) return res.status(400).json({ error: limit.error });

    const offset = parseIntParam(req.query.offset, 'offset');
    if (!offset.ok) return res.status(400).json({ error: offset.error });

    const history = await employeeService.getHistory(userId, organizationId, employeeId, {
      limit: limit.value ?? 50,
      offset: offset.value ?? 0,
      changeType: req.query.changeType,
      from: req.query.from,
      to: req.query.to,
    });
    res.status(200).json(history);
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Get employee history error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// UNIFIED PATCH — profile + tracked fields
// ============================================================

const updateEmployee = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.update'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update employees' });
    }

    const { profile, tracked, unknown } = splitUpdatePayload(req.body);

    if (unknown.length > 0) {
      return res.status(400).json({
        error: `Unsupported fields: ${unknown.join(', ')}`,
      });
    }
    if (Object.keys(profile).length === 0 && Object.keys(tracked).length === 0) {
      return res.status(400).json({ error: 'No updatable fields provided' });
    }

    let employee = null;

    if (Object.keys(profile).length > 0) {
      const validation = employeeValidator.validateUpdateProfile(profile);
      if (!validation.valid) return res.status(400).json({ errors: validation.errors });

      employee = await employeeService.updateProfile(
        userId, organizationId, employeeId, profile
      );
    }

    if (Object.keys(tracked).length > 0) {
      const validation = employeeValidator.validateUpdateTracked(tracked);
      if (!validation.valid) return res.status(400).json({ errors: validation.errors });

      employee = await employeeService.updateTrackedFields(
        userId, organizationId, employeeId, tracked
      );
    }

    res.status(200).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    if (
      error.message === 'First name cannot be empty' ||
      error.message === 'Last name cannot be empty' ||
      error.message === 'Email cannot be empty' ||
      error.message === 'Department not found' ||
      error.message === 'Department is inactive' ||
      error.message === 'Position not found' ||
      error.message === 'Position is inactive' ||
      error.message === 'Employment type not found' ||
      error.message === 'Employment type is inactive' ||
      error.message === 'Manager not found' ||
      error.message === 'Manager is not in an active employment state' ||
      error.message === 'An employee cannot be their own manager' ||
      error.message === 'Cannot set a subordinate as manager (would create a cycle)' ||
      error.message === 'Invalid manager chain: cycle detected' ||
      error.message === 'Invalid manager chain: broken reference'
    ) {
      return res.status(400).json({ error: error.message });
    }
    if (/^Email ".+" already exists for this organization$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    if (error.message === 'Archived employees cannot be modified') {
      return res.status(409).json({ error: error.message });
    }
    console.error('Update employee error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// ACTIVATE
// ============================================================

const activateEmployee = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = employeeValidator.validateActivate(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.activate'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to activate employees' });
    }

    const employee = await employeeService.activateEmployee(
      userId, organizationId, employeeId, req.body
    );
    res.status(200).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    if (
      error.message === 'Only DRAFT employees can be activated' ||
      error.message === 'dateJoined is required to activate an employee'
    ) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Activate employee error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// TRANSITION STATE
// ============================================================

const transitionState = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = employeeValidator.validateTransitionState(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.update'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update employees' });
    }

    const employee = await employeeService.transitionState(
      userId, organizationId, employeeId, req.body
    );
    res.status(200).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'Use /activate to activate a DRAFT employee') {
      return res.status(400).json({ error: error.message });
    }
    if (/^Invalid state transition: .+$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Transition employee state error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// LINK USER
// ============================================================

const linkUser = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = employeeValidator.validateLinkUser(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.linkUser'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to link Suite identities' });
    }

    const employee = await employeeService.linkUser(
      userId, organizationId, employeeId, req.body
    );
    res.status(200).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'User is not a member of this organization') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'This user is already linked to another employee in this organization') {
      return res.status(409).json({ error: error.message });
    }
    console.error('Link user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// REPLACE BRANCHES
// ============================================================

const replaceBranches = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = employeeValidator.validateReplaceBranches(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.employee.branches'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to manage employee branches' });
    }

    const employee = await employeeService.replaceBranches(
      userId, organizationId, employeeId, req.body
    );
    res.status(200).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'One or more branches do not belong to this organization') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Archived employees cannot be modified') {
      return res.status(409).json({ error: error.message });
    }
    console.error('Replace employee branches error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// GET MY EMPLOYEE
// ============================================================

const getMyEmployee = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId } = req.params;

    const employee = await employeeService.getMyEmployee(userId, organizationId);
    res.status(200).json({ employee });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'No employee profile linked to your account') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Get my employee error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export default {
  createEmployee,
  inviteEmployee,
  listEmployees,
  getMyEmployee,
  getEmployee,
  getHistory,
  updateEmployee,
  activateEmployee,
  transitionState,
  linkUser,
  replaceBranches,
};