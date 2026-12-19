import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE } from '../../shared/donorAccess.ts';
import { clean, chunkArray, orgTodayString } from '../../shared/donorHelpers.ts';
import { resolveSelectionDonors, loadConsentsForDonors, consentState } from '../../shared/donorCommunications.ts';
import { loadAllPages, buildCriteriaCondition, resolveSpecialConditionIds } from '../../shared/donorGroups.ts';
import { SYSTEM_GROUPS, systemGroupCondition } from '../../shared/donorIntelligenceConfig.ts';

function andQuery(base: any, condition: any) {
  if (!condition || Object.keys(condition).length === 0) return base || {};
  if (!base || Object.keys(base).length === 0) return condition;
  return { $and: [base, condition] };
}

async function loadInterests(svc: any, donorIds: string[]) {
  const map = new Map<string, string[]>();
  for (const part of chunkArray(donorIds, 100)) {
    const rows = await loadAllPages(svc, 'DonorInterest', { donor_id: { $in: part }, source: 'recorded' }, '-created_date', 500);
    for (const row of rows) {
      const list = map.get(row.donor_id) || [];
      if (row.name && !list.includes(row.name)) list.push(row.name);
      map.set(row.donor_id, list);
    }
  }
  return map;
}

async function loadTaskSummary(svc: any, donorIds: string[]) {
  const map = new Map<string, any>();
  for (const part of chunkArray(donorIds, 100)) {
    const rows = await loadAllPages(svc, 'DonorTask', { donor_id: { $in: part }, status: 'open' }, '-due_date', 500);
    for (const row of rows) {
      const entry = map.get(row.donor_id) || { count: 0, next_due: '' };
      entry.count += 1;
      if (row.due_date && (!entry.next_due || row.due_date < entry.next_due)) entry.next_due = row.due_date;
      map.set(row.donor_id, entry);
    }
  }
  return map;
}

async function loadOpenRecommendationIds(svc: any, donorIds: string[]) {
  const ids = new Set<string>();
  for (const part of chunkArray(donorIds, 100)) {
    try {
      const agg = await svc.entities.DonorRecommendation.aggregate({
        query: { donor_id: { $in: part }, status: { $in: ['open', 'accepted', 'deferred'] } },
        groupBy: 'donor_id',
      });
      for (const row of (agg?.rows || [])) {
        const id = row.donor_id || row._id;
        if (id) ids.add(id);
      }
    } catch (error) {
      console.log('donorExport: recommendation group lookup failed', error?.message || error);
    }
  }
  return ids;
}

async function loadGroupMembership(svc: any, donors: any[], taskMap: Map<string, any>) {
  const ids = donors.map((d) => d.id);
  const openRecommendationIds = await loadOpenRecommendationIds(svc, ids);
  const map = new Map<string, string[]>();
  const add = (donorId: string, name: string) => {
    if (!donorId || !name) return;
    const list = map.get(donorId) || [];
    if (!list.includes(name)) list.push(name);
    map.set(donorId, list);
  };

  for (const donor of donors) {
    for (const def of SYSTEM_GROUPS) {
      const cond = systemGroupCondition(def.key);
      let match = false;
      if (cond) {
        match = Object.entries(cond).every(([field, value]) => {
          const actual = donor[field];
          if (Array.isArray(actual)) return actual.includes(value);
          return actual === value;
        });
      } else if (def.key === 'outstanding_followups') {
        match = (Number(taskMap.get(donor.id)?.count) || 0) > 0 || openRecommendationIds.has(donor.id);
      }
      if (match) add(donor.id, def.name);
    }
  }

  const groups = await loadAllPages(svc, 'DonorGroup', {}, '-created_date', 500);
  for (const group of groups) {
    if (group.group_type === 'manual') {
      for (const part of chunkArray(ids, 100)) {
        const members = await loadAllPages(svc, 'DonorGroupMember', { group_id: group.id, donor_id: { $in: part } }, '-created_date', 500);
        for (const member of members) add(member.donor_id, group.name);
      }
      continue;
    }
    const built = buildCriteriaCondition(group.criteria);
    let query = built.query || {};
    if (built.special?.length) {
      const specialIds = await resolveSpecialConditionIds(svc, built.special);
      if (!specialIds || specialIds.size === 0) continue;
      query = andQuery(query, { id: { $in: [...specialIds] } });
    }
    for (const part of chunkArray(ids, 100)) {
      const fullQuery = andQuery({ id: { $in: part } }, query);
      const matched = await loadAllPages(svc, 'Donor', fullQuery, '-created_date', 500);
      for (const donor of matched) add(donor.id, group.name);
    }
  }
  return map;
}

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    if (!isDonorAdmin(user) && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to export donor records.' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const action = clean(body?.action, 40) || 'export';
    const selection = body?.selection || { type: 'selected', donor_ids: Array.isArray(body?.donor_ids) ? body.donor_ids : [] };
    const donors = await resolveSelectionDonors(svc, selection);
    if (action === 'preview') {
      return Response.json({
        total: donors.length,
        sample: donors.slice(0, 5).map((d: any) => ({
          id: d.id,
          name: [d.first_name, d.last_name].filter(Boolean).join(' ') || d.organization || 'Donor',
          email: d.do_not_contact ? '' : (d.email || ''),
          phone: d.do_not_contact ? '' : (d.phone || ''),
          archived: d.archived === true,
        })),
      });
    }
    if (!donors.length) return Response.json({ items: [], total: 0 });

    const donorIds = donors.map((d: any) => d.id);
    const [consentMap, interestMap, taskMap] = await Promise.all([
      loadConsentsForDonors(svc, donorIds),
      loadInterests(svc, donorIds),
      loadTaskSummary(svc, donorIds),
    ]);
    const groupMap = await loadGroupMembership(svc, donors, taskMap);

    const today = orgTodayString();
    const items = donors.map((donor: any) => {
      const consents = consentMap.get(donor.id) || [];
      const emailRelationship = consentState(donor, consents, 'email', 'relationship_stewardship', today);
      const emailFundraising = consentState(donor, consents, 'email', 'charitable_fundraising', today);
      const smsRelationship = consentState(donor, consents, 'sms', 'relationship_stewardship', today);
      const smsFundraising = consentState(donor, consents, 'sms', 'charitable_fundraising', today);
      const tasks = taskMap.get(donor.id) || { count: 0, next_due: '' };
      const safeDonor = { ...donor };
      delete safeDonor.communication_token;
      return {
        ...safeDonor,
        group_names: groupMap.get(donor.id) || [],
        interests: interestMap.get(donor.id) || [],
        open_task_count: tasks.count,
        next_task_due: tasks.next_due,
        consent_email: emailRelationship.allowed ? emailRelationship.status : 'withdrawn',
        consent_sms: smsRelationship.allowed ? smsRelationship.status : 'withdrawn',
        consent_fundraising: emailFundraising.allowed ? emailFundraising.status : 'withdrawn',
        consent_relationship: emailRelationship.allowed ? emailRelationship.status : 'withdrawn',
        consent_sms_fundraising: smsFundraising.allowed ? smsFundraising.status : 'withdrawn',
        consent_sms_relationship: smsRelationship.allowed ? smsRelationship.status : 'withdrawn',
      };
    });

    return Response.json({ items, total: items.length });
  } catch (error) {
    console.log('donorExport failed:', error?.message || error);
    return Response.json({ error: 'The donor export could not be prepared.' }, { status: 500 });
  }
}