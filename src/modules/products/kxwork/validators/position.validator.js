// src/modules/products/kxwork/validators/position.validator.js

const validateCreatePosition = (data) => {
  const errors = [];

  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('Position name is required');
  }

  if (data.code !== undefined && data.code !== null) {
    if (typeof data.code !== 'string') {
      errors.push('Position code must be a string');
    }
  }

  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') {
      errors.push('Description must be a string');
    }
  }

  if (data.departmentId !== undefined && data.departmentId !== null) {
    if (typeof data.departmentId !== 'string') {
      errors.push('Department ID must be a string');
    }
  }

  if (data.grade !== undefined && data.grade !== null) {
    if (typeof data.grade !== 'string') {
      errors.push('Grade must be a string');
    }
  }

  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

const validateUpdatePosition = (data) => {
  const errors = [];

  if (data.name !== undefined) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Position name cannot be empty');
    }
  }

  if (data.code !== undefined && data.code !== null) {
    if (typeof data.code !== 'string') {
      errors.push('Position code must be a string');
    }
  }

  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') {
      errors.push('Description must be a string');
    }
  }

  if (data.departmentId !== undefined && data.departmentId !== null) {
    if (typeof data.departmentId !== 'string') {
      errors.push('Department ID must be a string');
    }
  }

  if (data.grade !== undefined && data.grade !== null) {
    if (typeof data.grade !== 'string') {
      errors.push('Grade must be a string');
    }
  }

  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

export default {
  validateCreatePosition,
  validateUpdatePosition,
};