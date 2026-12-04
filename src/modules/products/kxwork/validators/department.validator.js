// src/modules/products/kxwork/validators/department.validator.js

const validateCreateDepartment = (data) => {
  const errors = [];

  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('Department name is required');
  }

  if (data.code !== undefined && data.code !== null) {
    if (typeof data.code !== 'string') {
      errors.push('Department code must be a string');
    }
  }

  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') {
      errors.push('Description must be a string');
    }
  }

  if (data.branchId !== undefined && data.branchId !== null) {
    if (typeof data.branchId !== 'string') {
      errors.push('Branch ID must be a string');
    }
  }

  if (data.parentId !== undefined && data.parentId !== null) {
    if (typeof data.parentId !== 'string') {
      errors.push('Parent department ID must be a string');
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

const validateUpdateDepartment = (data) => {
  const errors = [];

  if (data.name !== undefined) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Department name cannot be empty');
    }
  }

  if (data.code !== undefined && data.code !== null) {
    if (typeof data.code !== 'string') {
      errors.push('Department code must be a string');
    }
  }

  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') {
      errors.push('Description must be a string');
    }
  }

  if (data.branchId !== undefined && data.branchId !== null) {
    if (typeof data.branchId !== 'string') {
      errors.push('Branch ID must be a string');
    }
  }

  if (data.parentId !== undefined && data.parentId !== null) {
    if (typeof data.parentId !== 'string') {
      errors.push('Parent department ID must be a string');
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
  validateCreateDepartment,
  validateUpdateDepartment,
};