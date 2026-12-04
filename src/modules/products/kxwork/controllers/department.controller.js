// src/modules/products/kxwork/controllers/department.controller.js

import departmentService from '../services/department.service.js';
import departmentValidator from '../validators/department.validator.js';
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
// CREATE
// ============================================================

const createDepartment = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const validation = departmentValidator.validateCreateDepartment(req.body);
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.department.create'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to create departments' });
    }

    const department = await departmentService.createDepartment(userId, organizationId, req.body);
    res.status(201).json({ department });
  } catch (error) {
    if (error.message === 'Organization not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Department name is required') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Branch not found in this organization') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Parent department not found in this organization') {
      return res.status(400).json({ error: error.message });
    }
    if (/^Department code ".+" already exists$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Create department error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// LIST
// ============================================================

const listDepartments = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.department.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view departments' });
    }

    const limit = parseIntParam(req.query.limit, 'limit');
    if (!limit.ok) return res.status(400).json({ error: limit.error });

    const offset = parseIntParam(req.query.offset, 'offset');
    if (!offset.ok) return res.status(400).json({ error: offset.error });

    const isActive = parseBoolParam(req.query.isActive, 'isActive');
    if (!isActive.ok) return res.status(400).json({ error: isActive.error });

    const includeDeleted = parseBoolParam(req.query.includeDeleted, 'includeDeleted');
    if (!includeDeleted.ok) return res.status(400).json({ error: includeDeleted.error });

    const departments = await departmentService.listDepartments(userId, organizationId, {
      limit: limit.value ?? 50,
      offset: offset.value ?? 0,
      search: req.query.search,
      branchId: parseNullableId(req.query.branchId),
      parentId: parseNullableId(req.query.parentId),
      isActive: isActive.value,
      includeDeleted: includeDeleted.value ?? false,
    });
    res.status(200).json(departments);
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    console.error('List departments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// GET ONE
// ============================================================

const getDepartment = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId, departmentId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.department.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view departments' });
    }

    const department = await departmentService.getDepartment(userId, organizationId, departmentId);
    res.status(200).json({ department });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Department not found') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Get department error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// UPDATE
// ============================================================

const updateDepartment = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const validation = departmentValidator.validateUpdateDepartment(req.body);
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const { organizationId, departmentId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.department.update'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update departments' });
    }

    const department = await departmentService.updateDepartment(
      userId, organizationId, departmentId, req.body
    );
    res.status(200).json({ department });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Department not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'Department name cannot be empty') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Branch not found in this organization') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Parent department not found in this organization') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'A department cannot be its own parent') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Cannot set a descendant as parent (would create a cycle)') {
      return res.status(409).json({ error: error.message });
    }
    if (error.message === 'Invalid department hierarchy: cycle detected') {
      return res.status(409).json({ error: error.message });
    }
    if (error.message === 'Invalid department hierarchy: broken parent reference') {
      return res.status(409).json({ error: error.message });
    }
    if (/^Department code ".+" already exists$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Update department error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// DELETE
// ============================================================

const deleteDepartment = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId, departmentId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.department.delete'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to delete departments' });
    }

    const department = await departmentService.deleteDepartment(userId, organizationId, departmentId);
    res.status(200).json({ department });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Department not found') {
      return res.status(404).json({ error: error.message });
    }
    if (/^Cannot delete department: .+$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Delete department error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export default {
  createDepartment,
  listDepartments,
  getDepartment,
  updateDepartment,
  deleteDepartment,
};