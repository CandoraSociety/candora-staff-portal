import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);

// Lets a signed-in staff member update only their own contact details on their
// Employee record (first name, last name, phone, department). Employment fields
// such as org_tier, pay and billing access are never accepted here.
export default async function (req) {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const patch = {
      first_name: clean(body.first_name, 120),
      last_name: clean(body.last_name, 120),
      phone: clean(body.phone, 60),
      department: clean(body.department, 120),
    };
    if (!patch.first_name || !patch.last_name) {
      return Response.json({ error: 'First name and last name are required.' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const byEmail = await svc.entities.Employee.filter({ email: user.email });
    const existing = (Array.isArray(byEmail) ? byEmail : byEmail?.items)?.[0];

    if (existing) {
      const updated = await svc.entities.Employee.update(existing.id, patch);
      return Response.json({ employee: updated });
    }

    // Only an established staff account may open its own employee record.
    const isAdmin = ['admin', 'super_admin', 'executive_director'].includes(user.role);
    if (!isAdmin && user.staff_access !== true) {
      return Response.json({ error: 'Your employee record has not been set up yet. Please contact an administrator.' }, { status: 403 });
    }

    const created = await svc.entities.Employee.create({
      ...patch,
      email: user.email,
      position: '',
      status: 'active',
      user_id: user.id,
    });
    return Response.json({ employee: created });
  } catch (error) {
    console.log('updateMyEmployeeProfile failed:', error?.message || error);
    return Response.json({ error: 'Your profile could not be saved.' }, { status: 500 });
  }
}