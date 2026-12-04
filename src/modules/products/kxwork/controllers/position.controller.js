// src/modules/products/kxwork/controllers/position.controller.js

import positionService from '../services/position.service.js';
import positionValidator from '../validators/position.validator.js';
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

const createPosition = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const validation = positionValidator.validateCreatePosition(req.body);
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.position.create'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to create positions' });
    }

    const position = await positionService.createPosition(userId, organizationId, req.body);
    res.status(201).json({ position });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Position name is required') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'isActive must be a boolean') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Department not found') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Department is inactive') {
      return res.status(400).json({ error: error.message });
    }
    if (/^Position code ".+" already exists$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Create position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// LIST
// ============================================================

const listPositions = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.position.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view positions' });
    }

    const limit = parseIntParam(req.query.limit, 'limit');
    if (!limit.ok) return res.status(400).json({ error: limit.error });

    const offset = parseIntParam(req.query.offset, 'offset');
    if (!offset.ok) return res.status(400).json({ error: offset.error });

    const isActive = parseBoolParam(req.query.isActive, 'isActive');
    if (!isActive.ok) return res.status(400).json({ error: isActive.error });

    const includeDeleted = parseBoolParam(req.query.includeDeleted, 'includeDeleted');
    if (!includeDeleted.ok) return res.status(400).json({ error: includeDeleted.error });

    const positions = await positionService.listPositions(userId, organizationId, {
      limit: limit.value ?? 50,
      offset: offset.value ?? 0,
      search: req.query.search,
      departmentId: parseNullableId(req.query.departmentId),
      isActive: isActive.value,
      includeDeleted: includeDeleted.value ?? false,
    });
    res.status(200).json(positions);
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    console.error('List positions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// GET ONE
// ============================================================

const getPosition = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId, positionId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.position.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view positions' });
    }

    const position = await positionService.getPosition(userId, organizationId, positionId);
    res.status(200).json({ position });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Position not found') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Get position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// UPDATE
// ============================================================

const updatePosition = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const validation = positionValidator.validateUpdatePosition(req.body);
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const { organizationId, positionId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.position.update'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update positions' });
    }

    const position = await positionService.updatePosition(
      userId, organizationId, positionId, req.body
    );
    res.status(200).json({ position });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Position not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'Position name cannot be empty') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'isActive must be a boolean') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Department not found') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Department is inactive') {
      return res.status(400).json({ error: error.message });
    }
    if (/^Position code ".+" already exists$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Update position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// DELETE
// ============================================================

const deletePosition = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId, positionId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.position.delete'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to delete positions' });
    }

    const position = await positionService.deletePosition(userId, organizationId, positionId);
    res.status(200).json({ position });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Position not found') {
      return res.status(404).json({ error: error.message });
    }
    if (/^Cannot delete position: .+$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Delete position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export default {
  createPosition,
  listPositions,
  getPosition,
  updatePosition,
  deletePosition,
};