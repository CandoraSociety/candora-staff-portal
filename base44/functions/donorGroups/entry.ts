import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE } from '../../shared/donorAccess.ts';
import {
  SYSTEM_GROUPS,
  systemGroupCondition,
  normalizeDonorIntelligenceConfig,
} from '../../shared/donorIntelligenceConfig.ts';
import {
  CRITERIA_FIELDS,
  buildCriteriaCondition,
  describeCriteria,
  normalizeCriteria,
  resolveSpecialConditionIds,
  loadAllPages,
} from '../../shared/donorGroups.ts';
import { clean, validId, pageItems } from '../../shared/donorHelpers.ts';

function andQuery(base: any, condition: any) {
  if (!condition || Object.keys(condition).length === 0) return base;
  if (!base || Object.keys(base).length === 0) return condition;
  return { $and: [base, condition] };
}

function impossibleQuery() {
  return { id: '000000000000000000000000' };
}

function activeOnly(condition: any) {
  return andQuery(condition, {
    $or: [
      { archived: { $exists: false } },
      { archived: { $ne: true } },
    ],
  });
}

function searchCondition(search: string) {
  const q = String(search || '').trim();
  if (!q) return null;
  const rx = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  return {
    $or: [
      { first_name: rx }, { last_name: rx }, { organization: rx },
      { email: rx }, { phone: rx }, { city: rx }, { tags: rx },
    ],
  };
}

function sortString(sort: string) {
  const [key, dir] = String(sort || 'total_desc').split('_');
  const map: any = {
    name: 'last_name', total: 'recorded_total', thisYear: 'recorded_this_year',
    lastDate: 'recorded_last_date', count: 'recorded_gift_count',
  };
  const field = map[key] || 'recorded_total';
  return dir === 'asc' ? field : `-${field}`;
}

async function metricsFor(svc: any, query: any) {
  const [count, agg] = await Promise.all([
    svc.entities.Donor.count(query),
    svc.entities.Donor.aggregate({ query, sum: ['recorded_total', 'recorded_this_year'], avg: ['recorded_total'] }),
  ]);
  const row = agg?.rows?.[0] || {};
  return {
    count,
    total_recorded: Number(row.sum_recorded_total) || 0,
    this_year_recorded: Number(row.sum_recorded_this_year) || 0,
    average_recorded: Number(row.avg_recorded_total) || 0,
  };
}

async function groupQuery(svc: any, group: any) {
  if (group.system) {
    const cond = systemGroupCondition(group.key);
    if (cond) return activeOnly(cond);
    if (group.key === 'outstanding_followups') {
      const ids = await resolveSpecialConditionIds(svc, [{ field: 'open_task_count', operator: 'gte', value: '1' }]);
      return activeOnly(ids && ids.size ? { id: { $in: [...ids] } } : impossibleQuery());
    }
    return activeOnly(impossibleQuery());
  }
  if (group.group_type === 'manual') {
    const members = await loadAllPages(svc, 'DonorGroupMember', { group_id: group.id }, '-created_date', 500);
    const ids = members.map((m: any) => m.donor_id).filter(Boolean);
    return activeOnly(ids.length ? { id: { $in: ids } } : impossibleQuery());
  }
  const built = buildCriteriaCondition(group.criteria);
  let query = built.query || {};
  if (built.special?.length) {
    const ids = await resolveSpecialConditionIds(svc, built.special);
    if (!ids || ids.size === 0) return activeOnly(impossibleQuery());
    query = andQuery(query, { id: { $in: [...ids] } });
  }
  return activeOnly(query && Object.keys(query).length ? query : {});
}

function serializeGroup(group: any, metrics: any) {
  return {
    id: group.id || `system:${group.key}`,
    key: group.key || group.id,
    name: group.name,
    description: group.description || '',
    type: group.system ? 'system' : group.group_type,
    group_type: group.system ? 'system' : group.group_type,
    is_system: !!group.system,
    can_delete: !group.system,
    criteria: group.criteria || null,
    criteria_summary: group.criteria_summary || '',
    is_active: group.is_active !== false,
    ...metrics,
  };
}

async function resolveGroup(svc: any, groupId: string) {
  if (String(groupId).startsWith('system:')) {
    const key = String(groupId).slice(7);
    const def = SYSTEM_GROUPS.find((g: any) => g.key === key);
    return def ? { ...def, system: true, id: `system:${key}` } : null;
  }
  if (!validId(groupId)) return null;
  const group = await svc.entities.DonorGroup.get(groupId).catch(() => null);
  return group ? { ...group, system: false } : null;
}

async function listGroups(svc: any) {
  const [custom, cfgRaw] = await Promise.all([
    loadAllPages(svc, 'DonorGroup', {}, '-created_date', 500),
    svc.entities.DonorIntelligenceConfig.list().catch(() => []),
  ]);
  const cfg = normalizeDonorIntelligenceConfig(pageItems(cfgRaw)[0] || {});
  const systemResults = await Promise.all(SYSTEM_GROUPS.map(async (g: any) => {
    const query = await groupQuery(svc, { ...g, system: true });
    const metrics = await metricsFor(svc, query);
    return serializeGroup({ ...g, system: true }, metrics);
  }));
  const customResults = await Promise.all(custom.map(async (g: any) => {
    const query = await groupQuery(svc, g);
    const metrics = await metricsFor(svc, query);
    return serializeGroup(g, metrics);
  }));
  return { system: systemResults, custom: customResults, criteria_fields: CRITERIA_FIELDS, config_version: cfg.version };
}

async function groupMembership(svc: any, body: any) {
  const group = await resolveGroup(svc, clean(body?.group_id, 120));
  if (!group) return { error: 'This donor group could not be found.', status: 404 };
  const query = await groupQuery(svc, group);
  const search = clean(body?.search, 200);
  const searchCond = searchCondition(search);
  const pageQuery = searchCond ? andQuery(query, searchCond) : query;
  const limit = Math.max(1, Math.min(200, Number(body?.limit) || 50));
  const cursor = clean(body?.cursor, 500) || undefined;
  const sort = sortString(body?.sort || 'total_desc');
  const [metrics, total, page] = await Promise.all([
    metricsFor(svc, query),
    svc.entities.Donor.count(pageQuery),
    svc.entities.Donor.filter(pageQuery, { sort, limit, ...(cursor ? { cursor } : {}) }),
  ]);
  return {
    group: serializeGroup(group, metrics),
    members: pageItems(page),
    total,
    next_cursor: page?.next_cursor || null,
    has_more: !!page?.has_more,
  };
}

async function membershipsForDonor(svc: any, donorId: string) {
  if (!validId(donorId)) return [];
  const [custom] = await Promise.all([loadAllPages(svc, 'DonorGroup', {}, '-created_date', 500)]);
  const results: any[] = [];
  for (const g of SYSTEM_GROUPS) {
    const cond = systemGroupCondition(g.key);
    let match = false;
    if (cond) match = (await svc.entities.Donor.count({ $and: [{ id: donorId }, cond] })) > 0;
    else if (g.key === 'outstanding_followups') {
      const ids = await resolveSpecialConditionIds(svc, [{ field: 'open_task_count', operator: 'gte', value: '1' }]);
      match = !!ids?.has(donorId);
    }
    if (match) results.push({ id: `system:${g.key}`, key: g.key, name: g.name, type: 'system', group_type: 'system' });
  }
  for (const g of custom) {
    const query = await groupQuery(svc, g);
    const match = (await svc.entities.Donor.count({ $and: [{ id: donorId }, query] })) > 0;
    if (match) results.push({ id: g.id, key: g.id, name: g.name, type: g.group_type, group_type: g.group_type });
  }
  return results;
}

async function duplicateGroup(svc: any, body: any, userName: string) {
  const source = await resolveGroup(svc, clean(body?.group_id, 120));
  if (!source) return { error: 'This donor group could not be found.', status: 404 };
  if (source.system) return { error: 'System groups cannot be duplicated. Create a custom group instead.', status: 400 };
  const name = clean(body?.name, 160) || `${source.name} copy`;
  const criteria = source.group_type === 'dynamic' ? normalizeCriteria(source.criteria) : { match: 'all', conditions: [] };
  const created = await svc.entities.DonorGroup.create({
    name,
    description: source.description || '',
    group_type: source.group_type,
    criteria,
    criteria_summary: source.group_type === 'dynamic' ? describeCriteria(criteria) : '',
    is_active: true,
    created_by_name: userName,
  });
  if (source.group_type === 'manual') {
    const members = await loadAllPages(svc, 'DonorGroupMember', { group_id: source.id }, '-created_date', 500);
    if (members.length) {
      await svc.entities.DonorGroupMember.bulkCreate(members.map((m: any) => ({
        group_id: created.id,
        donor_id: m.donor_id,
        donor_name: m.donor_name || '',
        added_by_name: userName,
      })));
    }
  }
  return { group: created };
}

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    if (!isDonorAdmin(user) && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to manage donor groups.' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const action = clean(body?.action, 40);
    const userName = user.full_name || user.email || '';

    if (action === 'list') {
      return Response.json(await listGroups(svc));
    }
    if (action === 'get') {
      const result = await groupMembership(svc, body);
      if (result.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'memberships') {
      return Response.json({ groups: await membershipsForDonor(svc, clean(body?.donor_id, 80)) });
    }
    if (action === 'create') {
      const name = clean(body?.name, 160);
      if (!name) return Response.json({ error: 'Add a group name.' }, { status: 400 });
      const group_type = body?.group_type === 'manual' ? 'manual' : 'dynamic';
      const criteria = group_type === 'dynamic' ? normalizeCriteria(body?.criteria) : { match: 'all', conditions: [] };
      if (group_type === 'dynamic' && !criteria.conditions.length) {
        return Response.json({ error: 'Add at least one membership criterion.' }, { status: 400 });
      }
      const created = await svc.entities.DonorGroup.create({
        name,
        description: clean(body?.description, 1000),
        group_type,
        criteria,
        criteria_summary: group_type === 'dynamic' ? describeCriteria(criteria) : '',
        is_active: true,
        created_by_name: userName,
      });
      return Response.json({ group: created });
    }
    if (action === 'update') {
      const groupId = clean(body?.group_id, 120);
      if (String(groupId).startsWith('system:')) return Response.json({ error: 'System groups are protected and cannot be edited.' }, { status: 400 });
      if (!validId(groupId)) return Response.json({ error: 'Choose a valid group.' }, { status: 400 });
      const existing = await svc.entities.DonorGroup.get(groupId).catch(() => null);
      if (!existing) return Response.json({ error: 'This donor group could not be found.' }, { status: 404 });
      const name = clean(body?.name, 160) || existing.name;
      const group_type = body?.group_type === 'manual' ? 'manual' : (body?.group_type === 'dynamic' ? 'dynamic' : existing.group_type);
      const criteria = group_type === 'dynamic' ? normalizeCriteria(body?.criteria ?? existing.criteria) : { match: 'all', conditions: [] };
      if (group_type === 'dynamic' && !criteria.conditions.length) {
        return Response.json({ error: 'Add at least one membership criterion.' }, { status: 400 });
      }
      const updated = await svc.entities.DonorGroup.update(existing.id, {
        name,
        description: clean(body?.description ?? existing.description, 1000),
        group_type,
        criteria,
        criteria_summary: group_type === 'dynamic' ? describeCriteria(criteria) : '',
        is_active: body?.is_active !== false,
      });
      return Response.json({ group: updated });
    }
    if (action === 'duplicate') {
      const result = await duplicateGroup(svc, body, userName);
      if (result.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'delete') {
      const groupId = clean(body?.group_id, 120);
      if (String(groupId).startsWith('system:')) return Response.json({ error: 'System groups are protected and cannot be deleted.' }, { status: 400 });
      if (!validId(groupId)) return Response.json({ error: 'Choose a valid group.' }, { status: 400 });
      const existing = await svc.entities.DonorGroup.get(groupId).catch(() => null);
      if (!existing) return Response.json({ error: 'This donor group could not be found.' }, { status: 404 });
      await svc.entities.DonorGroupMember.deleteMany({ group_id: existing.id });
      await svc.entities.DonorGroup.delete(existing.id);
      return Response.json({ ok: true });
    }
    if (action === 'addMembers') {
      const groupId = clean(body?.group_id, 120);
      const group = await svc.entities.DonorGroup.get(groupId).catch(() => null);
      if (!group) return Response.json({ error: 'This donor group could not be found.' }, { status: 404 });
      if (group.group_type !== 'manual') return Response.json({ error: 'Membership can only be added directly to a manual group.' }, { status: 400 });
      const rawIds = Array.isArray(body?.donor_ids) ? body.donor_ids.filter(validId).map((id: string) => id.trim()) : [];
      if (!rawIds.length) return Response.json({ error: 'Choose at least one donor.' }, { status: 400 });
      const unique = Array.from(new Set(rawIds));
      const existing = await loadAllPages(svc, 'DonorGroupMember', { group_id: groupId, donor_id: { $in: unique } }, '-created_date', 500);
      const have = new Set(existing.map((m: any) => m.donor_id));
      const missing = unique.filter((id) => !have.has(id));
      if (missing.length) {
        const donors = await loadAllPages(svc, 'Donor', { id: { $in: missing } }, '-created_date', 500);
        const names = new Map(donors.map((d: any) => [d.id, [d.first_name, d.last_name].filter(Boolean).join(' ') || d.organization || '']));
        await svc.entities.DonorGroupMember.bulkCreate(missing.map((id) => ({
          group_id: groupId,
          donor_id: id,
          donor_name: names.get(id) || '',
          added_by_name: userName,
        })));
      }
      return Response.json({ ok: true, added: missing.length });
    }
    if (action === 'removeMembers') {
      const groupId = clean(body?.group_id, 120);
      const group = await svc.entities.DonorGroup.get(groupId).catch(() => null);
      if (!group) return Response.json({ error: 'This donor group could not be found.' }, { status: 404 });
      if (group.group_type !== 'manual') return Response.json({ error: 'Membership can only be removed directly from a manual group.' }, { status: 400 });
      const rawIds = Array.isArray(body?.donor_ids) ? body.donor_ids.filter(validId).map((id: string) => id.trim()) : [];
      if (!rawIds.length) return Response.json({ error: 'Choose at least one donor.' }, { status: 400 });
      await svc.entities.DonorGroupMember.deleteMany({ group_id: groupId, donor_id: { $in: Array.from(new Set(rawIds)) } });
      return Response.json({ ok: true });
    }
    return Response.json({ error: 'Choose a donor group action.' }, { status: 400 });
  } catch (error) {
    console.log('donorGroups failed:', error?.message || error);
    return Response.json({ error: 'The donor group operation could not be completed.' }, { status: 500 });
  }
}