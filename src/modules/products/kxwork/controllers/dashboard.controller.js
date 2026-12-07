// src/modules/products/kxwork/controllers/dashboard.controller.js

import employeeDb from '../db/employee.db.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import authorizationService from '../../../platform/authorization/services/authorization.service.js';
import { resolveDashboardContext } from '../services/dashboard.resolver.js';

async function getDashboardContext(req, res) {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { organizationId } = req.params;

    const membership = await orgDb.findMembership(userId, organizationId);
    if (!membership) {
      return res.status(403).json({ error: 'You do not have access to this organization' });
    }

    const permissions = await authorizationService.getAllUserPermissions(userId, organizationId);

    const employee = await employeeDb.findByUserId(organizationId, userId);
    const directReportsCount = employee
      ? await employeeDb.countDirectReports(employee.id, organizationId)
      : 0;

    const context = resolveDashboardContext({ permissions, employee, directReportsCount });
    res.status(200).json(context);
  } catch (error) {
    if (error.message === 'You do not have access to this organization') {
      return res.status(403).json({ error: error.message });
    }
    console.error('Dashboard context error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export default { getDashboardContext };