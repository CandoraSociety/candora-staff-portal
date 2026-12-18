import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  ADMIN_ROLES,
  ACCESS_MANAGER_FEATURE,
  HR_MODULE,
  isDonorAdmin,
  hasModuleAccess,
  hasFeatureAccess,
  hasFileAccess,
  canManageAccess,
  syncAccessFlags,
  syncUserAccessFlags,
} from '../../shared/donorAccess.ts';

const TARGET_TYPES = ['portal_card', 'feature', 'module', 'file_access'];
const SCOPE_TYPES = ['role', 'department', 'individual'];
const PERMISSIONS = ['allow', 'deny'];

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function pageItems(res: any): any[] {
  return Array.isArray(res) ? res : (res?.items || []);
}

function sameEmail(a: any, b: any) {
  const left = String(a || '').trim().toLowerCase();
  const right = String(b || '').trim().toLowerCase();
  return !!left && left === right;
}

async function syncAfterChange(svc: any, records?: any[] | any) {
  try {
    const list = Array.isArray(records) ? records : (records ? [records] : []);
    const needsFullSync = list.some((record: any) => record?.scope_type && record.scope_type !== 'individual');
    const identifiers = list
      .filter((record: any) => record?.scope_type === 'individual')
      .map((record: any) => record.scope_value)
      .filter(Boolean);
    if (needsFullSync) {
      await syncAccessFlags(svc);
    } else if (identifiers.length) {
      await syncUserAccessFlags(svc, identifiers);
    }
  } catch (e) {
    console.log('manageAccessPermission: access flag sync failed', e?.message || e);
  }
}

async function findUser(svc: any, scopeValue: string) {
  const value = String(scopeValue || '').trim();
  if (!value) return null;
  try {
    const byEmail = pageItems(await svc.entities.User.filter({ email: value.toLowerCase() }));
    if (byEmail[0]) return byEmail[0];
  } catch (e) {
    console.log('manageAccessPermission: user email lookup failed', e?.message || e);
  }
  try {
    const all = pageItems(await svc.entities.User.list());
    return all.find((u: any) => u.id === value) || null;
  } catch (e) {
    console.log('manageAccessPermission: user list failed', e?.message || e);
    return null;
  }
}

async function findEmployee(svc: any, email: string) {
  try {
    const employees = pageItems(await svc.entities.Employee.filter({ email: String(email || '').trim().toLowerCase() }));
    return employees.find((e: any) => !e.is_deleted) || employees[0] || null;
  } catch (e) {
    console.log('manageAccessPermission: employee lookup failed', e?.message || e);
    return null;
  }
}

async function getActor(svc: any, user: any) {
  const admin = isDonorAdmin(user);
  return {
    admin,
    canManage: admin || (await canManageAccess(svc, user)),
    hasHr: admin || (await hasModuleAccess(svc, user, HR_MODULE)),
  };
}

async function canGrantTarget(svc: any, user: any, ctx: any, targetType: string, targetId: string, scopeValue: string) {
  if (ctx.admin) return true;
  if (targetType === 'feature' && targetId === ACCESS_MANAGER_FEATURE) return false;
  if (targetType === 'portal_card') return false;

  if (ctx.canManage) {
    // A delegated Manage User Access administrator can manage portal and file
    // overrides for other employees. Finance Files remains restricted to users
    // who already hold Finance Files access (such as the ED) and feature
    // assignments stay limited to the delegated features they already hold.
    if (targetType === 'module') return true;
    if (targetType === 'feature') return hasFeatureAccess(svc, user, targetId);
    if (targetType === 'file_access') {
      if (targetId === 'finance') return hasFileAccess(svc, user, 'finance');
      return true;
    }
    return false;
  }

  if (ctx.hasHr) {
    const employee = await findEmployee(svc, scopeValue);
    if (!employee) return false;
    // HR onboarding may assign portal modules to an employee. File access is
    // limited to non-finance levels; Finance Files still needs ED approval.
    if (targetType === 'module') return true;
    if (targetType === 'file_access') return targetId === 'manager' || targetId === 'corporate';
    return false;
  }

  return false;
}

async function applySet(svc: any, user: any, ctx: any, body: any) {
  let existing: any = null;
  if (body?.id) {
    existing = await svc.entities.AccessPermission.get(body.id).catch((e: any) => (e.status === 404 ? null : Promise.reject(e)));
    if (!existing) throw new HttpError(404, 'Permission record not found');
  }

  const targetType = existing?.target_type || body?.target_type;
  const targetId = existing?.target_id || body?.target_id;
  const scopeType = existing?.scope_type || body?.scope_type;
  const scopeValue = existing?.scope_value || body?.scope_value;
  const permission = body?.permission || existing?.permission;
  const isActive = body?.is_active !== undefined ? !!body.is_active : true;

  if (!TARGET_TYPES.includes(targetType)) throw new HttpError(400, 'Invalid permission target type');
  if (!targetId) throw new HttpError(400, 'target_id is required');
  if (!SCOPE_TYPES.includes(scopeType)) throw new HttpError(400, 'Invalid permission scope type');
  if (!scopeValue) throw new HttpError(400, 'scope_value is required');
  if (!PERMISSIONS.includes(permission)) throw new HttpError(400, 'Invalid permission value');

  const targetUser = scopeType === 'individual' ? await findUser(svc, scopeValue) : null;

  if (!ctx.admin) {
    if (scopeType !== 'individual') {
      throw new HttpError(403, 'Only an administrator can change role or department permissions.');
    }
    if (scopeValue === user.id || sameEmail(scopeValue, user.email)) {
      throw new HttpError(403, 'You cannot change your own permissions.');
    }
    if (targetUser && ADMIN_ROLES.includes(targetUser.role)) {
      throw new HttpError(403, 'Only an administrator can change an administrator’s permissions.');
    }
    if (targetType === 'feature' && targetId === ACCESS_MANAGER_FEATURE) {
      throw new HttpError(403, 'Only an administrator can assign permission management access.');
    }

    const existingForTarget = pageItems(await svc.entities.AccessPermission.filter({
      target_type: targetType,
      target_id: targetId,
      scope_type: scopeType,
      scope_value: scopeValue,
    }));
    const hasExplicitDeny = existing?.permission === 'deny' || existingForTarget.some((p: any) => p.permission === 'deny' && p.is_active !== false);
    // HR onboarding writes deny records for every unselected portal, so a
    // delegated permission manager must be able to turn those back on within
    // their authority. HR-only users still cannot override an explicit denial.
    if (hasExplicitDeny && !ctx.canManage) {
      throw new HttpError(403, 'An explicit denial is in place. Ask an administrator to review it.');
    }

    if (permission === 'allow' && isActive) {
      if (!(await canGrantTarget(svc, user, ctx, targetType, targetId, scopeValue))) {
        throw new HttpError(403, 'You can only grant permissions within your delegated authority.');
      }
    } else {
      if (!(ctx.canManage || ctx.hasHr)) {
        throw new HttpError(403, 'You do not have permission to change access permissions.');
      }
      if (ctx.hasHr && !ctx.canManage) {
        const employee = await findEmployee(svc, scopeValue);
        if (!employee) throw new HttpError(403, 'HR can only manage permissions for employee records.');
      }
    }
  }

  const data = { target_type: targetType, target_id: targetId, scope_type: scopeType, scope_value: scopeValue, permission, is_active: isActive };
  if (existing) {
    return await svc.entities.AccessPermission.update(existing.id, data);
  }
  return await svc.entities.AccessPermission.create(data);
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const svc = base44.asServiceRole;
    const ctx = await getActor(svc, user);

    if (action === 'overview') {
      if (!ctx.canManage) return Response.json({ error: 'You do not have permission management access.' }, { status: 403 });
      const [usersRes, employeesRes, permissionsRes, settingsRes] = await Promise.all([
        svc.entities.User.list(),
        svc.entities.Employee.list('-created_date', 1000),
        svc.entities.AccessPermission.list(),
        svc.entities.OrgSettings.list(),
      ]);
      const users = pageItems(usersRes).map((u: any) => ({
        id: u.id,
        email: u.email,
        full_name: u.full_name,
        role: u.role,
        department_id: u.department_id,
      }));
      const employees = pageItems(employeesRes).filter((e: any) => !e.is_deleted);
      const permissions = pageItems(permissionsRes);
      const orgSettings = pageItems(settingsRes)[0] || null;
      return Response.json({ users, employees, permissions, orgSettings });
    }

    if (action === 'listForEmployee') {
      if (!ctx.canManage && !ctx.hasHr) return Response.json({ error: 'You do not have permission management access.' }, { status: 403 });
      const email = String(body?.email || '').trim().toLowerCase();
      if (!email) return Response.json({ error: 'email is required' }, { status: 400 });
      const permissions = pageItems(await svc.entities.AccessPermission.filter({ scope_value: email }));
      return Response.json({ permissions });
    }

    if (action === 'set') {
      if (!ctx.canManage && !ctx.hasHr) return Response.json({ error: 'You do not have permission management access.' }, { status: 403 });
      const record = await applySet(svc, user, ctx, body);
      await syncAfterChange(svc, record);
      return Response.json({ success: true, permission: record });
    }

    if (action === 'setMany') {
      if (!ctx.canManage && !ctx.hasHr) return Response.json({ error: 'You do not have permission management access.' }, { status: 403 });
      const records = Array.isArray(body?.records) ? body.records : null;
      if (!records) return Response.json({ error: 'records is required' }, { status: 400 });
      const results: any[] = [];
      const errors: any[] = [];
      for (const record of records) {
        try {
          results.push(await applySet(svc, user, ctx, record));
        } catch (e: any) {
          errors.push({ record, error: e?.message || 'Could not save permission' });
        }
      }
      if (results.length) await syncAfterChange(svc, results);
      return Response.json({ success: errors.length === 0, results, errors });
    }

    if (action === 'deactivate') {
      if (!ctx.canManage && !ctx.hasHr) return Response.json({ error: 'You do not have permission management access.' }, { status: 403 });
      if (!body?.id) return Response.json({ error: 'id is required' }, { status: 400 });
      const existing = await svc.entities.AccessPermission.get(body.id).catch((e: any) => (e.status === 404 ? null : Promise.reject(e)));
      if (!existing) return Response.json({ error: 'Permission record not found' }, { status: 404 });
      const record = await applySet(svc, user, ctx, {
        ...existing,
        permission: existing.permission,
        is_active: false,
      });
      await syncAfterChange(svc, record);
      return Response.json({ success: true, permission: record });
    }

    if (action === 'revokeAllForEmployee') {
      if (!ctx.canManage && !ctx.hasHr) return Response.json({ error: 'You do not have permission management access.' }, { status: 403 });
      const email = String(body?.email || '').trim().toLowerCase();
      if (!email) return Response.json({ error: 'email is required' }, { status: 400 });
      if (!ctx.admin && sameEmail(email, user.email)) {
        return Response.json({ error: 'You cannot revoke your own permissions.' }, { status: 403 });
      }
      const targetUser = await findUser(svc, email);
      if (!ctx.admin && targetUser && ADMIN_ROLES.includes(targetUser.role)) {
        return Response.json({ error: 'Only an administrator can change an administrator’s permissions.' }, { status: 403 });
      }
      const permissions = pageItems(await svc.entities.AccessPermission.filter({ scope_value: email }));
      let updated = 0;
      for (const p of permissions) {
        if (p.permission === 'deny' && p.is_active !== false) continue;
        await svc.entities.AccessPermission.update(p.id, { permission: 'deny', is_active: true });
        updated += 1;
      }
      if (updated) await syncAfterChange(svc, { scope_type: 'individual', scope_value: email });
      return Response.json({ success: true, updated });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.log('manageAccessPermission failed:', error?.message || error);
    return Response.json({ error: error?.message || 'Could not update permissions.' }, { status: 500 });
  }
}