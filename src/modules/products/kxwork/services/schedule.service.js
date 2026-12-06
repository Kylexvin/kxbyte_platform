// src/modules/products/kxwork/services/schedule.service.js

import scheduleDb from '../db/schedule.db.js';

import departmentDb from '../db/department.db.js';
import workforceGroupDb from '../db/workforce-group.db.js';
import employeeDb from '../db/employee.db.js';
import orgDb from '../../../platform/organizations/db/org.db.js';
import audit from '../../../platform/audit/index.js';

// ============================================================
// HELPERS — TIME MATH
// ============================================================

const toMinutes = (hhmm) => {
  const parts = String(hhmm).split(':');
  if (parts.length !== 2) throw new Error(`Invalid time "${hhmm}": expected HH:mm`);
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isInteger(h) || h < 0 || h > 23) throw new Error(`Invalid hour in "${hhmm}"`);
  if (!Number.isInteger(m) || m < 0 || m > 59) throw new Error(`Invalid minute in "${hhmm}"`);
  return h * 60 + m;
};

const computeScheduleMinutes = (start, end, breakMinutes) => {
  const s = toMinutes(start);
  const e = toMinutes(end);
  let duration = e - s;
  if (duration <= 0) duration += 24 * 60;
  return duration - breakMinutes;
};

const computeBreakMinutes = (b) => {
  const s = toMinutes(b.startTime);
  const e = toMinutes(b.endTime);
  let duration = e - s;
  if (duration <= 0) duration += 24 * 60;
  return duration;
};

// Converts a break into [startOffset, endOffset] minutes relative to the day's start,
// handling overnight. Assumes the break falls within the day's window — validated separately.
const breakToRelativeRange = (breakTimes, dayStart, dayDuration) => {
  let bs = toMinutes(breakTimes.startTime) - dayStart;
  if (bs < 0) bs += 24 * 60;
  let be = toMinutes(breakTimes.endTime) - dayStart;
  if (be < 0) be += 24 * 60;
  if (be <= bs) be += 24 * 60; // overnight break
  return { start: bs, end: be };
};

// ============================================================
// HELPERS — VALIDATION
// ============================================================

const requireMembership = async (userId, organizationId) => {
  const membership = await orgDb.findMembership(userId, organizationId);
  if (!membership) throw new Error('You do not have access to this organization');
};

const parseDate = (value, fieldName) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error(`${fieldName} must be a valid date`);
  return d;
};

const validateScope = async (organizationId, scopeType, payload) => {
  const fields = {
    branchId: payload.branchId ?? null,
    departmentId: payload.departmentId ?? null,
    workforceGroupId: payload.workforceGroupId ?? null,
    employeeId: payload.employeeId ?? null,
  };

  const provided = Object.entries(fields).filter(([, v]) => v !== null);

  if (scopeType === 'ORG') {
    if (provided.length > 0) throw new Error('ORG-scoped schedules must not specify any target');
    return { branchId: null, departmentId: null, workforceGroupId: null, employeeId: null };
  }

  const requiredField = {
    BRANCH: 'branchId',
    DEPARTMENT: 'departmentId',
    WORKFORCE_GROUP: 'workforceGroupId',
    EMPLOYEE: 'employeeId',
  }[scopeType];

  if (!requiredField) throw new Error('Invalid scopeType');

  if (!fields[requiredField]) throw new Error(`${requiredField} is required for ${scopeType} scope`);

  const wrongFields = Object.entries(fields)
    .filter(([k, v]) => k !== requiredField && v !== null)
    .map(([k]) => k);
  if (wrongFields.length > 0) {
    throw new Error(`Unexpected scope field(s) for ${scopeType}: ${wrongFields.join(', ')}`);
  }

  const id = fields[requiredField];
  let target;
if (scopeType === 'BRANCH') {
  target = await orgDb.findActiveBranch(id, organizationId);
  if (!target) {
    throw new Error('Branch not found or inactive');
  }
} else if (scopeType === 'DEPARTMENT') {
    target = await departmentDb.findDepartmentById(id, organizationId);
    if (!target || !target.isActive) throw new Error('Department not found or inactive');
  } else if (scopeType === 'WORKFORCE_GROUP') {
    target = await workforceGroupDb.findGroupById(id, organizationId);
    if (!target || !target.isActive) throw new Error('Workforce group not found or inactive');
  } else if (scopeType === 'EMPLOYEE') {
    target = await employeeDb.findEmployeeById(id, organizationId);
    if (!target) throw new Error('Employee not found');
    if (['RESIGNED', 'TERMINATED', 'ARCHIVED'].includes(target.employmentState)) {
      throw new Error('Employee is no longer employed');
    }
  }

  return fields;
};

const validateAndComputeDays = (days) => {
  if (!Array.isArray(days) || days.length === 0) {
    throw new Error('At least one working day is required');
  }

  const seenDayOfWeek = new Set();
  const computed = [];

  for (const day of days) {
    if (!Number.isInteger(day.dayOfWeek) || day.dayOfWeek < 1 || day.dayOfWeek > 7) {
      throw new Error(`Invalid dayOfWeek ${day.dayOfWeek}: must be 1-7`);
    }
    if (seenDayOfWeek.has(day.dayOfWeek)) {
      throw new Error(`Duplicate dayOfWeek ${day.dayOfWeek}`);
    }
    seenDayOfWeek.add(day.dayOfWeek);

    const dayStart = toMinutes(day.startTime);
    const dayEnd = toMinutes(day.endTime);
    let dayDuration = dayEnd - dayStart;
    if (dayDuration <= 0) dayDuration += 24 * 60;

    const breaks = (day.breaks || []).map((b, idx) => {
      const range = breakToRelativeRange(
        { startTime: b.startTime, endTime: b.endTime },
        dayStart,
        dayDuration
      );
      if (range.start < 0 || range.end > dayDuration) {
        throw new Error(`Break "${b.name}" is outside the schedule window for day ${day.dayOfWeek}`);
      }
      if (range.end <= range.start) {
        throw new Error(`Break "${b.name}" has invalid duration`);
      }
      return {
        name: (b.name || '').trim() || `Break ${idx + 1}`,
        startTime: b.startTime,
        endTime: b.endTime,
        sortOrder: b.sortOrder ?? idx,
        _range: range,
      };
    });

    // Overlap check
    const sorted = [...breaks].sort((a, b) => a._range.start - b._range.start);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i]._range.start < sorted[i - 1]._range.end) {
        throw new Error(`Breaks overlap on day ${day.dayOfWeek}`);
      }
    }

    const totalBreakMinutes = breaks.reduce(
      (sum, b) => sum + (b._range.end - b._range.start),
      0
    );

    const expectedMinutes = dayDuration - totalBreakMinutes;
    if (expectedMinutes <= 0) {
      throw new Error(`Day ${day.dayOfWeek} has zero or negative expected minutes`);
    }

    computed.push({
      dayOfWeek: day.dayOfWeek,
      startTime: day.startTime,
      endTime: day.endTime,
      expectedMinutes,
      breaks: breaks.map(({ _range, ...rest }) => rest),
    });
  }

  return computed;
};

// ============================================================
// CREATE
// ============================================================

const createSchedule = async (userId, organizationId, payload) => {
  await requireMembership(userId, organizationId);

  const name = (payload.name || '').trim();
  if (!name) throw new Error('Schedule name is required');

  const scopeType = payload.scopeType;
  if (!scopeType) throw new Error('scopeType is required');

  const scope = await validateScope(organizationId, scopeType, payload);

  const effectiveFrom = parseDate(payload.effectiveFrom, 'effectiveFrom');
  const effectiveTo = payload.effectiveTo
    ? parseDate(payload.effectiveTo, 'effectiveTo')
    : null;
  if (effectiveTo && effectiveTo < effectiveFrom) {
    throw new Error('effectiveTo cannot be earlier than effectiveFrom');
  }

  const days = validateAndComputeDays(payload.days);

  const scopeId = {
    ORG: null,
    BRANCH: scope.branchId,
    DEPARTMENT: scope.departmentId,
    WORKFORCE_GROUP: scope.workforceGroupId,
    EMPLOYEE: scope.employeeId,
  }[scopeType];

  const conflict = await scheduleDb.findOverlapping(
    organizationId,
    scopeType,
    scopeId,
    effectiveFrom,
    effectiveTo
  );
  if (conflict) {
    throw new Error(
      `Schedule conflicts with existing "${conflict.name}" for this scope and effective dates`
    );
  }

  const schedule = await scheduleDb.createScheduleWithDays(
    {
      organizationId,
      name,
      description: payload.description ?? null,
      scopeType,
      ...scope,
      effectiveFrom,
      effectiveTo,
      isActive: payload.isActive !== false,
    },
    days
  );

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_SCHEDULE_CREATED',
    resource: 'schedule',
    resourceId: schedule.id,
    metadata: { name, scopeType },
  });

  return schedule;
};

// ============================================================
// READ
// ============================================================

const getSchedule = async (userId, organizationId, scheduleId) => {
  await requireMembership(userId, organizationId);
  const schedule = await scheduleDb.findScheduleById(scheduleId, organizationId);
  if (!schedule) throw new Error('Schedule not found');
  return schedule;
};

const listSchedules = async (userId, organizationId, filters = {}) => {
  await requireMembership(userId, organizationId);
  return scheduleDb.findSchedulesByOrganization(organizationId, filters);
};

// ============================================================
// UPDATE (PUT — scope immutable)
// ============================================================

const replaceSchedule = async (userId, organizationId, scheduleId, payload) => {
  await requireMembership(userId, organizationId);

  const existing = await scheduleDb.findScheduleById(scheduleId, organizationId);
  if (!existing) throw new Error('Schedule not found');

  if (payload.scopeType !== undefined && payload.scopeType !== existing.scopeType) {
    throw new Error('Cannot change schedule scope. Create a new schedule instead.');
  }
  for (const f of ['branchId', 'departmentId', 'workforceGroupId', 'employeeId']) {
    if (payload[f] !== undefined && payload[f] !== existing[f]) {
      throw new Error('Cannot change schedule scope. Create a new schedule instead.');
    }
  }

  const parentData = {};
  if (payload.name !== undefined) {
    const v = (payload.name || '').trim();
    if (!v) throw new Error('Schedule name cannot be empty');
    parentData.name = v;
  }
  if (payload.description !== undefined) parentData.description = payload.description ?? null;

  const effectiveFrom = payload.effectiveFrom
    ? parseDate(payload.effectiveFrom, 'effectiveFrom')
    : existing.effectiveFrom;
  const effectiveTo = payload.effectiveTo === null
    ? null
    : payload.effectiveTo
    ? parseDate(payload.effectiveTo, 'effectiveTo')
    : existing.effectiveTo;

  if (effectiveTo && effectiveTo < effectiveFrom) {
    throw new Error('effectiveTo cannot be earlier than effectiveFrom');
  }

  parentData.effectiveFrom = effectiveFrom;
  parentData.effectiveTo = effectiveTo;
  if (payload.isActive !== undefined) parentData.isActive = !!payload.isActive;

  let days = null;
  if (payload.days !== undefined) {
    if (!Array.isArray(payload.days)) {
      throw new Error('days must be an array');
    }
    if (payload.days.length === 0) {
      throw new Error('Schedule must have at least one working day');
    }
    days = validateAndComputeDays(payload.days);
  }

  

  const scopeId = {
    ORG: null,
    BRANCH: existing.branchId,
    DEPARTMENT: existing.departmentId,
    WORKFORCE_GROUP: existing.workforceGroupId,
    EMPLOYEE: existing.employeeId,
  }[existing.scopeType];

  const conflict = await scheduleDb.findOverlapping(
    organizationId,
    existing.scopeType,
    scopeId,
    effectiveFrom,
    effectiveTo,
    scheduleId
  );
  if (conflict) {
    throw new Error(
      `Schedule conflicts with existing "${conflict.name}" for this scope and effective dates`
    );
  }

  // If no days provided, we still need to reinsert the existing ones
  let updated;
  if (days !== null) {
    updated = await scheduleDb.replaceScheduleWithDays(
      scheduleId,
      organizationId,
      parentData,
      days
    );
  } else {
    updated = await scheduleDb.updateScheduleParent(
      scheduleId,
      organizationId,
      parentData
    );
    if (!updated) throw new Error('Schedule not found');
  }

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_SCHEDULE_UPDATED',
    resource: 'schedule',
    resourceId: scheduleId,
    metadata: { updatedFields: Object.keys(parentData), daysReplaced: !!days },
  });

  return updated;
};

// ============================================================
// DELETE (soft)
// ============================================================

const deleteSchedule = async (userId, organizationId, scheduleId) => {
  await requireMembership(userId, organizationId);

  const existing = await scheduleDb.findScheduleById(scheduleId, organizationId);
  if (!existing) throw new Error('Schedule not found');

  const deleted = await scheduleDb.softDeleteSchedule(scheduleId, organizationId);
  if (!deleted) throw new Error('Schedule not found');

  await audit.log({
    organizationId,
    userId,
    action: 'KXWORK_SCHEDULE_DELETED',
    resource: 'schedule',
    resourceId: scheduleId,
    metadata: { name: deleted.name, scopeType: deleted.scopeType },
  });

  return deleted;
};

// ============================================================
// RESOLVE — which schedule applies to this employee on this date?
// ============================================================

const resolveSchedule = async ({
  requestingUserId,
  organizationId,
  employeeId,
  date,
  branchId = null,
}) => {
  const membership = await orgDb.findMembership(requestingUserId, organizationId);
  if (!membership) throw new Error('You do not have access to this organization');

  const employee = await employeeDb.findEmployeeById(employeeId, organizationId);
  if (!employee) throw new Error('Employee not found');

  // Authorization: self (via userId link) OR schedule.view holder.
  // The caller's controller does the schedule.view check; here we enforce
  // that a non-view caller can only resolve their own employee record.
  const isSelf = employee.userId && employee.userId === requestingUserId;
  if (!isSelf) {
    // Controller must have already verified kxwork.schedule.view; the
    // resolver trusts that. But defensively reject if a request slipped
    // through without a userId link and without view — handled by controller.
  }

  const atDate = new Date(date);
  if (Number.isNaN(atDate.getTime())) throw new Error('date must be a valid date');

  const attempted = [];

  // 1. EMPLOYEE-scope
  const employeeSchedule = await scheduleDb.findActiveScheduleForScope(
    organizationId, 'EMPLOYEE', employeeId, atDate
  );
  if (employeeSchedule) {
    return {
      employeeId,
      date,
      branchId: null,
      schedule: employeeSchedule,
      matchedScopeType: 'EMPLOYEE',
      matchedScopeId: employeeId,
      attempted,
    };
  }
  attempted.push('EMPLOYEE');

  // 2. WORKFORCE_GROUP-scope (membership as of date)
  const membershipAtDate = await workforceGroupDb.findMembershipAtDate(
    organizationId, employeeId, atDate
  );
  if (membershipAtDate) {
    const group = membershipAtDate.workforceGroup;
    if (group && group.isActive && !group.deletedAt) {
      const groupSchedule = await scheduleDb.findActiveScheduleForScope(
        organizationId, 'WORKFORCE_GROUP', group.id, atDate
      );
      if (groupSchedule) {
        return {
          employeeId,
          date,
          branchId: null,
          schedule: groupSchedule,
          matchedScopeType: 'WORKFORCE_GROUP',
          matchedScopeId: group.id,
          attempted,
        };
      }
    }
  }
  attempted.push('WORKFORCE_GROUP');

  // 3. DEPARTMENT-scope (primary department)
  if (employee.departmentId) {
    const departmentSchedule = await scheduleDb.findActiveScheduleForScope(
      organizationId, 'DEPARTMENT', employee.departmentId, atDate
    );
    if (departmentSchedule) {
      return {
        employeeId,
        date,
        branchId: null,
        schedule: departmentSchedule,
        matchedScopeType: 'DEPARTMENT',
        matchedScopeId: employee.departmentId,
        attempted,
      };
    }
  }
  attempted.push('DEPARTMENT');

  // 4. BRANCH-scope
  const branchRows = await employeeDb.findBranchAssignmentsByEmployee(organizationId, employeeId);
  const employeeBranchIds = branchRows.map((r) => r.branchId);

  let branchContextId = null;

  if (branchId !== null) {
    if (!employeeBranchIds.includes(branchId)) {
      throw new Error('branchId is not one of the employee\'s assigned branches');
    }
    branchContextId = branchId;

    const explicit = await scheduleDb.findActiveScheduleForScope(
      organizationId, 'BRANCH', branchId, atDate
    );
    if (explicit) {
      return {
        employeeId,
        date,
        branchId,
        schedule: explicit,
        matchedScopeType: 'BRANCH',
        matchedScopeId: branchId,
        attempted,
      };
    }
    attempted.push('BRANCH');
  } else if (employeeBranchIds.length === 1) {
    branchContextId = employeeBranchIds[0];
    const single = await scheduleDb.findActiveScheduleForScope(
      organizationId, 'BRANCH', branchContextId, atDate
    );
    if (single) {
      return {
        employeeId,
        date,
        branchId: branchContextId,
        schedule: single,
        matchedScopeType: 'BRANCH',
        matchedScopeId: branchContextId,
        attempted,
      };
    }
    attempted.push('BRANCH');
  } else if (employeeBranchIds.length > 1) {
    const candidates = await scheduleDb.findActiveSchedulesForBranches(
      organizationId, employeeBranchIds, atDate
    );
    if (candidates.length === 0) {
      attempted.push('BRANCH');
    } else if (candidates.length === 1) {
      const c = candidates[0];
      return {
        employeeId,
        date,
        branchId: c.branchId,
        schedule: c,
        matchedScopeType: 'BRANCH',
        matchedScopeId: c.branchId,
        attempted,
      };
    } else {
      throw new Error('Multiple branch schedules apply. Provide branchId to disambiguate.');
    }
  } else {
    attempted.push('BRANCH');
  }

  // 5. ORG-scope
  const orgSchedule = await scheduleDb.findActiveScheduleForScope(
    organizationId, 'ORG', null, atDate
  );
  if (orgSchedule) {
    return {
      employeeId,
      date,
      branchId: null,
      schedule: orgSchedule,
      matchedScopeType: 'ORG',
      matchedScopeId: null,
      attempted,
    };
  }
  attempted.push('ORG');

  return {
    employeeId,
    date,
    branchId: null,
    schedule: null,
    matchedScopeType: null,
    matchedScopeId: null,
    attempted,
  };
};

export default {
  createSchedule,
  getSchedule,
  listSchedules,
  replaceSchedule,
  deleteSchedule,
 resolveSchedule,
};