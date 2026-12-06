// src/modules/products/kxwork/validators/workforce-group.validator.js

const validateCreateGroup = (data) => {
  const errors = [];

  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('Workforce group name is required');
  }
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') errors.push('Description must be a string');
  }
  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }

  return { valid: errors.length === 0, errors };
};

const validateUpdateGroup = (data) => {
  const errors = [];

  if (data.name !== undefined) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Workforce group name cannot be empty');
    }
  }
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') errors.push('Description must be a string');
  }
  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }

  return { valid: errors.length === 0, errors };
};

const validateAssignMember = (data) => {
  const errors = [];

  if (!data.employeeId || typeof data.employeeId !== 'string') {
    errors.push('employeeId is required');
  }
  if (data.effectiveFrom !== undefined && data.effectiveFrom !== null) {
    if (typeof data.effectiveFrom !== 'string') {
      errors.push('effectiveFrom must be an ISO date string');
    } else if (Number.isNaN(new Date(data.effectiveFrom).getTime())) {
      errors.push('effectiveFrom must be a valid date');
    }
  }

  return { valid: errors.length === 0, errors };
};

export default {
  validateCreateGroup,
  validateUpdateGroup,
  validateAssignMember,
};