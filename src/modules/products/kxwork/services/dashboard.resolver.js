// Pure resolver: no DB, no framework. Unit-test this.

const PRIORITY = ['admin', 'org', 'manager', 'employee'];
const PRODUCT_PREFIX = 'kxwork.';

const MSG = {
  PENDING: 'Your profile is waiting for activation.',
  SUSPENDED: 'Your access has been suspended.',
  ENDED: 'Your access has ended.',
  NONE: "You haven't been set up in KxWork yet.",
};

const ENDED_STATES = new Set(['RESIGNED', 'TERMINATED', 'ARCHIVED']);

export function resolveDashboardContext({ permissions, employee, directReportsCount }) {
  const permsArray = Array.isArray(permissions) ? permissions : [...permissions];
  const isSuperAdmin = permsArray.includes('*');
  const hasOrgPerms =
    isSuperAdmin || permsArray.some((p) => p.startsWith(PRODUCT_PREFIX));

  const employmentState = employee?.employmentState ?? null;
  const isActive = employmentState === 'ACTIVE';
  const reports = directReportsCount ?? 0;

  const matches = {
    admin: isSuperAdmin,
    org: hasOrgPerms,
    manager: hasOrgPerms && isActive && reports > 0,
    employee: isActive,
  };

  const available = PRIORITY.filter((view) => matches[view]);

  let landing = available[0];
  let message = null;

  if (!landing) {
    if (employmentState === 'DRAFT') {
      landing = 'pending';
      message = MSG.PENDING;
    } else {
      landing = 'no-access';
      if (employmentState === 'SUSPENDED') message = MSG.SUSPENDED;
      else if (ENDED_STATES.has(employmentState)) message = MSG.ENDED;
      else message = MSG.NONE;
    }
  }

  const banner =
    hasOrgPerms && employmentState === 'DRAFT'
      ? 'Your own profile is not activated yet.'
      : null;

  return {
    landing,
    available,
    banner,
    message,
    signals: {
      isSuperAdmin,
      hasOrgPerms,
      hasEmployeeProfile: employee != null,
      employmentState,
      directReportsCount: reports,
    },
  };
}