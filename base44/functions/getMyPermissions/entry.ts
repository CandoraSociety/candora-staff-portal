import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Returns the portal permissions that apply to the signed-in user: their own
// individual overrides, plus role- and department-scoped portal card grants.
// Uses the service role so the user sees only what applies to them without
// being able to list every other user's permission records.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    if (!base44.asServiceRole) {
      console.error('getMyPermissions: asServiceRole is not available on the client');
      return Response.json({ permissions: [] });
    }

    const svc = base44.asServiceRole;
    const collected = new Map();

    const addAll = (items) => {
      for (const item of items || []) {
        if (item?.id) collected.set(item.id, item);
      }
    };

    try {
      const individual = await svc.entities.AccessPermission.filter({
        scope_type: 'individual',
        scope_value: { $in: [user.email, user.id].filter(Boolean) },
        is_active: true,
      });
      addAll(Array.isArray(individual) ? individual : individual?.items);
    } catch (innerError) {
      console.error('getMyPermissions: individual query failed for', user.email, '-', innerError.message);
    }

    try {
      const byRole = await svc.entities.AccessPermission.filter({
        scope_type: 'role',
        target_type: { $in: ['portal_card', 'feature'] },
        scope_value: user.role,
        is_active: true,
      });
      addAll(Array.isArray(byRole) ? byRole : byRole?.items);
    } catch (innerError) {
      console.error('getMyPermissions: role query failed for', user.email, '-', innerError.message);
    }

    if (user.department_id) {
      try {
        const byDept = await svc.entities.AccessPermission.filter({
          scope_type: 'department',
          target_type: { $in: ['portal_card', 'feature'] },
          scope_value: user.department_id,
          is_active: true,
        });
        addAll(Array.isArray(byDept) ? byDept : byDept?.items);
      } catch (innerError) {
        console.error('getMyPermissions: department query failed for', user.email, '-', innerError.message);
      }
    }

    // Keep the employee record linked to this user (used by onboarding and
    // supervisor lookups). Employee records themselves are admin-writable only.
    try {
      const emps = await svc.entities.Employee.filter({ email: user.email });
      const emp = (Array.isArray(emps) ? emps : emps?.items)?.[0];
      if (emp && !emp.user_id) {
        await svc.entities.Employee.update(emp.id, { user_id: user.id });
      }
    } catch (innerError) {
      console.error('getMyPermissions: employee link failed for', user.email, '-', innerError.message);
    }

    return Response.json({ permissions: Array.from(collected.values()) });
  } catch (error) {
    console.error('getMyPermissions error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});