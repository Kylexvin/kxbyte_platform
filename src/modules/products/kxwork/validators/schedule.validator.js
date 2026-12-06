// src/modules/products/kxwork/validators/schedule.validator.js

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const validateTime = (value, path, errors) => {
  if (typeof value !== 'string' || !TIME_RE.test(value)) {
    errors.push(`${path} must be a valid HH:mm time`);
  }
};

const validateBreaks = (breaks, path, errors) => {
  if (breaks === undefined || breaks === null) return;
  if (!Array.isArray(breaks)) {
    errors.push(`${path} must be an array`);
    return;
  }
  breaks.forEach((b, i) => {
    if (!b || typeof b !== 'object') {
      errors.push(`${path}[${i}] must be an object`);
      return;
    }
    if (b.name !== undefined && typeof b.name !== 'string') {
      errors.push(`${path}[${i}].name must be a string`);
    }
    validateTime(b.startTime, `${path}[${i}].startTime`, errors);
    validateTime(b.endTime, `${path}[${i}].endTime`, errors);
    if (b.sortOrder !== undefined && !Number.isInteger(b.sortOrder)) {
      errors.push(`${path}[${i}].sortOrder must be an integer`);
    }
  });
};

const validateDays = (days, path, errors) => {
  if (!Array.isArray(days)) {
    errors.push(`${path} must be an array`);
    return;
  }
  days.forEach((d, i) => {
    if (!d || typeof d !== 'object') {
      errors.push(`${path}[${i}] must be an object`);
      return;
    }
    if (!Number.isInteger(d.dayOfWeek) || d.dayOfWeek < 1 || d.dayOfWeek > 7) {
      errors.push(`${path}[${i}].dayOfWeek must be an integer 1-7`);
    }
    validateTime(d.startTime, `${path}[${i}].startTime`, errors);
    validateTime(d.endTime, `${path}[${i}].endTime`, errors);
    validateBreaks(d.breaks, `${path}[${i}].breaks`, errors);
  });
};

const validateCreateSchedule = (data) => {
  const errors = [];

  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('Schedule name is required');
  }
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') errors.push('Description must be a string');
  }

  const scopeTypes = ['ORG', 'BRANCH', 'DEPARTMENT', 'WORKFORCE_GROUP', 'EMPLOYEE'];
  if (!scopeTypes.includes(data.scopeType)) {
    errors.push(`scopeType must be one of: ${scopeTypes.join(', ')}`);
  }

  for (const f of ['branchId', 'departmentId', 'workforceGroupId', 'employeeId']) {
    if (data[f] !== undefined && data[f] !== null && typeof data[f] !== 'string') {
      errors.push(`${f} must be a string`);
    }
  }

  if (data.effectiveFrom === undefined || data.effectiveFrom === null) {
    errors.push('effectiveFrom is required');
  } else if (Number.isNaN(new Date(data.effectiveFrom).getTime())) {
    errors.push('effectiveFrom must be a valid date');
  }
  if (data.effectiveTo !== undefined && data.effectiveTo !== null) {
    if (Number.isNaN(new Date(data.effectiveTo).getTime())) {
      errors.push('effectiveTo must be a valid date');
    }
  }
  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }

  if (!Array.isArray(data.days) || data.days.length === 0) {
    errors.push('Schedule must have at least one working day');
  } else {
    validateDays(data.days, 'days', errors);
  }

  return { valid: errors.length === 0, errors };
};

const validateUpdateSchedule = (data) => {
  const errors = [];

  if (data.name !== undefined) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Schedule name cannot be empty');
    }
  }
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') errors.push('Description must be a string');
  }
  if (data.effectiveFrom !== undefined && Number.isNaN(new Date(data.effectiveFrom).getTime())) {
    errors.push('effectiveFrom must be a valid date');
  }
  if (data.effectiveTo !== undefined && data.effectiveTo !== null) {
    if (Number.isNaN(new Date(data.effectiveTo).getTime())) {
      errors.push('effectiveTo must be a valid date');
    }
  }
  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }
  if (data.days !== undefined) {
    if (!Array.isArray(data.days)) {
      errors.push('days must be an array');
    } else if (data.days.length === 0) {
      errors.push('Schedule must have at least one working day');
    } else {
      validateDays(data.days, 'days', errors);
    }
  }

  return { valid: errors.length === 0, errors };
};

export default {
  validateCreateSchedule,
  validateUpdateSchedule,
};