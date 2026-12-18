// Donor management authorization, built on the app's existing portal permission
// architecture (individual AccessPermission overrides, tier portal access and
// the platform admin role). Used by backend functions to decide who may read or
// change donor records, and to keep the User flags the entity access rules rely
// on in sync with those permissions.

export const DONOR_MODULE = 'donors';
export const FINANCE_MODULE = 'finance';
export const HR_MODULE = 'nexushr';
export const MARKETING_MODULE = 'marketing';
export const BOARD_MODULE = 'board';
export const ACCESS_MANAGER_FEATURE = 'manage_access';
export const BOARD_ADMIN_FEATURE = 'manage_board';
export const ADMIN_ROLES = ['admin', 'super_admin', 'executive_director'];
export const WEBSITE_MANAGER_EMAILS = [
  'luis.valbuena@candorasociety.com',
  'yazmin.escobar@candorasociety.com',
  'carla.bosse@candorasociety.com',
  'graham.currie@candorasociety.com',
];

export function isDonorAdmin(user: any) {
  return !!user && ADMIN_ROLES.includes(user?.role);
}

function pageItems(res: any): any[] {
  return Array.isArray(res) ? res : (res?.items || []);
}

function sameEmail(a: any, b: any) {
  const left = String(a || '').trim().toLowerCase();
  const right = String(b || '').trim().toLowerCase();
  return !!left && left === right;
}

function isOwner(settings: any, user: any) {
  return !!settings?.owner_email && sameEmail(settings.owner_email, user?.email);
}

function applicableFeaturePermissions(user: any, permissions: any[], featureId: string) {
  if (!user) return [];
  return (permissions || []).filter((p) => {
    if (p?.target_type !== 'feature' || p?.target_id !== featureId || p?.is_active === false) return false;
    if (p.scope_type === 'individual') {
      return p.scope_value === user.id || sameEmail(p.scope_value, user.email);
    }
    if (p.scope_type === 'role') return p.scope_value === user.role;
    if (p.scope_type === 'department') return !!user.department_id && p.scope_value === user.department_id;
    return false;
  });
}

// Resolves a feature permission using the existing AccessPermission architecture.
// Deny always wins over allow at the same scope.
export function userHasFeatureFromPermissions(user: any, permissions: any[], featureId: string) {
  const applicable = applicableFeaturePermissions(user, permissions, featureId);
  if (applicable.some((p) => p.permission === 'deny')) return false;
  return applicable.some((p) => p.permission === 'allow');
}

export function userHasFileFromPermissions(user: any, permissions: any[], level: string) {
  const applicable = (permissions || []).filter((p) => {
    if (p?.target_type !== 'file_access' || p?.target_id !== level || p?.is_active === false) return false;
    if (p.scope_type === 'individual') return p.scope_value === user.id || sameEmail(p.scope_value, user.email);
    if (p.scope_type === 'role') return p.scope_value === user.role;
    if (p.scope_type === 'department') return !!user.department_id && p.scope_value === user.department_id;
    return false;
  });
  if (applicable.some((p) => p.permission === 'deny')) return false;
  return applicable.some((p) => p.permission === 'allow');
}

export async function hasFeatureAccess(svc: any, user: any, featureId: string) {
  if (!user) return false;
  if (isDonorAdmin(user)) return true;
  try {
    const settings = pageItems(await svc.entities.OrgSettings.list())[0] || {};
    if (isOwner(settings, user)) return true;
  } catch (e) {
    console.log('donorAccess: org settings read failed', e?.message || e);
  }
  try {
    const perms = pageItems(await svc.entities.AccessPermission.filter({
      target_type: 'feature',
      target_id: featureId,
      is_active: true,
    }));
    return userHasFeatureFromPermissions(user, perms, featureId);
  } catch (e) {
    console.log('donorAccess: feature permission read failed', e?.message || e);
    return false;
  }
}

export async function hasFileAccess(svc: any, user: any, level: string) {
  if (!user) return false;
  if (isDonorAdmin(user)) return true;
  try {
    const settings = pageItems(await svc.entities.OrgSettings.list())[0] || {};
    if (isOwner(settings, user)) return true;
  } catch (e) {
    console.log('donorAccess: org settings read failed', e?.message || e);
  }
  try {
    const perms = pageItems(await svc.entities.AccessPermission.filter({
      target_type: 'file_access',
      target_id: level,
      is_active: true,
    }));
    const applicable = perms.filter((p) => {
      if (p.scope_type === 'individual') return p.scope_value === user.id || sameEmail(p.scope_value, user.email);
      if (p.scope_type === 'role') return p.scope_value === user.role;
      if (p.scope_type === 'department') return !!user.department_id && p.scope_value === user.department_id;
      return false;
    });
    if (applicable.some((p) => p.permission === 'deny')) return false;
    return applicable.some((p) => p.permission === 'allow');
  } catch (e) {
    console.log('donorAccess: file permission read failed', e?.message || e);
    return false;
  }
}

export async function canManageAccess(svc: any, user: any) {
  return isDonorAdmin(user) || (await hasFeatureAccess(svc, user, ACCESS_MANAGER_FEATURE));
}

export async function canManageBoard(svc: any, user: any) {
  return isDonorAdmin(user) || (await hasFeatureAccess(svc, user, BOARD_ADMIN_FEATURE));
}

function isBoardScopedPermission(p: any) {
  return (p?.target_type === 'module' && p?.target_id === BOARD_MODULE) ||
    (p?.target_type === 'feature' && p?.target_id === BOARD_ADMIN_FEATURE);
}

function resolveModulesFromData(user: any, settings: any, permissions: any[], employees: any[]): Set<string> {
  const modules = new Set<string>();
  if (!user) return modules;
  if (isOwner(settings, user)) return new Set(['*']);
  if (isDonorAdmin(user)) return new Set(['*']);

  const allow = new Set<string>();
  const deny = new Set<string>();
  const identifiers = new Set(
    [user.email, user.id].filter(Boolean).map((value: any) => String(value).trim().toLowerCase())
  );

  for (const p of permissions || []) {
    if (p?.target_type !== 'module' || p?.is_active === false || p?.scope_type !== 'individual') continue;
    const scope = String(p.scope_value || '').trim().toLowerCase();
    if (!scope || !identifiers.has(scope) || !p.target_id) continue;
    if (p.permission === 'deny') deny.add(p.target_id);
    else if (p.permission === 'allow') allow.add(p.target_id);
  }

  const tierAccess = new Set<string>();
  const email = String(user.email || '').trim().toLowerCase();
  const employee = (employees || []).find((e: any) =>
    !e.is_deleted && email && String(e.email || '').trim().toLowerCase() === email
  ) || (employees || []).find((e: any) => e.user_id && e.user_id === user.id);
  const orgTier = employee?.org_tier;
  if (orgTier) {
    for (const m of (settings?.tier_portal_access?.[orgTier] || [])) tierAccess.add(m);
  }

  for (const m of new Set([...allow, ...tierAccess, ...deny])) {
    if (deny.has(m)) continue;
    if (allow.has(m) || tierAccess.has(m)) modules.add(m);
  }
  return modules;
}

// Works out which portal modules a user may access, following the same rules as
// the portal access control: admin sees everything; an individual override
// (allow or deny) decides first; otherwise the user's position type (org_tier)
// may grant the module through OrgSettings.tier_portal_access. Deny always wins.
export async function resolveUserModules(svc: any, user: any): Promise<Set<string>> {
  if (!user) return new Set();

  let settings: any = {};
  try {
    settings = pageItems(await svc.entities.OrgSettings.list())[0] || {};
  } catch (e) {
    console.log('donorAccess: org settings read failed', e?.message || e);
  }
  if (isOwner(settings, user) || isDonorAdmin(user)) return new Set(['*']);

  let permissions: any[] = [];
  const identifiers = [user.email, user.id].filter(Boolean);
  if (identifiers.length) {
    try {
      permissions = pageItems(await svc.entities.AccessPermission.filter({
        target_type: 'module',
        is_active: true,
        scope_type: 'individual',
        scope_value: { $in: identifiers },
      }));
    } catch (e) {
      console.log('donorAccess: permission read failed', e?.message || e);
    }
  }

  let employees: any[] = [];
  try {
    employees = pageItems(await svc.entities.Employee.filter({ email: user.email }));
  } catch (e) {
    console.log('donorAccess: employee tier read failed', e?.message || e);
  }

  return resolveModulesFromData(user, settings, permissions, employees);
}

export async function hasModuleAccess(svc: any, user: any, moduleId: string) {
  if (!user) return false;
  if (isDonorAdmin(user)) return true;
  const modules = await resolveUserModules(svc, user);
  return modules.has('*') || modules.has(moduleId);
}

export async function hasDonorAccess(svc: any, user: any) {
  return hasModuleAccess(svc, user, DONOR_MODULE);
}

// A user with any staff responsibility keeps staff access even when they also
// serve on the board. Only an account with no employee record, no module
// access and no individual permission is an exclusive board account.
export async function hasStaffResponsibilities(svc: any, user: any) {
  if (!user) return false;
  if (isDonorAdmin(user)) return true;

  try {
    const modules = await resolveUserModules(svc, user);
    // Access to the board portal alone is not a staff responsibility.
    if ([...modules].some((m) => m !== BOARD_MODULE)) return true;
  } catch (e) {
    console.log('donorAccess: module resolution failed', e?.message || e);
  }

  try {
    const emps = pageItems(await svc.entities.Employee.filter({ email: user.email }));
    if (emps.some((e) => !e.is_deleted)) return true;
  } catch (e) {
    console.log('donorAccess: employee check failed', e?.message || e);
  }

  const identifiers = [user.email, user.id].filter(Boolean);
  if (identifiers.length) {
    try {
      const perms = pageItems(await svc.entities.AccessPermission.filter({
        scope_type: 'individual',
        scope_value: { $in: identifiers },
        is_active: true,
      }));
      if (perms.some((p) => !isBoardScopedPermission(p))) return true;
    } catch (e) {
      console.log('donorAccess: individual permission check failed', e?.message || e);
    }
  }

  return false;
}

export async function hasAnyModuleAccess(svc: any, user: any, moduleIds: string[]) {
  for (const moduleId of moduleIds) {
    if (await hasModuleAccess(svc, user, moduleId)) return true;
  }
  return false;
}

export async function isActiveBoardMember(svc: any, user: any) {
  const email = String(user?.email || '').trim().toLowerCase();
  if (!email) return false;
  try {
    const listed = pageItems(await svc.entities.BoardMember.list());
    return listed.some((m) => m.status !== 'inactive' && sameEmail(m.email, email));
  } catch (e) {
    console.log('donorAccess: board member check failed', e?.message || e);
    return false;
  }
}

async function applyFlagsForUser(svc: any, u: any, context: { settings: any; permissions: any[]; employees: any[]; boardMembers?: any[] }) {
  const resolved = resolveModulesFromData(u, context.settings, context.permissions, context.employees);
  const all = resolved.has('*');
  const staffModules = [...resolved].filter((m) => m !== BOARD_MODULE);
  const donor_access = all || resolved.has(DONOR_MODULE);
  const finance_access = all || resolved.has(FINANCE_MODULE);
  const permission_manager = all || userHasFeatureFromPermissions(u, context.permissions, ACCESS_MANAGER_FEATURE);
  const board_admin = all || userHasFeatureFromPermissions(u, context.permissions, BOARD_ADMIN_FEATURE);
  const email = String(u.email || '').trim().toLowerCase();
  const hasEmployee = !!email && context.employees.some((e: any) =>
    String(e.email || '').trim().toLowerCase() === email || (e.user_id && e.user_id === u.id)
  );
  const hasPermissionRecord = context.permissions.some((p: any) =>
    p.is_active !== false && p.scope_type === 'individual' && !isBoardScopedPermission(p) &&
    (String(p.scope_value || '').trim().toLowerCase() === email || p.scope_value === u.id)
  );
  // A user with any staff responsibility keeps staff access, even if they
  // also serve on the board. Board portal access and board-admin feature
  // permissions do not turn an exclusive board account into staff.
  const hasStaff = isDonorAdmin(u) || all || staffModules.length > 0 || hasEmployee || hasPermissionRecord;
  const board_only = u.board_only === true ? !hasStaff : false;
  const staff_access = hasStaff;
  const hasBoardSeat = !!email && (context.boardMembers || []).some((m: any) =>
    m.status !== 'inactive' && sameEmail(m.email, email)
  );
  const board_access = all || board_admin || hasBoardSeat;
  const website_access = all || isDonorAdmin(u) || WEBSITE_MANAGER_EMAILS.includes(email);
  const flags: Record<string, boolean> = {
    donor_access,
    finance_access,
    permission_manager,
    board_admin,
    staff_access,
    board_only,
    board_access,
    website_access,
    hr_access: all || resolved.has('nexushr'),
    pathways_access: all || resolved.has('pathways'),
    rc_access: all || resolved.has('rc'),
    rworker_access: all || resolved.has('rworker'),
    phac_access: all || resolved.has('phac'),
    frn_access: all || resolved.has('frn'),
    community_access: all || resolved.has('community'),
    digilit_access: all || resolved.has('digilit'),
    ell_access: all || resolved.has('ell'),
    empoweru_access: all || resolved.has('empoweru'),
    childminding_access: all || resolved.has('childminding'),
    central_registration_access: all || resolved.has('central-registration'),
    reception_access: all || resolved.has('reception'),
    volunteermgr_access: all || resolved.has('volunteermgr'),
    eventsmgr_access: all || resolved.has('eventsmgr'),
    marketing_access: all || resolved.has('marketing'),
    reporting_access: all || resolved.has('reporting'),
    filemanager_access: all || resolved.has('filemanager'),
    food_access: all || resolved.has('food'),
    ed_access: all || resolved.has('ed'),
    outlook_access: all || resolved.has('outlook'),
    lms_access: all || resolved.has('lms'),
    archives_access: all || resolved.has('archives'),
    winter_wonderland_access: all || resolved.has('winter-wonderland'),
    grants_access: all || resolved.has('grants'),
    file_access_manager: all || userHasFileFromPermissions(u, context.permissions, 'manager'),
    file_access_finance: all || userHasFileFromPermissions(u, context.permissions, 'finance'),
    file_access_corporate: all || userHasFileFromPermissions(u, context.permissions, 'corporate'),
  };
  const changed = Object.keys(flags).some((key) => !!u[key] !== flags[key]);
  if (changed) {
    await svc.entities.User.update(u.id, flags);
    return true;
  }
  return false;
}

// Keeps the User flags (donor_access / finance_access) the entity access rules
// check in step with the permission architecture. Runs with the service role;
// the User fields are locked so users cannot change them themselves.
export async function syncAccessFlags(svc: any) {
  const users = pageItems(await svc.entities.User.list());
  const employees = pageItems(await svc.entities.Employee.list('-created_date', 1000)).filter((e) => !e.is_deleted);
  const permissions = pageItems(await svc.entities.AccessPermission.list());
  const boardMembers = pageItems(await svc.entities.BoardMember.list());
  let settings: any = {};
  try {
    settings = pageItems(await svc.entities.OrgSettings.list())[0] || {};
  } catch (e) {
    console.log('donorAccess: org settings read failed', e?.message || e);
  }
  let updated = 0;
  let failed = 0;
  for (const u of users) {
    try {
      if (await applyFlagsForUser(svc, u, { settings, permissions, employees, boardMembers })) updated += 1;
    } catch (e) {
      failed += 1;
      console.log('syncAccessFlags: failed for user', u.id, e?.message || e);
    }
  }
  return { checked: users.length, updated, failed };
}

// Targeted version used after a single employee or permission change, so a
// routine save does not have to recalculate every user's flags.
export async function syncUserAccessFlags(svc: any, identifiers: string | string[]) {
  const wanted = (Array.isArray(identifiers) ? identifiers : [identifiers])
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean);
  if (!wanted.length) return { checked: 0, updated: 0, failed: 0 };
  const users = pageItems(await svc.entities.User.list()).filter((u: any) => {
    const email = String(u.email || '').trim().toLowerCase();
    return wanted.includes(email) || wanted.includes(String(u.id || '').toLowerCase());
  });
  if (!users.length) return { checked: 0, updated: 0, failed: 0 };
  const employees = pageItems(await svc.entities.Employee.list('-created_date', 1000)).filter((e) => !e.is_deleted);
  const permissions = pageItems(await svc.entities.AccessPermission.list());
  const boardMembers = pageItems(await svc.entities.BoardMember.list());
  let settings: any = {};
  try {
    settings = pageItems(await svc.entities.OrgSettings.list())[0] || {};
  } catch (e) {
    console.log('donorAccess: org settings read failed', e?.message || e);
  }
  let updated = 0;
  let failed = 0;
  for (const u of users) {
    try {
      if (await applyFlagsForUser(svc, u, { settings, permissions, employees, boardMembers })) updated += 1;
    } catch (e) {
      failed += 1;
      console.log('syncUserAccessFlags: failed for user', u.id, e?.message || e);
    }
  }
  return { checked: users.length, updated, failed };
}

// Records (or reopens) an administrator-visible synchronization issue for a
// donor, so a failed recalculation is never silently lost.
export async function logSyncIssue(svc: any, { donor_id, donor_name, issue_type, details }: any) {
  if (!donor_id) return;
  try {
    const existing = pageItems(await svc.entities.DonorSyncIssue.filter({
      donor_id,
      issue_type,
      status: 'open',
    }));
    if (existing.length) {
      await svc.entities.DonorSyncIssue.update(existing[0].id, {
        last_checked_at: new Date().toISOString(),
        details: String(details || '').slice(0, 500),
      });
      return;
    }
    await svc.entities.DonorSyncIssue.create({
      donor_id,
      donor_name: String(donor_name || '').slice(0, 200),
      issue_type,
      details: String(details || '').slice(0, 500),
      status: 'open',
      detected_at: new Date().toISOString(),
      last_checked_at: new Date().toISOString(),
    });
  } catch (e) {
    console.log('logSyncIssue failed:', e?.message || e);
  }
}

export async function resolveSyncIssues(svc: any, donorIds: string[], byName: string) {
  if (!donorIds?.length) return 0;
  let resolved = 0;
  try {
    const open = pageItems(await svc.entities.DonorSyncIssue.filter({ status: 'open' }));
    const ids = new Set(donorIds);
    for (const issue of open) {
      if (!ids.has(issue.donor_id)) continue;
      await svc.entities.DonorSyncIssue.update(issue.id, {
        status: 'resolved',
        resolved_at: new Date().toISOString(),
        resolved_by_name: byName || 'Automatic verification',
      });
      resolved += 1;
    }
  } catch (e) {
    console.log('resolveSyncIssues failed:', e?.message || e);
  }
  return resolved;
}