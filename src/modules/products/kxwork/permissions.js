// src/modules/products/kxwork/permissions.js

const permissions = [
  // ============================================================
  // DEPARTMENTS
  // ============================================================
  {
    key: 'kxwork.department.create',
    name: 'Create Departments',
    description: 'Create organizational departments',
  },
  {
    key: 'kxwork.department.view',
    name: 'View Departments',
    description: 'View departments',
  },
  {
    key: 'kxwork.department.update',
    name: 'Update Departments',
    description: 'Modify departments',
  },
  {
    key: 'kxwork.department.delete',
    name: 'Delete Departments',
    description: 'Soft-delete departments',
  },

  // ============================================================
  // EMPLOYMENT TYPES
  // ============================================================
  {
    key: 'kxwork.employmentType.create',
    name: 'Create Employment Types',
    description: 'Create employment types',
  },
  {
    key: 'kxwork.employmentType.view',
    name: 'View Employment Types',
    description: 'View employment types',
  },
  {
    key: 'kxwork.employmentType.update',
    name: 'Update Employment Types',
    description: 'Modify or deactivate employment types',
  },
  // ============================================================
  // POSITIONS
  // ============================================================
  {
    key: 'kxwork.position.create',
    name: 'Create Positions',
    description: 'Create organizational positions',
  },
  {
    key: 'kxwork.position.view',
    name: 'View Positions',
    description: 'View positions',
  },
  {
    key: 'kxwork.position.update',
    name: 'Update Positions',
    description: 'Modify positions',
  },
  {
    key: 'kxwork.position.delete',
    name: 'Delete Positions',
    description: 'Soft-delete positions',
  },
  // ============================================================
  // EMPLOYEES
  // ============================================================
  {
    key: 'kxwork.employee.create',
    name: 'Create Employees',
    description: 'Create employee records',
  },
  {
    key: 'kxwork.employee.view',
    name: 'View Employees',
    description: 'View employee records',
  },
  {
    key: 'kxwork.employee.update',
    name: 'Update Employees',
    description: 'Modify employee records and state',
  },
  {
    key: 'kxwork.employee.activate',
    name: 'Activate Employees',
    description: 'Activate a DRAFT employee',
  },
  {
    key: 'kxwork.employee.linkUser',
    name: 'Link Suite Identity',
    description: 'Link employee to Suite identity',
  },
  {
    key: 'kxwork.employee.branches',
    name: 'Manage Employee Branches',
    description: 'Assign employee branch access',
  },
];

export default permissions;