// src/modules/products/kxwork/routes/kxwork.routes.js

import express from 'express';
import authMiddleware from '../../../platform/identity/middleware/auth.middleware.js';
import subscriptionMiddleware from '../../../platform/subscriptions/middleware/subscription.middleware.js';
import departmentController from '../controllers/department.controller.js';
import employmentTypeController from '../controllers/employment-type.controller.js';
import positionController from '../controllers/position.controller.js';
import employeeController from '../controllers/employee.controller.js';
import workforceGroupController from '../controllers/workforce-group.controller.js';
import scheduleController from '../controllers/schedule.controller.js';
import dashboardController from '../controllers/dashboard.controller.js';



const router = express.Router({ mergeParams: true });

router.use(authMiddleware.authenticate);

// Subscription guard for KxWork
const guard = subscriptionMiddleware.requireActiveSubscription('kxwork');

// ============================================================
// PING (dummy — remove once real routes land)
// ============================================================

router.get('/ping', guard, (req, res) => {
  res.json({
    product: 'kxwork',
    organizationId: req.params.organizationId,
    ok: true,
    at: new Date().toISOString(),
  });
});

// ============================================================
// ONBOARDING
// ============================================================

router.get('/dashboard-context', guard, dashboardController.getDashboardContext);

// ============================================================
// EMPLOYEES
// ============================================================

router.post('/employees', guard, employeeController.createEmployee);
router.post('/employees/:employeeId/invite', guard, employeeController.inviteEmployee);
router.get('/employees', guard, employeeController.listEmployees);

router.get('/employees/me', guard, employeeController.getMyEmployee);
router.get('/employees/:employeeId', guard, employeeController.getEmployee);

router.patch('/employees/:employeeId', guard, employeeController.updateEmployee);
router.get('/employees/:employeeId/history', guard, employeeController.getHistory);
router.post('/employees/:employeeId/activate', guard, employeeController.activateEmployee);
router.patch('/employees/:employeeId/state', guard, employeeController.transitionState);
router.put('/employees/:employeeId/linkUser', guard, employeeController.linkUser);
router.put('/employees/:employeeId/branches', guard, employeeController.replaceBranches);

// ============================================================
// DEPARTMENTS
// ============================================================

router.post('/departments', guard, departmentController.createDepartment);
router.get('/departments', guard, departmentController.listDepartments);
router.get('/departments/:departmentId', guard, departmentController.getDepartment);
router.patch('/departments/:departmentId', guard, departmentController.updateDepartment);
router.delete('/departments/:departmentId', guard, departmentController.deleteDepartment);

// ============================================================
// WORKFORCE GROUPS
// ============================================================

router.post('/workforce-groups', guard, workforceGroupController.createGroup);
router.get('/workforce-groups', guard, workforceGroupController.listGroups);
router.get('/workforce-groups/:groupId', guard, workforceGroupController.getGroup);
router.patch('/workforce-groups/:groupId', guard, workforceGroupController.updateGroup);
router.delete('/workforce-groups/:groupId', guard, workforceGroupController.deleteGroup);
router.get('/workforce-groups/:groupId/members', guard, workforceGroupController.listMembers);
router.post('/workforce-groups/:groupId/members', guard, workforceGroupController.assignMember);
router.delete('/workforce-groups/:groupId/members/:employeeId', guard, workforceGroupController.endMembership);

// ============================================================
// TEAMS
// ============================================================

// ============================================================
// POSITIONS
// ============================================================

router.post('/positions', guard, positionController.createPosition);
router.get('/positions', guard, positionController.listPositions);
router.get('/positions/:positionId', guard, positionController.getPosition);
router.patch('/positions/:positionId', guard, positionController.updatePosition);
router.delete('/positions/:positionId', guard, positionController.deletePosition);


// ============================================================
// EMPLOYMENT TYPES
// ============================================================

router.post('/employment-types', guard, employmentTypeController.createEmploymentType);
router.get('/employment-types', guard, employmentTypeController.listEmploymentTypes);
router.get('/employment-types/:employmentTypeId', guard, employmentTypeController.getEmploymentType);
router.patch('/employment-types/:employmentTypeId', guard, employmentTypeController.updateEmploymentType);


// ============================================================
// ASSIGNMENTS
// ============================================================

// ============================================================
// ATTENDANCE
// ============================================================

// ============================================================
// SCHEDULES
// ============================================================

router.post('/schedules', guard, scheduleController.createSchedule);
router.get('/schedules', guard, scheduleController.listSchedules);
router.get('/schedules/resolve', guard, scheduleController.resolveSchedule);
router.get('/schedules/:scheduleId', guard, scheduleController.getSchedule);
router.put('/schedules/:scheduleId', guard, scheduleController.replaceSchedule);
router.delete('/schedules/:scheduleId', guard, scheduleController.deleteSchedule);

// ============================================================
// SHIFTS
// ============================================================

// ============================================================
// SHIFT TEMPLATES
// ============================================================

// ============================================================
// LEAVE
// ============================================================

// ============================================================
// TIMESHEETS
// ============================================================

// ============================================================
// PROJECTS
// ============================================================

// ============================================================
// TASKS
// ============================================================

// ============================================================
// REPORTS
// ============================================================

// ============================================================
// SETTINGS
// ============================================================

// ============================================================
// DASHBOARD
// ============================================================

export default router;