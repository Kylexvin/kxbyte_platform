// src/modules/products/kxwork/services/employee-linking.service.js

import employeeDb from '../db/employee.db.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import audit from '../../../platform/audit/index.js';

const normalizeEmail = (e) => e?.trim().toLowerCase() || null;

const tryLink = async (organizationId, userId, email) => {
  const normalized = normalizeEmail(email);
  if (!normalized) return { status: 'skipped' };

  const existing = await employeeDb.findByUserId(organizationId, userId);
  if (existing) return { status: 'already_linked', employeeId: existing.id };

  const matches = await employeeDb.findUnlinkedByEmail(organizationId, normalized);
  if (matches.length === 0) return { status: 'no_match' };
  if (matches.length > 1) return { status: 'ambiguous' };

  const employeeId = matches[0].id;
  const linked = await employeeDb.linkUser(employeeId, organizationId, userId);
  if (!linked) return { status: 'conflict' };

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_EMPLOYEE_LINKED',
    resource: 'kxwork_employee',
    resourceId: employeeId,
    metadata: { email: normalized },
  });

  return { status: 'linked', employeeId };
};

const tryLinkForEmployee = async (organizationId, employee) => {
  if (!employee) return { status: 'skipped' };
  if (employee.userId) return { status: 'already_linked', employeeId: employee.id };

  const normalized = normalizeEmail(employee.email);
  if (!normalized) return { status: 'skipped' };

  const membership = await orgDb.findMembershipByEmail(organizationId, normalized);
  if (!membership) return { status: 'not_a_member' };

  return tryLink(organizationId, membership.userId, normalized);
};

export default { tryLink, tryLinkForEmployee };