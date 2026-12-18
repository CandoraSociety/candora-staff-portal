import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  HR_MODULE,
  FINANCE_MODULE,
  isDonorAdmin,
  hasModuleAccess,
  canManageAccess,
  syncUserAccessFlags,
} from '../../shared/donorAccess.ts';

const PROFILE_FIELDS = [
  'first_name', 'last_name', 'email', 'phone', 'position', 'department', 'division',
  'org_tier', 'status', 'hire_date', 'manager_email', 'dotted_line_manager_email',
  'employment_type', 'vacation_percentage', 'vacation_hours_start', 'sick_hours_start',
  'personal_hours_start', 'can_access_billing', 'address', 'city', 'birth_date',
  'emergency_contact_name', 'emergency_contact_phone', 'photo_url', 'employee_id_number',
  'notes', 'probationary_end_date', 'probationary_status', 'is_deceased', 'deceased_date',
  'total_hours', 'invite_sent',
];
const COMP_FIELDS = ['salary', 'hourly_wage', 'pay_grade', 'benefits_tier', 'employment_type', 'status'];
const WAGE_FIELDS = ['salary', 'hourly_wage', 'pay_grade', 'benefits_tier'];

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

function pick(source: any, fields: string[]) {
  const out: any = {};
  for (const key of fields) {
    if (source && Object.prototype.hasOwnProperty.call(source, key)) out[key] = source[key];
  }
  return out;
}

async function syncAfterChange(svc: any, identifiers: string | string[]) {
  try {
    await syncUserAccessFlags(svc, identifiers);
  } catch (e) {
    console.log('manageEmployee: access flag sync failed', e?.message || e);
  }
}

async function getEmployee(svc: any, id: string) {
  if (!id) throw new HttpError(400, 'id is required');
  const record = await svc.entities.Employee.get(id).catch((e: any) => (e.status === 404 ? null : Promise.reject(e)));
  if (!record) throw new HttpError(404, 'Employee not found');
  return record;
}

async function revokeEmployeePermissions(svc: any, email: string) {
  if (!email) return;
  try {
    const perms = pageItems(await svc.entities.AccessPermission.filter({ scope_value: email }));
    for (const p of perms) {
      if (p.permission === 'deny' && p.is_active !== false) continue;
      await svc.entities.AccessPermission.update(p.id, { permission: 'deny', is_active: true });
    }
  } catch (e) {
    console.log('manageEmployee: permission revocation failed', e?.message || e);
  }
}

async function removeLinkedUser(svc: any, userId: string) {
  if (!userId) return;
  try {
    await svc.entities.User.delete(userId);
  } catch (e) {
    console.log('manageEmployee: linked user removal failed', e?.message || e);
  }
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const svc = base44.asServiceRole;
    const admin = isDonorAdmin(user);
    const canHr = admin || (await hasModuleAccess(svc, user, HR_MODULE));
    const canFinance = admin || (await hasModuleAccess(svc, user, FINANCE_MODULE));
    const canAccessMgr = admin || (await canManageAccess(svc, user));

    if (action === 'create') {
      if (!canHr) return Response.json({ error: 'You do not have HR access to create employees.' }, { status: 403 });
      const data = body?.data || {};
      const required = ['first_name', 'last_name', 'email', 'position', 'department'];
      for (const field of required) {
        if (!String(data[field] || '').trim()) {
          return Response.json({ error: `${field} is required` }, { status: 400 });
        }
      }
      const allowed = [...PROFILE_FIELDS, 'hourly_wage'];
      if (canFinance) allowed.push(...WAGE_FIELDS);
      const payload = pick(data, allowed);
      payload.email = String(payload.email || '').trim().toLowerCase();
      const employee = await svc.entities.Employee.create(payload);
      await syncAfterChange(svc, employee.email);
      return Response.json({ success: true, employee });
    }

    if (action === 'update') {
      if (!canHr && !canFinance) return Response.json({ error: 'You do not have access to update employees.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      const data = body?.data || {};

      if (!canFinance) {
        const changedWages = WAGE_FIELDS.filter((field) =>
          Object.prototype.hasOwnProperty.call(data, field) &&
          String(data[field] ?? '') !== String(employee[field] ?? '')
        );
        if (changedWages.length) {
          return Response.json({ error: 'Wage and pay-grade changes require Finance access.' }, { status: 403 });
        }
      }

      const allowed = canHr ? [...PROFILE_FIELDS] : [];
      if (canFinance) allowed.push(...COMP_FIELDS);
      const payload = pick(data, allowed);
      if (payload.email) payload.email = String(payload.email).trim().toLowerCase();
      const updated = await svc.entities.Employee.update(employee.id, payload);
      const accessChanged = ['email', 'org_tier', 'status', 'is_deleted'].some((field) =>
        Object.prototype.hasOwnProperty.call(payload, field) &&
        String(payload[field] ?? '') !== String(employee[field] ?? '')
      );
      if (accessChanged) await syncAfterChange(svc, [employee.email, updated.email]);
      return Response.json({ success: true, employee: updated });
    }

    if (action === 'updateCompensation') {
      if (!canFinance) return Response.json({ error: 'Wage adjustments require Finance access.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      const data = body?.data || body || {};
      const payload = pick(data, COMP_FIELDS);
      if (!Object.keys(payload).length) return Response.json({ error: 'No compensation fields provided.' }, { status: 400 });
      const updated = await svc.entities.Employee.update(employee.id, payload);
      if (Object.prototype.hasOwnProperty.call(payload, 'status') && String(payload.status ?? '') !== String(employee.status ?? '')) {
        await syncAfterChange(svc, updated.email);
      }
      return Response.json({ success: true, employee: updated });
    }

    if (action === 'updateBilling') {
      if (!canHr && !canAccessMgr) return Response.json({ error: 'You do not have permission to change billing access.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      const updated = await svc.entities.Employee.update(employee.id, { can_access_billing: !!body?.can_access_billing });
      return Response.json({ success: true, employee: updated });
    }

    if (action === 'restore') {
      if (!canHr) return Response.json({ error: 'You do not have HR access to restore employees.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      const updated = await svc.entities.Employee.update(employee.id, { is_deleted: false, deleted_at: null });
      await syncAfterChange(svc, updated.email);
      return Response.json({ success: true, employee: updated });
    }

    if (action === 'delete') {
      if (!canHr) return Response.json({ error: 'You do not have HR access to delete employees.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      await revokeEmployeePermissions(svc, employee.email);
      await removeLinkedUser(svc, employee.user_id);
      const updated = await svc.entities.Employee.update(employee.id, {
        is_deleted: true,
        deleted_at: new Date().toISOString().split('T')[0],
        user_id: null,
        invite_sent: false,
      });
      await syncAfterChange(svc, employee.email);
      return Response.json({ success: true, employee: updated });
    }

    if (action === 'conclude') {
      if (!canHr) return Response.json({ error: 'You do not have HR access to conclude employment.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      const data = body?.data || body || {};
      await revokeEmployeePermissions(svc, employee.email);
      await removeLinkedUser(svc, employee.user_id);
      const updated = await svc.entities.Employee.update(employee.id, {
        status: 'terminated',
        access_disabled: true,
        termination_date: data.termination_date,
        termination_reason_code: data.termination_reason_code,
        termination_comments: data.termination_comments,
        user_id: null,
        invite_sent: false,
      });
      await syncAfterChange(svc, employee.email);
      return Response.json({ success: true, employee: updated });
    }

    if (action === 'reactivate') {
      if (!canHr) return Response.json({ error: 'You do not have HR access to reactivate employees.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      const updated = await svc.entities.Employee.update(employee.id, {
        status: 'active',
        access_disabled: false,
        termination_date: null,
        termination_reason_code: null,
        termination_comments: null,
      });
      await syncAfterChange(svc, employee.email);
      return Response.json({ success: true, employee: updated });
    }

    if (action === 'purge') {
      if (!canHr) return Response.json({ error: 'You do not have HR access to permanently remove employees.' }, { status: 403 });
      const employee = await getEmployee(svc, body?.id);
      await removeLinkedUser(svc, employee.user_id);
      await svc.entities.Employee.delete(employee.id);
      await syncAfterChange(svc, employee.email);
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.log('manageEmployee failed:', error?.message || error);
    return Response.json({ error: error?.message || 'Could not update employee.' }, { status: 500 });
  }
}