import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE } from '../../shared/donorAccess.ts';
import { clean, validId } from '../../shared/donorHelpers.ts';

const PRIORITIES = ['low', 'medium', 'high'];

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    if (!isDonorAdmin(user) && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to manage donor recommendations.' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const action = clean(body?.action, 40);
    const recommendationId = clean(body?.recommendation_id, 80);
    if (!validId(recommendationId)) return Response.json({ error: 'Choose a valid recommendation.' }, { status: 400 });
    const rec = await svc.entities.DonorRecommendation.get(recommendationId).catch(() => null);
    if (!rec) return Response.json({ error: 'This recommendation could not be found.' }, { status: 404 });
    const userName = user.full_name || user.email || '';
    const now = new Date().toISOString();

    if (action === 'accept') {
      if (rec.status === 'completed' || rec.status === 'dismissed') {
        return Response.json({ error: 'This recommendation is already closed.' }, { status: 400 });
      }
      if (rec.linked_task_id) {
        const existingTask = await svc.entities.DonorTask.get(rec.linked_task_id).catch(() => null);
        if (existingTask) return Response.json({ recommendation: rec, task: existingTask, already_accepted: true });
      }
      const priority = PRIORITIES.includes(body?.priority) ? body.priority : (rec.priority || 'medium');
      const dueDate = clean(body?.due_date, 10) || rec.suggested_due_date || '';
      const assignedTo = body?.assigned_to !== undefined ? clean(body.assigned_to, 120) : (rec.assigned_to || '');
      const assignedName = body?.assigned_to_name !== undefined ? clean(body.assigned_to_name, 200) : (rec.assigned_to_name || '');
      const task = await svc.entities.DonorTask.create({
        donor_id: rec.donor_id,
        donor_name: rec.donor_name || '',
        title: rec.title,
        description: rec.reason,
        assigned_to: assignedTo,
        assigned_to_name: assignedName,
        due_date: dueDate,
        priority,
        status: 'open',
        notes: rec.supporting_info || '',
        source: 'recommendation',
        recommendation_id: rec.id,
        rule_key: rec.rule_key,
        created_by_name: userName,
      });
      const updated = await svc.entities.DonorRecommendation.update(rec.id, {
        status: 'accepted',
        accepted_at: now,
        accepted_by_name: userName,
        linked_task_id: task.id,
        assigned_to: assignedTo,
        assigned_to_name: assignedName,
        suggested_due_date: dueDate,
        priority,
        priority_overridden: priority !== rec.priority ? true : !!rec.priority_overridden,
      });
      return Response.json({ recommendation: updated, task });
    }

    if (action === 'complete') {
      const outcome = clean(body?.outcome_note, 3000);
      const updated = await svc.entities.DonorRecommendation.update(rec.id, {
        status: 'completed',
        completed_at: now,
        completed_by_name: userName,
        outcome_note: outcome || rec.outcome_note || '',
      });
      if (rec.linked_task_id) {
        const task = await svc.entities.DonorTask.get(rec.linked_task_id).catch(() => null);
        if (task && task.status !== 'completed') {
          await svc.entities.DonorTask.update(task.id, {
            status: 'completed',
            completed_at: now,
            completed_by_name: userName,
            notes: outcome ? [task.notes, outcome].filter(Boolean).join('\n') : task.notes || '',
          });
        }
      }
      return Response.json({ recommendation: updated });
    }

    if (action === 'dismiss') {
      const reason = clean(body?.dismissal_reason, 2000);
      const updated = await svc.entities.DonorRecommendation.update(rec.id, {
        status: 'dismissed',
        dismissed_at: now,
        dismissed_by_name: userName,
        dismissal_reason: reason,
      });
      if (rec.linked_task_id) {
        const task = await svc.entities.DonorTask.get(rec.linked_task_id).catch(() => null);
        if (task && task.status === 'open') {
          await svc.entities.DonorTask.update(task.id, { status: 'cancelled' });
        }
      }
      return Response.json({ recommendation: updated });
    }

    if (action === 'defer') {
      const deferredUntil = clean(body?.deferred_until, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(deferredUntil)) {
        return Response.json({ error: 'Choose a valid date to defer this action.' }, { status: 400 });
      }
      const updated = await svc.entities.DonorRecommendation.update(rec.id, {
        status: 'deferred',
        deferred_until: deferredUntil,
        deferred_at: now,
        deferred_by_name: userName,
      });
      if (rec.linked_task_id) {
        const task = await svc.entities.DonorTask.get(rec.linked_task_id).catch(() => null);
        if (task && task.status === 'open') {
          await svc.entities.DonorTask.update(task.id, { snoozed_until: deferredUntil, due_date: deferredUntil });
        }
      }
      return Response.json({ recommendation: updated });
    }

    if (action === 'assign') {
      const assignedTo = clean(body?.assigned_to, 120);
      const assignedName = clean(body?.assigned_to_name, 200);
      const updated = await svc.entities.DonorRecommendation.update(rec.id, {
        assigned_to: assignedTo,
        assigned_to_name: assignedName,
      });
      if (rec.linked_task_id) {
        const task = await svc.entities.DonorTask.get(rec.linked_task_id).catch(() => null);
        if (task && task.status === 'open') {
          await svc.entities.DonorTask.update(task.id, { assigned_to: assignedTo, assigned_to_name: assignedName });
        }
      }
      return Response.json({ recommendation: updated });
    }

    if (action === 'update') {
      const patch: any = {};
      if (PRIORITIES.includes(body?.priority)) {
        patch.priority = body.priority;
        patch.priority_overridden = true;
      }
      if (body?.due_date !== undefined) {
        const dueDate = clean(body.due_date, 10);
        if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
          return Response.json({ error: 'Choose a valid due date.' }, { status: 400 });
        }
        patch.suggested_due_date = dueDate;
      }
      if (body?.outcome_note !== undefined) patch.outcome_note = clean(body.outcome_note, 3000);
      if (body?.assigned_to !== undefined) {
        patch.assigned_to = clean(body.assigned_to, 120);
        patch.assigned_to_name = clean(body.assigned_to_name, 200);
      }
      if (Object.keys(patch).length === 0) return Response.json({ error: 'Choose something to update.' }, { status: 400 });
      const updated = await svc.entities.DonorRecommendation.update(rec.id, patch);
      if (rec.linked_task_id) {
        const task = await svc.entities.DonorTask.get(rec.linked_task_id).catch(() => null);
        if (task && task.status === 'open') {
          const taskPatch: any = {};
          if (patch.priority) { taskPatch.priority = patch.priority; taskPatch.priority_overridden = true; }
          if (patch.suggested_due_date !== undefined) taskPatch.due_date = patch.suggested_due_date;
          if (patch.outcome_note !== undefined) taskPatch.notes = patch.outcome_note;
          if (patch.assigned_to !== undefined) { taskPatch.assigned_to = patch.assigned_to; taskPatch.assigned_to_name = patch.assigned_to_name; }
          if (Object.keys(taskPatch).length) await svc.entities.DonorTask.update(task.id, taskPatch);
        }
      }
      return Response.json({ recommendation: updated });
    }

    return Response.json({ error: 'Choose a recommendation action.' }, { status: 400 });
  } catch (error) {
    console.log('donorRecommendation failed:', error?.message || error);
    return Response.json({ error: 'The recommendation action could not be completed.' }, { status: 500 });
  }
}