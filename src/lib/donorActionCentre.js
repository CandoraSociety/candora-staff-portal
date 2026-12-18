import { base44 } from '@/api/base44Client';
import { addDays, orgToday } from '@/lib/orgDate';

async function fetchAllPages(entityName, query, sort = '-created_date') {
  const out = [];
  let cursor;
  for (let page = 0; page < 200; page++) {
    const res = await base44.entities[entityName].filter(query, { sort, limit: 500, ...(cursor ? { cursor } : {}) });
    out.push(...(Array.isArray(res) ? res : (res?.items || [])));
    cursor = res?.next_cursor;
    if (!cursor || !res?.has_more) break;
  }
  return out;
}

export async function loadDonorActionItems() {
  const today = orgToday();
  const ninetyAgo = addDays(today, -90);
  const [tasks, recommendations] = await Promise.all([
    fetchAllPages('DonorTask', {
      $or: [
        { status: 'open' },
        { status: 'completed', completed_at: { $gte: ninetyAgo } },
        { status: 'cancelled' },
      ],
    }, '-created_date'),
    fetchAllPages('DonorRecommendation', {
      $or: [
        { status: { $in: ['open', 'accepted', 'deferred'] } },
        { status: 'completed', completed_at: { $gte: ninetyAgo } },
        { status: 'dismissed', dismissed_at: { $gte: ninetyAgo } },
      ],
    }, '-generated_at'),
  ]);

  const donorIds = Array.from(new Set([...tasks, ...recommendations].map((x) => x.donor_id).filter(Boolean)));
  const donors = new Map();
  for (let i = 0; i < donorIds.length; i += 100) {
    const part = donorIds.slice(i, i + 100);
    const res = await base44.entities.Donor.filter({ id: { $in: part } }, { limit: 500 });
    for (const d of (Array.isArray(res) ? res : (res?.items || []))) donors.set(d.id, d);
  }

  const taskItems = tasks.filter((task) => {
    const donor = donors.get(task.donor_id);
    return !donor?.archived && !donor?.merged_into_id;
  }).map((task) => {
    const donor = donors.get(task.donor_id);
    const deferred = task.status === 'open' && task.snoozed_until && task.snoozed_until > today;
    return {
      kind: 'task',
      id: task.id,
      donor_id: task.donor_id,
      donor_name: task.donor_name || [donor?.first_name, donor?.last_name].filter(Boolean).join(' ') || donor?.organization || 'Donor',
      donor_lifecycle: donor?.lifecycle_status || '',
      donor_characteristics: donor?.giving_characteristics || [],
      last_communication_at: donor?.last_communication_at || '',
      last_communication_channel: donor?.last_communication_channel || '',
      last_communication_type: donor?.last_communication_type || '',
      last_communication_subject: donor?.last_communication_subject || '',
      title: task.title,
      reason: task.description || '',
      supporting_info: task.notes || '',
      priority: task.priority || 'medium',
      priority_overridden: !!task.priority_overridden,
      due_date: task.due_date || '',
      assigned_to: task.assigned_to || '',
      assigned_to_name: task.assigned_to_name || '',
      status: deferred ? 'deferred' : (task.status || 'open'),
      source: task.source || 'manual',
      rule_key: task.rule_key || '',
      recommendation_id: task.recommendation_id || '',
      completed_at: task.completed_at || '',
      completed_by_name: task.completed_by_name || '',
      deferred_until: task.snoozed_until || '',
      outcome_note: '',
      created_date: task.created_date || '',
    };
  });

  const recItems = recommendations.filter((rec) => !rec.linked_task_id).filter((rec) => {
    const donor = donors.get(rec.donor_id);
    return !donor?.archived && !donor?.merged_into_id;
  }).map((rec) => {
    const donor = donors.get(rec.donor_id);
    return {
      kind: 'recommendation',
      id: rec.id,
      donor_id: rec.donor_id,
      donor_name: rec.donor_name || [donor?.first_name, donor?.last_name].filter(Boolean).join(' ') || donor?.organization || 'Donor',
      donor_lifecycle: donor?.lifecycle_status || '',
      donor_characteristics: donor?.giving_characteristics || [],
      last_communication_at: donor?.last_communication_at || '',
      last_communication_channel: donor?.last_communication_channel || '',
      last_communication_type: donor?.last_communication_type || '',
      last_communication_subject: donor?.last_communication_subject || '',
      title: rec.title,
      reason: rec.reason || '',
      supporting_info: rec.supporting_info || '',
      priority: rec.priority || 'medium',
      priority_note: rec.priority_note || '',
      priority_overridden: !!rec.priority_overridden,
      due_date: rec.suggested_due_date || '',
      assigned_to: rec.assigned_to || '',
      assigned_to_name: rec.assigned_to_name || '',
      status: rec.status || 'open',
      source: rec.source || 'scheduled',
      rule_key: rec.rule_key || '',
      linked_task_id: rec.linked_task_id || '',
      completed_at: rec.completed_at || '',
      completed_by_name: rec.completed_by_name || '',
      dismissed_at: rec.dismissed_at || '',
      dismissed_by_name: rec.dismissed_by_name || '',
      dismissal_reason: rec.dismissal_reason || '',
      deferred_until: rec.deferred_until || '',
      outcome_note: rec.outcome_note || '',
      generated_at: rec.generated_at || rec.created_date || '',
    };
  });

  return [...taskItems, ...recItems].sort((a, b) => {
    const aActive = ['open', 'accepted', 'deferred'].includes(a.status) ? 0 : 1;
    const bActive = ['open', 'accepted', 'deferred'].includes(b.status) ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    const aDue = a.due_date || '9999-12-31';
    const bDue = b.due_date || '9999-12-31';
    if (aDue !== bDue) return aDue.localeCompare(bDue);
    return String(b.generated_at || b.created_date || '').localeCompare(String(a.generated_at || a.created_date || ''));
  });
}