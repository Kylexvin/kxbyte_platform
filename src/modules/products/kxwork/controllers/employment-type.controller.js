// src/modules/products/kxwork/controllers/employment-type.controller.js

import employmentTypeService from '../services/employment-type.service.js';
import employmentTypeValidator from '../validators/employment-type.validator.js';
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

// ============================================================
// CREATE
// ============================================================

const createEmploymentType = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const validation = employmentTypeValidator.validateCreateEmploymentType(req.body);
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.employmentType.create'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to create employment types' });
    }

    const employmentType = await employmentTypeService.createEmploymentType(
      userId, organizationId, req.body
    );
    res.status(201).json({ employmentType });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employment type name is required') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'isActive must be a boolean') {
      return res.status(400).json({ error: error.message });
    }
    if (/^Employment type ".+" already exists$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Create employment type error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// LIST
// ============================================================

const listEmploymentTypes = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.employmentType.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view employment types' });
    }

    const limit = parseIntParam(req.query.limit, 'limit');
    if (!limit.ok) return res.status(400).json({ error: limit.error });

    const offset = parseIntParam(req.query.offset, 'offset');
    if (!offset.ok) return res.status(400).json({ error: offset.error });

    const isActive = parseBoolParam(req.query.isActive, 'isActive');
    if (!isActive.ok) return res.status(400).json({ error: isActive.error });

    const employmentTypes = await employmentTypeService.listEmploymentTypes(
      userId, organizationId, {
        limit: limit.value ?? 50,
        offset: offset.value ?? 0,
        search: req.query.search,
        isActive: isActive.value,
      }
    );
    res.status(200).json(employmentTypes);
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    console.error('List employment types error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// GET ONE
// ============================================================

const getEmploymentType = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { organizationId, employmentTypeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.employmentType.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view employment types' });
    }

    const employmentType = await employmentTypeService.getEmploymentType(
      userId, organizationId, employmentTypeId
    );
    res.status(200).json({ employmentType });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employment type not found') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Get employment type error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================================================
// UPDATE (includes isActive toggle — no delete)
// ============================================================

const updateEmploymentType = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const validation = employmentTypeValidator.validateUpdateEmploymentType(req.body);
    if (!validation.valid) {
      return res.status(400).json({ errors: validation.errors });
    }

    const { organizationId, employmentTypeId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId,
      organizationId,
      'kxwork.employmentType.update'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update employment types' });
    }

    const employmentType = await employmentTypeService.updateEmploymentType(
      userId, organizationId, employmentTypeId, req.body
    );
    res.status(200).json({ employmentType });
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employment type not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'Employment type name cannot be empty') {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'isActive must be a boolean') {
      return res.status(400).json({ error: error.message });
    }
    if (/^Employment type ".+" already exists$/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Update employment type error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export default {
  createEmploymentType,
  listEmploymentTypes,
  getEmploymentType,
  updateEmploymentType,
};