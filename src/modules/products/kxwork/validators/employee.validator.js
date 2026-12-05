// src/modules/products/kxwork/validators/employee.validator.js

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateCreateEmployee = (data) => {
  const errors = [];

  if (!data.employeeNumber || typeof data.employeeNumber !== 'string' || !data.employeeNumber.trim()) {
    errors.push('Employee number is required');
  }

  if (!data.firstName || typeof data.firstName !== 'string' || !data.firstName.trim()) {
    errors.push('First name is required');
  }

  if (!data.lastName || typeof data.lastName !== 'string' || !data.lastName.trim()) {
    errors.push('Last name is required');
  }

  if (!data.email || typeof data.email !== 'string' || !data.email.trim()) {
    errors.push('Email is required');
  } else if (!EMAIL_RE.test(data.email.trim())) {
    errors.push('Email must be a valid email address');
  }

  if (data.phone !== undefined && data.phone !== null) {
    if (typeof data.phone !== 'string') errors.push('Phone must be a string');
  }

  if (data.departmentId !== undefined && data.departmentId !== null) {
    if (typeof data.departmentId !== 'string') errors.push('Department ID must be a string');
  }

  if (data.positionId !== undefined && data.positionId !== null) {
    if (typeof data.positionId !== 'string') errors.push('Position ID must be a string');
  }

  if (data.employmentTypeId !== undefined && data.employmentTypeId !== null) {
    if (typeof data.employmentTypeId !== 'string') errors.push('Employment type ID must be a string');
  }

  if (data.managerId !== undefined && data.managerId !== null) {
    if (typeof data.managerId !== 'string') errors.push('Manager ID must be a string');
  }

  if (data.userId !== undefined && data.userId !== null) {
    if (typeof data.userId !== 'string') errors.push('User ID must be a string');
  }

  return { valid: errors.length === 0, errors };
};

const validateUpdateProfile = (data) => {
  const errors = [];

  if (data.firstName !== undefined) {
    if (typeof data.firstName !== 'string' || !data.firstName.trim()) {
      errors.push('First name cannot be empty');
    }
  }

  if (data.lastName !== undefined) {
    if (typeof data.lastName !== 'string' || !data.lastName.trim()) {
      errors.push('Last name cannot be empty');
    }
  }

  if (data.email !== undefined) {
    if (typeof data.email !== 'string' || !data.email.trim()) {
      errors.push('Email cannot be empty');
    } else if (!EMAIL_RE.test(data.email.trim())) {
      errors.push('Email must be a valid email address');
    }
  }

  if (data.phone !== undefined && data.phone !== null) {
    if (typeof data.phone !== 'string') errors.push('Phone must be a string');
  }

  return { valid: errors.length === 0, errors };
};

const validateUpdateTracked = (data) => {
  const errors = [];

  if (data.departmentId !== undefined && data.departmentId !== null) {
    if (typeof data.departmentId !== 'string') errors.push('Department ID must be a string');
  }

  if (data.positionId !== undefined && data.positionId !== null) {
    if (typeof data.positionId !== 'string') errors.push('Position ID must be a string');
  }

  if (data.managerId !== undefined && data.managerId !== null) {
    if (typeof data.managerId !== 'string') errors.push('Manager ID must be a string');
  }

  if (data.employmentTypeId !== undefined && data.employmentTypeId !== null) {
    if (typeof data.employmentTypeId !== 'string') errors.push('Employment type ID must be a string');
  }

  if (data.isPromotion !== undefined && typeof data.isPromotion !== 'boolean') {
    errors.push('isPromotion must be a boolean');
  }

  return { valid: errors.length === 0, errors };
};

const validateActivate = (data) => {
  const errors = [];

  if (data.dateJoined !== undefined && data.dateJoined !== null) {
    if (typeof data.dateJoined !== 'string') {
      errors.push('dateJoined must be an ISO date string');
    } else if (Number.isNaN(new Date(data.dateJoined).getTime())) {
      errors.push('dateJoined must be a valid date');
    }
  }

  return { valid: errors.length === 0, errors };
};

const validateTransitionState = (data) => {
  const errors = [];

  const allowed = ['SUSPENDED', 'RESIGNED', 'TERMINATED', 'ARCHIVED', 'ACTIVE'];
  if (!data.employmentState || !allowed.includes(data.employmentState)) {
    errors.push(`employmentState must be one of: ${allowed.join(', ')}`);
  }

  if (data.reason !== undefined && data.reason !== null) {
    if (typeof data.reason !== 'string') errors.push('reason must be a string');
  }

  return { valid: errors.length === 0, errors };
};

const validateLinkUser = (data) => {
  const errors = [];

  if (data.userId === undefined || data.userId === null) {
    errors.push('userId is required');
  } else if (typeof data.userId !== 'string') {
    errors.push('userId must be a string');
  }

  return { valid: errors.length === 0, errors };
};

const validateReplaceBranches = (data) => {
  const errors = [];

  if (!Array.isArray(data.branchIds)) {
    errors.push('branchIds must be an array');
  } else {
    for (let i = 0; i < data.branchIds.length; i++) {
      if (typeof data.branchIds[i] !== 'string' || !data.branchIds[i].trim()) {
        errors.push(`branchIds[${i}] must be a non-empty string`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
};

export default {
  validateCreateEmployee,
  validateUpdateProfile,
  validateUpdateTracked,
  validateActivate,
  validateTransitionState,
  validateLinkUser,
  validateReplaceBranches,
};