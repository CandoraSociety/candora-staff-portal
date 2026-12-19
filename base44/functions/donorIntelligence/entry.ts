import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE, logSyncIssue } from '../../shared/donorAccess.ts';
import {
  DEFAULT_DONOR_INTELLIGENCE_CONFIG,
  RULE_DEFINITIONS,
  SYSTEM_GROUPS,
  addDays,
  normalizeDonorIntelligenceConfig,
} from '../../shared/donorIntelligenceConfig.ts';
import { CRITERIA_FIELDS, loadAllPages } from '../../shared/donorGroups.ts';
import { recalcDonorSummaries } from '../../shared/donorSummary.ts';
import {
  generateRecommendationsForAllDonors,
  generateRecommendationsForDonors,
  saveConfig,
} from '../../shared/donorRecommendations.ts';
import { clean, validId, pageItems, chunkArray, orgTodayString } from '../../shared/donorHelpers.ts';

async function currentConfig(svc: any) {
  const list = pageItems(await svc.entities.DonorIntelligenceConfig.list().catch(() => []));
  return normalizeDonorIntelligenceConfig(list[0] || {});
}

async function recalcAll(svc: any, config: any) {
  const donors = await loadAllPages(svc, 'Donor', {}, '-created_date', 500);
  let updated = 0;
  for (const part of chunkArray(donors.map((d: any) => d.id), 100)) {
    try {
      updated += await recalcDonorSummaries(svc.entities, part, { config });
    } catch (e) {
      for (const id of part.slice(0, 50)) {
        await logSyncIssue(svc, {
          donor_id: id,
          issue_type: 'recalc_failed',
          details: `Intelligence refresh failed: ${String(e?.message || e).slice(0, 200)}`,
        });
      }
      throw e;
    }
  }
  return { donors: donors.length, updated };
}

async function countActiveFollowups(svc: any, today: string, soon: string, activeCondition: any) {
  const [tasks, recommendations] = await Promise.all([
    loadAllPages(svc, 'DonorTask', { status: 'open' }, '-due_date', 500),
    loadAllPages(svc, 'DonorRecommendation', { status: 'open' }, '-generated_at', 500),
  ]);
  const donorIds = Array.from(new Set([...tasks, ...recommendations].map((row: any) => row.donor_id).filter(Boolean)));
  const activeIds = new Set<string>();
  for (const part of chunkArray(donorIds, 100)) {
    const page = await svc.entities.Donor.filter({ $and: [activeCondition, { id: { $in: part } }] }, { limit: 500 });
    for (const donor of pageItems(page)) activeIds.add(donor.id);
  }
  const activeTasks = tasks.filter((task: any) => activeIds.has(task.donor_id));
  const activeRecs = recommendations.filter((rec: any) => activeIds.has(rec.donor_id));
  return {
    openRecommendations: activeRecs.length,
    highPriorityRecommendations: activeRecs.filter((rec: any) => rec.priority === 'high').length,
    openTasks: activeTasks.length,
    overdueTasks: activeTasks.filter((task: any) => task.due_date && task.due_date < today).length,
    upcomingTasks: activeTasks.filter((task: any) => task.due_date && task.due_date >= today && task.due_date <= soon).length,
  };
}

async function overview(svc: any, config: any) {
  const today = orgTodayString();
  const soon = addDays(today, 14);
  const weekAgo = addDays(today, -30);
  const quarterAgo = addDays(today, -90);
  const activeCondition = { $or: [{ archived: { $exists: false } }, { archived: { $ne: true } }] };
  const [
    total,
    typeCounts,
    recentNotes,
    lifecycle,
    characteristics,
    trends,
    retention,
    stewardshipAttention,
    recentActivity,
    newDonors,
    resumedDonors,
    recurringDonors,
    totalGivingAgg,
  ] = await Promise.all([
    svc.entities.Donor.count(activeCondition),
    Promise.all(['individual', 'corporate', 'foundation', 'government', 'other'].map(async (key) => ({ key, count: await svc.entities.Donor.count({ $and: [activeCondition, { donor_type: key }] }) }))),
    svc.entities.DonorNote.filter({}, { sort: '-created_date', limit: 5 }),
    Promise.all(['prospect', 'new', 'active', 'lapsed', 'inactive'].map(async (key) => ({ key, count: await svc.entities.Donor.count({ $and: [activeCondition, { lifecycle_status: key }] }) }))),
    Promise.all(['first_time', 'returning', 'recurring', 'major', 'historical', 'needs_review'].map(async (key) => ({ key, count: await svc.entities.Donor.count({ $and: [activeCondition, { giving_characteristics: key }] }) }))),
    Promise.all(['increasing', 'declining', 'stable', 'insufficient_data'].map(async (key) => ({ key, count: await svc.entities.Donor.count({ $and: [activeCondition, { giving_trend: key }] }) }))),
    Promise.all(['approaching_lapse', 'recently_lapsed', 'interrupted_recurring', 'declining_giving', 'resumed_giving', 'first_gift_not_repeated'].map(async (key) => ({ key, count: await svc.entities.Donor.count({ $and: [activeCondition, { retention_signals: key }] }) }))),
    svc.entities.Donor.count({ $and: [activeCondition, { stewardship_attention: true }] }),
    svc.entities.Donation.filter({
      status: 'received',
      donation_type: { $nin: ['in_kind', 'pledge'] },
    }, { sort: '-donation_date', limit: 8 }),
    svc.entities.Donor.filter({ $and: [activeCondition, { lifecycle_status: 'new' }] }, { sort: '-recorded_first_date', limit: 5 }),
    svc.entities.Donor.filter({ $and: [activeCondition, { retention_signals: 'resumed_giving' }] }, { sort: '-resumed_giving_date', limit: 5 }),
    svc.entities.Donor.filter({ $and: [activeCondition, { giving_characteristics: 'recurring', recorded_last_date: { $gte: weekAgo } }] }, { sort: '-recorded_last_date', limit: 5 }),
    svc.entities.Donor.aggregate({ query: activeCondition, sum: ['recorded_total'] }),
  ]);
  const { openRecommendations, highPriorityRecommendations, openTasks, overdueTasks, upcomingTasks } = await countActiveFollowups(svc, today, soon, activeCondition);

  const typeMap = typeCounts.reduce((acc: any, row: any) => { acc[row.key] = row.count; return acc; }, {});
  const lifecycleMap = lifecycle.reduce((acc: any, row: any) => { acc[row.key] = row.count; return acc; }, {});
  const characteristicMap = characteristics.reduce((acc: any, row: any) => { acc[row.key] = row.count; return acc; }, {});
  const trendMap = trends.reduce((acc: any, row: any) => { acc[row.key] = row.count; return acc; }, {});
  const retentionMap = retention.reduce((acc: any, row: any) => { acc[row.key] = row.count; return acc; }, {});

  const givingPopulation = (lifecycleMap.active || 0) + (lifecycleMap.lapsed || 0) + (lifecycleMap.inactive || 0);
  const retentionRate = givingPopulation > 0 ? ((lifecycleMap.active || 0) / givingPopulation) * 100 : null;
  const reactivationDenominator = (retentionMap.resumed_giving || 0) + (lifecycleMap.lapsed || 0) + (lifecycleMap.inactive || 0);
  const reactivationRate = reactivationDenominator > 0 ? ((retentionMap.resumed_giving || 0) / reactivationDenominator) * 100 : null;

  const [giftDonors, repeatDonors] = await Promise.all([
    svc.entities.Donor.count({ $and: [activeCondition, { recorded_gift_count: { $gte: 1 } }] }),
    svc.entities.Donor.count({ $and: [activeCondition, { recorded_gift_count: { $gte: 2 } }] }),
  ]);
  const firstTimeConversionRate = giftDonors > 0 ? (repeatDonors / giftDonors) * 100 : null;

  const recentGroupChanges: any[] = [];
  for (const d of pageItems(newDonors)) {
    recentGroupChanges.push({
      type: 'new_donor', donor_id: d.id, donor_name: [d.first_name, d.last_name].filter(Boolean).join(' ') || d.organization || 'Donor',
      date: d.recorded_first_date || d.created_date, label: 'Entered New donors',
    });
  }
  for (const d of pageItems(resumedDonors)) {
    recentGroupChanges.push({
      type: 'resumed_giving', donor_id: d.id, donor_name: [d.first_name, d.last_name].filter(Boolean).join(' ') || d.organization || 'Donor',
      date: d.resumed_giving_date || d.recorded_last_date, label: 'Resumed giving',
    });
  }
  for (const d of pageItems(recurringDonors)) {
    recentGroupChanges.push({
      type: 'recurring_donor', donor_id: d.id, donor_name: [d.first_name, d.last_name].filter(Boolean).join(' ') || d.organization || 'Donor',
      date: d.recorded_last_date, label: 'Active recurring donor',
    });
  }
  recentGroupChanges.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const totalGivingRow = totalGivingAgg?.rows?.[0] || {};

  return {
    generated_at: new Date().toISOString(),
    today,
    config_version: config.version,
    total,
    total_recorded_giving: Number(totalGivingRow.sum_recorded_total) || 0,
    donor_types: typeMap,
    lifecycle: lifecycleMap,
    characteristics: characteristicMap,
    trends: trendMap,
    retention: retentionMap,
    stewardship_attention: stewardshipAttention,
    open_recommendations: openRecommendations,
    high_priority_recommendations: highPriorityRecommendations,
    open_tasks: openTasks,
    overdue_tasks: overdueTasks,
    upcoming_tasks: upcomingTasks,
    recent_activity: pageItems(recentActivity).map((g: any) => ({
      id: g.id, donor_id: g.donor_id, donor_name: g.donor_name || 'Donor', amount: Number(g.amount) || 0,
      donation_date: g.donation_date, campaign_name: g.campaign_name || 'General giving', donation_type: g.donation_type,
    })),
    recent_group_changes: recentGroupChanges.slice(0, 10),
    recent_notes: pageItems(recentNotes).map((n: any) => ({
      id: n.id, donor_id: n.donor_id, subject: n.subject || '', note_type: n.note_type || 'general',
      body: n.body || '', author_name: n.author_name || 'Staff', created_date: n.created_date || '',
    })),
    metrics: {
      retention_rate: retentionRate,
      retention_definition: 'Active lifecycle donors divided by donors in the active, lapsed or inactive lifecycle stages. New donors are reported separately.',
      reactivation_rate: reactivationRate,
      reactivation_definition: 'Recently resumed donors divided by recently resumed donors plus currently lapsed and inactive giving donors.',
      first_time_conversion_rate: firstTimeConversionRate,
      first_time_conversion_definition: 'Donors with at least two recorded gifts divided by donors with at least one recorded gift.',
      first_time_conversion_numerator: repeatDonors,
      first_time_conversion_denominator: giftDonors,
    },
    data_limitations: [
      'Historical imported giving is never combined with recorded gift totals.',
      'Giving trends compare the current year to date with the same period last year, not an entire prior year.',
      'Retention and conversion rates are descriptive and based on recorded giving only.',
      'Stewardship recommendations do not assume a donor has not been thanked when communication records are unavailable.',
    ],
  };
}

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    if (!isDonorAdmin(user) && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to use donor intelligence.' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const action = clean(body?.action, 40);
    const userName = user.full_name || user.email || '';
    const cfg = await currentConfig(svc);

    if (action === 'getConfig') {
      return Response.json({
        config: cfg,
        defaults: DEFAULT_DONOR_INTELLIGENCE_CONFIG,
        rule_definitions: RULE_DEFINITIONS,
        system_groups: SYSTEM_GROUPS,
        criteria_fields: CRITERIA_FIELDS,
      });
    }
    if (action === 'updateConfig') {
      const incoming = body?.config || {};
      const next = normalizeDonorIntelligenceConfig({
        ...cfg,
        ...incoming,
        version: (Number(cfg.version) || 1) + 1,
        activated_at: cfg.activated_at || new Date().toISOString(),
        initial_backfill_completed_at: cfg.initial_backfill_completed_at || '',
      });
      const saved = await saveConfig(svc, next, userName);
      let refreshed = null;
      if (body?.recalculate !== false) {
        try {
          refreshed = await recalcAll(svc, normalizeDonorIntelligenceConfig(saved));
        } catch (e) {
          console.log('donorIntelligence: config recalc failed', e?.message || e);
          return Response.json({ error: 'The configuration was saved, but donor intelligence could not be recalculated. The nightly check will repair it.' }, { status: 500 });
        }
      }
      return Response.json({ config: normalizeDonorIntelligenceConfig(saved), refreshed });
    }
    if (action === 'recalculateAll') {
      if (!isDonorAdmin(user)) return Response.json({ error: 'Only an administrator can recalculate every donor.' }, { status: 403 });
      const result = await recalcAll(svc, cfg);
      return Response.json(result);
    }
    if (action === 'generate') {
      if (body?.all === true && !isDonorAdmin(user)) {
        return Response.json({ error: 'Only an administrator can generate recommendations for every donor.' }, { status: 403 });
      }
      if (body?.donor_id !== undefined) {
        if (!validId(body.donor_id)) return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });
        const result = await generateRecommendationsForDonors(svc, [body.donor_id.trim()], {
          config: cfg,
          source: clean(body?.source, 40) || 'manual',
          userName,
          initial: body?.initial === true,
        });
        return Response.json(result);
      }
      if (body?.all === true) {
        const isInitial = body?.initial === true || !cfg.initial_backfill_completed_at;
        let recalculated = null;
        if (isInitial) {
          try {
            recalculated = await recalcAll(svc, cfg);
          } catch (e) {
            console.log('donorIntelligence: initial recalc failed', e?.message || e);
            return Response.json({ error: 'Existing donor records could not be recalculated, so the initial backfill was not started. The nightly check will retry.' }, { status: 500 });
          }
        }
        const result = await generateRecommendationsForAllDonors(svc, {
          config: cfg,
          source: clean(body?.source, 40) || (isInitial ? 'initial' : 'scheduled'),
          userName,
          initial: isInitial,
        });
        return Response.json({ ...result, recalculated });
      }
      return Response.json({ error: 'Choose a donor or request all donors.' }, { status: 400 });
    }
    if (action === 'refreshDonor') {
      if (!validId(body?.donor_id)) return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });
      const donorId = body.donor_id.trim();
      const updated = await recalcDonorSummaries(svc.entities, [donorId], { config: cfg });
      const generated = await generateRecommendationsForDonors(svc, [donorId], {
        config: cfg,
        source: clean(body?.source, 40) || 'manual',
        userName,
        initial: false,
      });
      return Response.json({ updated, ...generated });
    }
    if (action === 'overview') {
      return Response.json(await overview(svc, cfg));
    }
    return Response.json({ error: 'Choose a donor intelligence action.' }, { status: 400 });
  } catch (error) {
    console.log('donorIntelligence failed:', error?.message || error);
    return Response.json({ error: 'The donor intelligence operation could not be completed.' }, { status: 500 });
  }
}