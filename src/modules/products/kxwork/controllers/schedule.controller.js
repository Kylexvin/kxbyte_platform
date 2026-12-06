// src/modules/products/kxwork/controllers/schedule.controller.js

import scheduleService from '../services/schedule.service.js';
import scheduleValidator from '../validators/schedule.validator.js';
import authorizationService from '../../../platform/authorization/services/authorization.service.js';
import employeeService from '../services/employee.service.js';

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

const parseNullableId = (v) => {
  if (v === undefined) return undefined;
  if (v === 'null' || v === '') return null;
  return v;
};

const handleError = (res, error, ctx) => {
  if (error.message === 'You do not have access to this organization') {
    return res.status(403).json({ error: error.message });
  }
  if (error.message === 'Schedule not found') {
    return res.status(404).json({ error: error.message });
  }
  if (
    error.message === 'Schedule name is required' ||
    error.message === 'Schedule name cannot be empty' ||
    error.message === 'scopeType is required' ||
    error.message === 'Invalid scopeType' ||
    error.message === 'ORG-scoped schedules must not specify any target' ||
    /scope field\(s\)/.test(error.message) ||
    /is required for .* scope/.test(error.message) ||
    error.message === 'effectiveFrom must be a valid date' ||
    error.message === 'effectiveTo must be a valid date' ||
    error.message === 'effectiveTo cannot be earlier than effectiveFrom' ||
    error.message === 'Branch not found or inactive' ||
    error.message === 'Department not found or inactive' ||
    error.message === 'Workforce group not found or inactive' ||
    error.message === 'Employee not found' ||
    error.message === 'Employee is no longer employed' ||
    error.message === 'At least one working day is required' ||
    error.message === 'Schedule must have at least one working day' ||
    error.message === 'days must be an array' ||
    /^Invalid dayOfWeek/.test(error.message) ||
    /^Duplicate dayOfWeek/.test(error.message) ||
    /^Invalid time "/.test(error.message) ||
    /^Invalid hour in "/.test(error.message) ||
    /^Invalid minute in "/.test(error.message) ||
    /is outside the schedule window/.test(error.message) ||
    /has invalid duration/.test(error.message) ||
    /Breaks overlap on day/.test(error.message) ||
    /has zero or negative expected minutes/.test(error.message) ||
    error.message === 'Cannot change schedule scope. Create a new schedule instead.'
  ) {
    return res.status(400).json({ error: error.message });
  }
  if (/^Schedule conflicts with existing ".+" for this scope and effective dates$/.test(error.message)) {
    return res.status(409).json({ error: error.message });
  }
  console.error(`${ctx} error:`, error);
  res.status(500).json({ error: 'Internal server error' });
};

// ============================================================
// CREATE
// ============================================================

const createSchedule = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = scheduleValidator.validateCreateSchedule(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.schedule.create'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to create schedules' });
    }

    const schedule = await scheduleService.createSchedule(userId, organizationId, req.body);
    res.status(201).json({ schedule });
  } catch (error) {
    handleError(res, error, 'Create schedule');
  }
};

// ============================================================
// LIST / GET
// ============================================================

const listSchedules = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.schedule.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view schedules' });
    }

    const limit = parseIntParam(req.query.limit, 'limit');
    if (!limit.ok) return res.status(400).json({ error: limit.error });
    const offset = parseIntParam(req.query.offset, 'offset');
    if (!offset.ok) return res.status(400).json({ error: offset.error });
    const isActive = parseBoolParam(req.query.isActive, 'isActive');
    if (!isActive.ok) return res.status(400).json({ error: isActive.error });
    const includeDeleted = parseBoolParam(req.query.includeDeleted, 'includeDeleted');
    if (!includeDeleted.ok) return res.status(400).json({ error: includeDeleted.error });

    const result = await scheduleService.listSchedules(userId, organizationId, {
      limit: limit.value ?? 50,
      offset: offset.value ?? 0,
      search: req.query.search,
      scopeType: req.query.scopeType,
      branchId: parseNullableId(req.query.branchId),
      departmentId: parseNullableId(req.query.departmentId),
      workforceGroupId: parseNullableId(req.query.workforceGroupId),
      employeeId: parseNullableId(req.query.employeeId),
      isActive: isActive.value,
      includeDeleted: includeDeleted.value ?? false,
    });
    res.status(200).json(result);
  } catch (error) {
    handleError(res, error, 'List schedules');
  }
};

const getSchedule = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, scheduleId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.schedule.view'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view schedules' });
    }

    const schedule = await scheduleService.getSchedule(userId, organizationId, scheduleId);
    res.status(200).json({ schedule });
  } catch (error) {
    handleError(res, error, 'Get schedule');
  }
};

// ============================================================
// UPDATE (PUT — full replace, scope immutable)
// ============================================================

const replaceSchedule = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const validation = scheduleValidator.validateUpdateSchedule(req.body);
    if (!validation.valid) return res.status(400).json({ errors: validation.errors });

    const { organizationId, scheduleId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.schedule.update'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update schedules' });
    }

    const schedule = await scheduleService.replaceSchedule(
      userId, organizationId, scheduleId, req.body
    );
    res.status(200).json({ schedule });
  } catch (error) {
    handleError(res, error, 'Replace schedule');
  }
};

// ============================================================
// DELETE (soft)
// ============================================================

const deleteSchedule = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId, scheduleId } = req.params;

    const hasPermission = await authorizationService.checkPermission(
      userId, organizationId, 'kxwork.schedule.delete'
    );
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to delete schedules' });
    }

    const schedule = await scheduleService.deleteSchedule(userId, organizationId, scheduleId);
    res.status(200).json({ schedule });
  } catch (error) {
    handleError(res, error, 'Delete schedule');
  }
};

// ============================================================
// RESOLVE SCHEDULE
// ============================================================

const resolveSchedule = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId } = req.params;
    const { employeeId, date, branchId } = req.query;

    if (!employeeId || typeof employeeId !== 'string') {
      return res.status(400).json({ error: 'employeeId query param is required' });
    }
    if (!date || typeof date !== 'string') {
      return res.status(400).json({ error: 'date query param is required' });
    }

    // Determine caller capability
    const employee = await employeeService.getEmployee(userId, organizationId, employeeId)
      .catch(() => null);

    const isSelf = employee?.userId === userId;

    if (!isSelf) {
      const hasPermission = await authorizationService.checkPermission(
        userId, organizationId, 'kxwork.schedule.view'
      );
      if (!hasPermission) {
        return res.status(403).json({ error: 'You do not have permission to view other employees\' schedules' });
      }
    }

    const result = await scheduleService.resolveSchedule({
      requestingUserId: userId,
      organizationId,
      employeeId,
      date,
      branchId: branchId ?? null,
    });

    res.status(200).json(result);
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: error.message });
    }
    if (
      error.message === 'date must be a valid date' ||
      error.message === 'branchId is not one of the employee\'s assigned branches'
    ) {
      return res.status(400).json({ error: error.message });
    }
    if (error.message === 'Multiple branch schedules apply. Provide branchId to disambiguate.') {
      return res.status(409).json({ error: error.message });
    }
    console.error('Resolve schedule error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export default {
  createSchedule,
  listSchedules,
  getSchedule,
  replaceSchedule,
  deleteSchedule,
  resolveSchedule,
};