// src/modules/products/kxwork/controllers/workforce-group.controller.js

import workforceGroupService from '../services/workforce-group.service.js';
import workforceGroupValidator from '../validators/workforce-group.validator.js';
import authorizationService from '../../../platform/authorization/services/authorization.service.js';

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

const handleError = (res, error, ctx) => {
  if (error.message === 'You do not have access to this organization') {
    return res.status(403).json({ error: error.message });
  }
  if (
    error.message === 'Workforce group not found' ||
    error.message === 'Employee not found'
  ) {
    return res.status(404).json({ error: error.message });
  }
  if (
    error.message === 'Workforce group name is required' ||
    error.message === 'Workforce group name cannot be empty' ||
    error.message === 'isActive must be a boolean' ||
    error.message === 'employeeId is required' ||
    error.message === 'effectiveFrom must be a valid date' ||
    error.message === 'Cannot assign an employee who has left' ||
    error.message === 'effectiveFrom cannot be earlier than the current membership start'
  ) {
    return res.status(400).json({ error: error.message });
  }
  if (/^Workforce group ".+" already exists$/.test(error.message)) {
    return res.status(409).json({ error: error.message });
  }
  if (error.message === 'Employee is already a member of this group') {
    return res.status(409).json({ error: error.message });
  }
  if (error.message === 'Workforce group is inactive') {
    return res.status(409).json({ error: error.message });
  }
  if (/^Cannot delete workforce group: .+$/.test(error.message)) {
    return res.status(409).json({ error: error.message });
  }
  if (error.message === 'No active membership found for this employee in this group') {
    return res.status(404).json({ error: error.message });
  }
  if (error.message === 'Cannot end a membership before its effective start date') {
    return res.status(400).json({ error: error.message });
  }
  console.error(`${ctx} error:`, error);
  res.status(500).json({ error: 'Internal server error' });
};

// ============================================================
// CREATE
// ============================================================

const createGroup = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = workforceGroupValidator.validateCreateGroup(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.create'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to create workforce groups' });
    }

    const group = await workforceGroupService.createGroup(userId, organizationId, req.body);
    res.status(201).json({ group });
  } catch (error) {
    handleError(res, error, 'Create workforce group');
  }
};

// ============================================================
// LIST / GET
// ============================================================

const listGroups = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view workforce groups' });
    }

    const limit = parseIntParam(req.query.limit, 'limit');
    if (!limit.ok) return res.status(400).json({ error: limit.error });
    const offset = parseIntParam(req.query.offset, 'offset');
    if (!offset.ok) return res.status(400).json({ error: offset.error });
    const isActive = parseBoolParam(req.query.isActive, 'isActive');
    if (!isActive.ok) return res.status(400).json({ error: isActive.error });

    const groups = await workforceGroupService.listGroups(userId, organizationId, {
      limit: limit.value ?? 50,
      offset: offset.value ?? 0,
      search: req.query.search,
      isActive: isActive.value,
    });
    res.status(200).json(groups);
  } catch (error) {
    handleError(res, error, 'List workforce groups');
  }
};

const getGroup = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, groupId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view workforce groups' });
    }

    const group = await workforceGroupService.getGroup(userId, organizationId, groupId);
    res.status(200).json({ group });
  } catch (error) {
    handleError(res, error, 'Get workforce group');
  }
};

// ============================================================
// UPDATE / DELETE
// ============================================================

const updateGroup = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = workforceGroupValidator.validateUpdateGroup(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId, groupId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.update'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update workforce groups' });
    }

    const group = await workforceGroupService.updateGroup(userId, organizationId, groupId, req.body);
    res.status(200).json({ group });
  } catch (error) {
    handleError(res, error, 'Update workforce group');
  }
};

const deleteGroup = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, groupId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.delete'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to delete workforce groups' });
    }

    const group = await workforceGroupService.deleteGroup(userId, organizationId, groupId);
    res.status(200).json({ group });
  } catch (error) {
    handleError(res, error, 'Delete workforce group');
  }
};

// ============================================================
// MEMBERSHIP
// ============================================================

const listMembers = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, groupId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view workforce groups' });
    }

    const members = await workforceGroupService.listMembers(userId, organizationId, groupId);
    res.status(200).json({ members });
  } catch (error) {
    handleError(res, error, 'List workforce group members');
  }
};

const assignMember = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = workforceGroupValidator.validateAssignMember(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId, groupId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.manageMembers'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to manage workforce group members' });
    }

    const membership = await workforceGroupService.assignMember(
      userId, organizationId, groupId, req.body
    );
    res.status(201).json({ membership });
  } catch (error) {
    handleError(res, error, 'Assign workforce group member');
  }
};

const endMembership = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, groupId, employeeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.workforceGroup.manageMembers'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to manage workforce group members' });
    }

    const membership = await workforceGroupService.endMembership(
      userId, organizationId, groupId, employeeId
    );
    res.status(200).json({ membership });
  } catch (error) {
    handleError(res, error, 'End workforce group membership');
  }
};

export default {
  createGroup,
  listGroups,
  getGroup,
  updateGroup,
  deleteGroup,
  listMembers,
  assignMember,
  endMembership,
};