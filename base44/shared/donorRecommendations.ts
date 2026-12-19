import {
  addDays,
  daysBetween,
  normalizeDonorIntelligenceConfig,
} from './donorIntelligenceConfig.ts';
import { loadAllPages } from './donorGroups.ts';
import { pageItems, chunkArray, orgTodayString } from './donorHelpers.ts';

const PRIORITY_BASE = { high: 300, medium: 200, low: 100 };

function ruleSetting(cfg: any, key: string) {
  return cfg.rules?.[key] || { enabled: true, auto_task_enabled: false, priority: 'medium', timeframe_days: 7, default_assignee_id: '', default_assignee_name: '' };
}

function priorityNote(priority: string, donor: any, dueDate: string, today: string, ruleKey: string) {
  const bits: string[] = [];
  bits.push(`${priority} priority from the ${ruleKey.replace(/_/g, ' ')} rule`);
  if (donor?.recorded_gift_count >= 2) bits.push('established giving relationship');
  if (Array.isArray(donor?.giving_characteristics) && donor.giving_characteristics.includes('major')) bits.push('major donor relationship');
  if (Array.isArray(donor?.retention_signals) && donor.retention_signals.length) bits.push('retention concern');
  if (dueDate && dueDate < today) bits.push('suggested date has passed');
  return bits.join('; ');
}

function scoreCandidate(candidate: any, donor: any, today: string) {
  let score = PRIORITY_BASE[candidate.priority] || 200;
  if (candidate.due_date && candidate.due_date < today) score += 120;
  else if (candidate.due_date && daysBetween(today, candidate.due_date) <= 7) score += 60;
  if (Array.isArray(donor?.giving_characteristics) && donor.giving_characteristics.includes('major')) score += 50;
  if (Array.isArray(donor?.retention_signals) && donor.retention_signals.length) score += 40;
  if (candidate.rule_key === 'acknowledge_significant_gift' || candidate.rule_key === 'thank_first_time_donor') score += 30;
  if (donor?.stewardship_attention) score += 25;
  return score;
}

function makeCandidate(donor: any, cfg: any, today: string, ruleKey: string, data: any) {
  const rule = ruleSetting(cfg, ruleKey);
  if (rule.enabled === false) return null;
  const priority = ['low', 'medium', 'high'].includes(rule.priority) ? rule.priority : (data.priority || 'medium');
  const timeframe = Number.isFinite(Number(rule.timeframe_days)) ? Number(rule.timeframe_days) : (data.timeframe_days || 7);
  const dueDate = data.due_date || addDays(today, timeframe);
  const assignedId = rule.default_assignee_id || donor?.assigned_to || cfg.default_assignee_id || '';
  const assignedName = rule.default_assignee_name || donor?.assigned_to_name || cfg.default_assignee_name || '';
  return {
    donor_id: donor.id,
    donor_name: [donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization || 'Donor',
    rule_key: ruleKey,
    title: data.title,
    reason: data.reason,
    supporting_info: data.supporting_info || '',
    evidence: data.evidence || {},
    priority,
    priority_note: priorityNote(priority, donor, dueDate, today, ruleKey),
    suggested_timeframe_days: timeframe,
    suggested_due_date: dueDate,
    assigned_to: assignedId,
    assigned_to_name: assignedName,
    dedupe_key: data.dedupe_key,
    generated_at: new Date().toISOString(),
    status: 'open',
    source: data.source || 'scheduled',
  };
}

export function buildRecommendationCandidates(donor: any, cfgInput: any, today: string, context: any = {}) {
  const cfg = normalizeDonorIntelligenceConfig(cfgInput);
  const chars = Array.isArray(donor?.giving_characteristics) ? donor.giving_characteristics : [];
  const signals = Array.isArray(donor?.retention_signals) ? donor.retention_signals : [];
  const out: any[] = [];
  const push = (ruleKey: string, data: any) => {
    const c = makeCandidate(donor, cfg, today, ruleKey, data);
    if (c) out.push(c);
  };
  const timelyDays = Math.max(1, Number(cfg.firstGiftFollowUpDays) || 30);
  const withinRecentWindow = (dateStr: string, days: number) => {
    if (!dateStr) return false;
    const age = daysBetween(dateStr, today);
    return age !== null && age >= 0 && age <= days;
  };

  if (donor.lifecycle_status === 'new' && donor.recorded_first_date) {
    const age = daysBetween(donor.recorded_first_date, today);
    if (age !== null && age >= 0 && age <= 14 && Number(donor.recorded_gift_count) > 1) {
      push('welcome_new_donor', {
        title: 'Welcome this new donor',
        reason: `The donor has ${donor.recorded_gift_count} recorded gifts since ${donor.recorded_first_date}.`,
        supporting_info: `Recorded giving: $${Number(donor.recorded_total || 0).toFixed(2)}. Most recent gift: ${donor.recorded_last_date || 'unknown date'}.`,
        evidence: { recorded_first_date: donor.recorded_first_date, recorded_gift_count: donor.recorded_gift_count },
        dedupe_key: `${donor.id}:welcome_new_donor:${donor.recorded_first_date}`,
      });
    }
  }

  if (chars.includes('first_time') && withinRecentWindow(donor.recorded_first_date, timelyDays)) {
    if (donor.first_significant_gift) {
      push('acknowledge_significant_gift', {
        title: 'Acknowledge this first significant gift',
        reason: `The donor's first recorded gift of $${Number(donor.recorded_largest || 0).toFixed(2)} meets the significant-gift threshold.`,
        supporting_info: `First recorded gift date: ${donor.recorded_first_date}.`,
        evidence: { first_gift: true, amount: donor.recorded_largest, date: donor.recorded_first_date },
        dedupe_key: `${donor.id}:acknowledge_significant_gift:${donor.recorded_first_date}:${donor.recorded_largest}`,
      });
    } else {
      push('thank_first_time_donor', {
        title: 'Personally thank this first-time donor',
        reason: `This is the donor's first recorded gift, dated ${donor.recorded_first_date}.`,
        supporting_info: `Recorded gift: $${Number(donor.recorded_largest || 0).toFixed(2)}.`,
        evidence: { first_gift: true, amount: donor.recorded_largest, date: donor.recorded_first_date },
        dedupe_key: `${donor.id}:thank_first_time_donor:${donor.recorded_first_date}`,
      });
    }
  }

  if (donor.unusual_gift && withinRecentWindow(donor.recorded_last_date, timelyDays)) {
    push('acknowledge_significant_gift', {
      title: 'Acknowledge a significant donation',
      reason: donor.unusual_gift_note || 'The most recent recorded gift is unusually large relative to the donor\'s previous giving.',
      supporting_info: `Most recent gift date: ${donor.recorded_last_date}. Amount: $${Number(donor.recorded_last_amount || 0).toFixed(2)}.`,
      evidence: { amount: donor.recorded_last_amount, date: donor.recorded_last_date, unusual_gift: true },
      dedupe_key: `${donor.id}:acknowledge_significant_gift:${donor.recorded_last_gift_id || donor.recorded_last_date}:${donor.recorded_last_amount}`,
    });
  }

  if (donor.next_giving_anniversary && Number(donor.giving_anniversary_years) > 0) {
    const days = daysBetween(today, donor.next_giving_anniversary);
    const years = Number(donor.giving_anniversary_years);
    const meaningful = years === 1 || years === 2 || years === 5 || years === 10 || years === 15 || years === 20 || years === 25 || years === 30 || years === 40 || years === 50 || years % 5 === 0;
    if (meaningful && days !== null && days >= 0 && days <= cfg.milestoneLookaheadDays) {
      push('recognize_giving_milestone', {
        title: `Recognize ${years} year${years === 1 ? '' : 's'} of giving`,
        reason: `The donor's first recorded gift was ${donor.recorded_first_date}, with a giving anniversary on ${donor.next_giving_anniversary}.`,
        supporting_info: `This is a ${years}-year giving anniversary.`,
        evidence: { first_date: donor.recorded_first_date, anniversary: donor.next_giving_anniversary, years },
        dedupe_key: `${donor.id}:recognize_giving_milestone:${donor.next_giving_anniversary}:${years}`,
      });
    }
  }

  if (donor.lifecycle_status === 'prospect') {
    const created = String(donor.created_date || '').slice(0, 10);
    const age = created ? daysBetween(created, today) : null;
    const imported = !!(donor.imported_at || donor.imported_source || Number(donor.imported_total) > 0);
    const newlyAdded = !imported && age !== null && age >= 0 && age <= cfg.prospectFollowUpDays;
    if (donor.assigned_to || newlyAdded) {
      push('follow_up_prospect', {
        title: 'Follow up with this prospective donor',
        reason: donor.assigned_to
          ? 'The prospect has an assigned staff relationship and no recorded or historical giving yet.'
          : `The prospect was added recently (${created}) and has no recorded or historical giving yet.`,
        supporting_info: donor.assigned_to_name ? `Assigned to ${donor.assigned_to_name}.` : 'No assigned staff member.',
        evidence: { assigned_to: donor.assigned_to || '', needs_review: !!donor.needs_review, created_date: created },
        dedupe_key: `${donor.id}:follow_up_prospect:${created || donor.id}`,
      });
    }
  }

  if (signals.includes('approaching_lapse')) {
    push('reconnect_approaching_lapse', {
      title: 'Reconnect with this donor approaching lapse',
      reason: donor.retention_note || `The donor is approaching the expected lapse point on ${donor.lapse_risk_date}.`,
      supporting_info: `Most recent recorded gift: ${donor.recorded_last_date || 'none'}. Expected cadence: ${donor.expected_cadence || 'unknown'}.`,
      evidence: { lapse_risk_date: donor.lapse_risk_date, expected_cadence: donor.expected_cadence, last_date: donor.recorded_last_date },
      dedupe_key: `${donor.id}:reconnect_approaching_lapse:${donor.lapse_risk_date}`,
    });
  }

  if (signals.includes('recently_lapsed')) {
    push('reengage_recently_lapsed', {
      title: 'Re-engage this recently lapsed donor',
      reason: donor.retention_note || 'The donor recently crossed the active-giving window.',
      supporting_info: `Most recent recorded gift: ${donor.recorded_last_date || 'none'}. Lifetime recorded giving: $${Number(donor.recorded_total || 0).toFixed(2)}.`,
      evidence: { last_date: donor.recorded_last_date, lapse_risk_date: donor.lapse_risk_date },
      dedupe_key: `${donor.id}:reengage_recently_lapsed:${donor.lapse_risk_date || donor.recorded_last_date}`,
    });
  }

  if (signals.includes('resumed_giving')) {
    push('acknowledge_resumed_giving', {
      title: 'Acknowledge this donor who resumed giving',
      reason: `The donor made a new recorded gift on ${donor.resumed_giving_date || donor.recorded_last_date} after a long gap.`,
      supporting_info: `Most recent recorded gift: $${Number(donor.recorded_last_amount || 0).toFixed(2)}.`,
      evidence: { resumed_giving_date: donor.resumed_giving_date, amount: donor.recorded_last_amount },
      dedupe_key: `${donor.id}:acknowledge_resumed_giving:${donor.resumed_giving_date || donor.recorded_last_date}`,
    });
  }

  if (chars.includes('recurring') && donor.lifecycle_status === 'active') {
    push('recognize_recurring_donor', {
      title: 'Recognize this recurring donor',
      reason: donor.recurring_arrangement_note || donor.recorded_recurring_gift_note || donor.regular_giving_pattern_note || 'The donor has an established recurring giving pattern.',
      supporting_info: `Expected cadence: ${donor.expected_cadence || 'unknown'}. Most recent recorded gift: ${donor.recorded_last_date || 'none'}.`,
      evidence: { cadence: donor.expected_cadence, last_date: donor.recorded_last_date },
      dedupe_key: `${donor.id}:recognize_recurring_donor:${donor.expected_cadence || 'recurring'}`,
    });
  }

  if (['active', 'new'].includes(donor.lifecycle_status) && (donor.giving_trend === 'declining' || donor.giving_trend === 'increasing' || donor.giving_frequency_trend === 'decreased' || donor.giving_frequency_trend === 'increased')) {
    const bits: string[] = [];
    if (donor.giving_trend === 'declining' || donor.giving_trend === 'increasing') bits.push(donor.giving_trend_note);
    if (donor.giving_frequency_trend === 'decreased' || donor.giving_frequency_trend === 'increased') bits.push(donor.giving_frequency_note);
    push('follow_up_pattern_change', {
      title: donor.giving_trend === 'declining' || donor.giving_frequency_trend === 'decreased'
        ? 'Follow up on a decline in giving'
        : 'Follow up on a change in giving',
      reason: bits.filter(Boolean).join(' '),
      supporting_info: donor.giving_trend_period_note || '',
      evidence: { giving_trend: donor.giving_trend, giving_frequency_trend: donor.giving_frequency_trend },
      dedupe_key: `${donor.id}:follow_up_pattern_change:${donor.giving_trend}:${donor.giving_frequency_trend}:${donor.recorded_year || today.slice(0, 4)}`,
    });
  }

  if (chars.includes('major') && ['active', 'new'].includes(donor.lifecycle_status)) {
    push('develop_major_donor', {
      title: 'Develop this major donor relationship',
      reason: `The donor meets the major-donor threshold (largest gift $${Number(donor.recorded_largest || 0).toFixed(2)}, lifetime $${Number(donor.recorded_total || 0).toFixed(2)}).`,
      supporting_info: `Most recent recorded gift: ${donor.recorded_last_date || 'none'}.`,
      evidence: { recorded_largest: donor.recorded_largest, recorded_total: donor.recorded_total },
      dedupe_key: `${donor.id}:develop_major_donor`,
    });
  }

  const interests = Array.isArray(context.interests) ? context.interests.slice(0, 2) : [];
  if (interests.length && ['active', 'new'].includes(donor.lifecycle_status)) {
    for (const interest of interests) {
      push('share_interest_information', {
        title: `Share information about ${interest.name}`,
        reason: `The donor has a recorded interest in ${interest.name}.`,
        supporting_info: interest.notes || `Interest type: ${(interest.interest_type || 'other').replace(/_/g, ' ')}.`,
        evidence: { interest_id: interest.id || '', interest_name: interest.name, interest_type: interest.interest_type || 'other' },
        dedupe_key: `${donor.id}:share_interest_information:${interest.id || interest.name}`,
      });
    }
  }

  return out.sort((a, b) => scoreCandidate(b, donor, today) - scoreCandidate(a, donor, today));
}

async function loadConfig(svc: any, provided?: any) {
  if (provided) return normalizeDonorIntelligenceConfig(provided);
  try {
    const list = pageItems(await svc.entities.DonorIntelligenceConfig.list());
    return normalizeDonorIntelligenceConfig(list[0] || {});
  } catch (_e) {
    return normalizeDonorIntelligenceConfig({});
  }
}

async function loadDonors(svc: any, ids: string[]) {
  const out: any[] = [];
  const unique = Array.from(new Set(ids.filter(Boolean)));
  for (const part of chunkArray(unique, 100)) {
    const page = await svc.entities.Donor.filter({ id: { $in: part } }, { limit: 500 });
    out.push(...pageItems(page));
  }
  return out;
}

async function loadInterests(svc: any, donorIds: string[]) {
  const map = new Map<string, any[]>();
  const unique = Array.from(new Set(donorIds.filter(Boolean)));
  for (const part of chunkArray(unique, 100)) {
    const rows = await loadAllPages(svc, 'DonorInterest', { donor_id: { $in: part }, source: 'recorded' }, '-created_date', 500);
    for (const row of rows) {
      const list = map.get(row.donor_id) || [];
      list.push(row);
      map.set(row.donor_id, list);
    }
  }
  return map;
}

async function loadCommunications(svc: any, donorIds: string[]) {
  const map = new Map<string, any[]>();
  const unique = Array.from(new Set(donorIds.filter(Boolean)));
  for (const part of chunkArray(unique, 100)) {
    const rows = await loadAllPages(svc, 'DonorCommunication', { donor_id: { $in: part } }, '-sent_at', 500);
    for (const row of rows) {
      const list = map.get(row.donor_id) || [];
      list.push(row);
      map.set(row.donor_id, list);
    }
  }
  return map;
}

function communicationDate(row: any) {
  return String(row?.sent_at || row?.created_date || '').slice(0, 10);
}

function isDeliveredCommunication(row: any) {
  if (!row) return false;
  return ['sent', 'delivered', 'submitted'].includes(row.status);
}

function isMeaningfulCommunication(row: any) {
  return isDeliveredCommunication(row) && row.message_type !== 'bulk';
}

const BULK_GENERAL_ACK_RULES = [
  'welcome_new_donor',
  'acknowledge_significant_gift',
  'acknowledge_resumed_giving',
  'recognize_recurring_donor',
];

const BULK_RULE_TEMPLATES: Record<string, string[]> = {
  welcome_new_donor: ['first_time_appreciation', 'donation_thank_you'],
  acknowledge_significant_gift: ['donation_thank_you'],
  acknowledge_resumed_giving: ['donation_thank_you'],
  recognize_recurring_donor: ['recurring_appreciation'],
};

function bulkSatisfiesCandidate(row: any, candidate: any, donor: any) {
  if (!isDeliveredCommunication(row)) return false;
  if (row.message_type !== 'bulk') return false;
  if (row.purpose !== 'relationship_stewardship') return false;
  const allowedTemplates = BULK_RULE_TEMPLATES[candidate.rule_key] || [];
  if (!allowedTemplates.includes(row.template_key)) return false;

  const activityDate = candidate.rule_key === 'welcome_new_donor'
    ? String(donor?.recorded_first_date || '').slice(0, 10)
    : candidate.rule_key === 'acknowledge_resumed_giving'
      ? String(donor?.resumed_giving_date || donor?.recorded_last_date || '').slice(0, 10)
      : String(candidate.evidence?.date || donor?.recorded_last_date || '').slice(0, 10);
  if (!activityDate) return false;

  const relatedDate = String(row.related_gift_date || '').slice(0, 10);
  if (relatedDate && relatedDate === activityDate) return true;

  const sentDate = communicationDate(row);
  if (!sentDate || sentDate < activityDate) return false;
  const age = daysBetween(activityDate, sentDate);
  return age !== null && age >= 0 && age <= 30;
}

function suppressCandidateByCommunication(candidate: any, donor: any, comms: any[], today: string) {
  const meaningful = (comms || []).filter(isMeaningfulCommunication);
  const rule = candidate.rule_key;
  if (meaningful.length) {
    if (['thank_first_time_donor', 'acknowledge_significant_gift', 'acknowledge_resumed_giving'].includes(rule)) {
      const matched = meaningful.some((c) => {
        if (c.related_gift_id && donor.recorded_last_gift_id && c.related_gift_id === donor.recorded_last_gift_id) return true;
        if (c.related_gift_date && donor.recorded_last_date && String(c.related_gift_date).slice(0, 10) === String(donor.recorded_last_date).slice(0, 10)) return true;
        return false;
      });
      if (matched) return true;
    }
    if (rule === 'welcome_new_donor') {
      const matched = meaningful.some((c) => {
        const d = communicationDate(c);
        return !!d && !!donor.recorded_first_date && d >= String(donor.recorded_first_date).slice(0, 10);
      });
      if (matched) return true;
    }
    if (rule === 'follow_up_prospect') {
      const created = String(donor.created_date || '').slice(0, 10);
      const matched = meaningful.some((c) => {
        const d = communicationDate(c);
        return !!d && !!created && d >= created;
      });
      if (matched) return true;
    }
    if (['reconnect_approaching_lapse', 'reengage_recently_lapsed', 'follow_up_pattern_change'].includes(rule)) {
      const latest = meaningful.map(communicationDate).filter(Boolean).sort().pop();
      if (latest) {
        const age = daysBetween(latest, today);
        if (age !== null && age >= 0 && age <= 14) return true;
      }
    }
  }

  if (!BULK_GENERAL_ACK_RULES.includes(rule)) return false;
  const bulkStewardship = (comms || []).filter((c) => c.message_type === 'bulk' && isDeliveredCommunication(c));
  return bulkStewardship.some((c) => bulkSatisfiesCandidate(c, candidate, donor));
}

async function loadExisting(svc: any, donorIds: string[]) {
  const recs: any[] = [];
  const tasks: any[] = [];
  const unique = Array.from(new Set(donorIds.filter(Boolean)));
  for (const part of chunkArray(unique, 100)) {
    recs.push(...await loadAllPages(svc, 'DonorRecommendation', { donor_id: { $in: part } }, '-generated_at', 500));
    tasks.push(...await loadAllPages(svc, 'DonorTask', { donor_id: { $in: part } }, '-created_date', 500));
  }
  return { recs, tasks };
}

function createAutoTaskPayload(candidate: any, recommendation: any, donor: any, userName: string) {
  return {
    donor_id: candidate.donor_id,
    donor_name: candidate.donor_name,
    title: candidate.title,
    description: candidate.reason,
    assigned_to: candidate.assigned_to || '',
    assigned_to_name: candidate.assigned_to_name || '',
    due_date: candidate.suggested_due_date || '',
    priority: candidate.priority || 'medium',
    status: 'open',
    notes: candidate.supporting_info || '',
    source: 'automation',
    recommendation_id: recommendation.id,
    rule_key: candidate.rule_key,
    created_by_name: userName || 'Donor intelligence automation',
  };
}

export async function generateRecommendationsForDonors(svc: any, donorIds: string[], opts: any = {}) {
  const ids = Array.from(new Set((donorIds || []).filter(Boolean)));
  if (!ids.length) return { generated: 0, tasks_created: 0, initial: false, candidates_considered: 0 };
  const cfg = await loadConfig(svc, opts.config);
  const today = opts.today || orgTodayString();
  const initial = opts.initial === true;
  const source = opts.source || (initial ? 'initial' : 'scheduled');
  const userName = opts.userName || 'Donor intelligence automation';
  const donors = await loadDonors(svc, ids);
  const interests = await loadInterests(svc, donors.map((d) => d.id));
  const communications = await loadCommunications(svc, donors.map((d) => d.id));
  const existing = await loadExisting(svc, donors.map((d) => d.id));
  const recsByDonor = new Map<string, any[]>();
  const tasksByDonor = new Map<string, any[]>();
  for (const r of existing.recs) {
    const list = recsByDonor.get(r.donor_id) || [];
    list.push(r);
    recsByDonor.set(r.donor_id, list);
  }
  for (const t of existing.tasks) {
    const list = tasksByDonor.get(t.donor_id) || [];
    list.push(t);
    tasksByDonor.set(t.donor_id, list);
  }

  let allCandidates: any[] = [];
  const currentRuleKeysByDonor = new Map<string, Set<string>>();
  for (const donor of donors) {
    if (donor.archived === true || donor.merged_into_id) continue;
    const candidates = buildRecommendationCandidates(donor, cfg, today, { interests: interests.get(donor.id) || [] });
    currentRuleKeysByDonor.set(donor.id, new Set(candidates.map((candidate: any) => candidate.rule_key)));
    const donorComms = communications.get(donor.id) || [];
    for (const candidate of candidates) {
      if (suppressCandidateByCommunication(candidate, donor, donorComms, today)) continue;
      const existingRecs = recsByDonor.get(donor.id) || [];
      const sameKey = existingRecs.find((r) => r.dedupe_key === candidate.dedupe_key);
      if (sameKey) continue;
      const activeSameRule = existingRecs.find((r) => r.rule_key === candidate.rule_key && ['open', 'accepted', 'deferred'].includes(r.status));
      if (activeSameRule) continue;
      const recentClosed = existingRecs.find((r) => {
        if (r.rule_key !== candidate.rule_key || !['completed', 'dismissed'].includes(r.status)) return false;
        const generated = String(r.generated_at || r.created_date || '').slice(0, 10);
        const age = generated ? daysBetween(generated, today) : null;
        return age !== null && age < cfg.recommendationRegenerationDays;
      });
      if (recentClosed) continue;
      const existingOpenTask = (tasksByDonor.get(donor.id) || []).find((t) => t.status === 'open' && t.rule_key === candidate.rule_key);
      if (existingOpenTask) continue;
      allCandidates.push({ ...candidate, donor });
    }
  }

  const limit = initial
    ? (Number.isFinite(Number(opts.initialLimit)) ? Number(opts.initialLimit) : cfg.initialGenerationLimit)
    : (Number.isFinite(Number(opts.maxNew)) ? Number(opts.maxNew) : null);
  if (limit !== null) {
    allCandidates = allCandidates
      .sort((a, b) => scoreCandidate(b, a.donor, today) - scoreCandidate(a, b.donor, today))
      .slice(0, Math.max(0, limit));
  }

  let generated = 0;
  let tasksCreated = 0;
  const autoTaskWaitDays = Math.max(0, Number(cfg.autoTaskWaitDays) || 0);
  const autoTaskRunLimit = Math.max(0, Number(cfg.initialGenerationLimit) || 25);
  for (const candidate of allCandidates) {
    const rule = ruleSetting(cfg, candidate.rule_key);
    const donorTasks = tasksByDonor.get(candidate.donor_id) || [];
    const recentAutoTask = autoTaskWaitDays > 0 && donorTasks.some((t) => {
      if (t.source !== 'automation') return false;
      if (t.status === 'open') return true;
      const created = String(t.created_date || t.completed_at || '').slice(0, 10);
      const age = created ? daysBetween(created, today) : null;
      return age !== null && age < autoTaskWaitDays;
    });
    const autoTask = !initial && rule.auto_task_enabled === true && rule.enabled !== false
      && !recentAutoTask && tasksCreated < autoTaskRunLimit;
    const payload = {
      donor_id: candidate.donor_id,
      donor_name: candidate.donor_name,
      rule_key: candidate.rule_key,
      title: candidate.title,
      reason: candidate.reason,
      supporting_info: candidate.supporting_info || '',
      evidence: candidate.evidence || {},
      priority: candidate.priority,
      priority_note: candidate.priority_note || '',
      priority_overridden: false,
      suggested_timeframe_days: candidate.suggested_timeframe_days,
      suggested_due_date: candidate.suggested_due_date,
      assigned_to: candidate.assigned_to || '',
      assigned_to_name: candidate.assigned_to_name || '',
      status: autoTask ? 'accepted' : 'open',
      dedupe_key: candidate.dedupe_key,
      source,
      generated_at: candidate.generated_at,
      ...(autoTask ? { accepted_at: new Date().toISOString(), accepted_by_name: userName } : {}),
    };
    const rec = await svc.entities.DonorRecommendation.create(payload);
    generated += 1;
    if (autoTask) {
      const task = await svc.entities.DonorTask.create(createAutoTaskPayload(candidate, rec, candidate.donor, userName));
      tasksCreated += 1;
      await svc.entities.DonorRecommendation.update(rec.id, { linked_task_id: task.id });
    }
  }

  let staleClosed = 0;
  const staleNow = new Date().toISOString();
  for (const donor of donors) {
    if (donor.archived === true || donor.merged_into_id) continue;
    const currentRules = currentRuleKeysByDonor.get(donor.id) || new Set<string>();
    const staleOpen = (recsByDonor.get(donor.id) || []).filter((rec: any) =>
      rec.status === 'open'
      && rec.source !== 'manual'
      && !rec.linked_task_id
      && !rec.priority_overridden
      && !currentRules.has(rec.rule_key)
    );
    for (const rec of staleOpen) {
      await svc.entities.DonorRecommendation.update(rec.id, {
        status: 'dismissed',
        dismissed_at: staleNow,
        dismissed_by_name: 'Donor intelligence',
        dismissal_reason: 'Automatically closed because the underlying donor condition no longer applies.',
      });
      staleClosed += 1;
    }
  }

  if (initial && opts.markInitialComplete === true && !cfg.initial_backfill_completed_at) {
    await saveConfig(svc, { ...cfg, activated_at: cfg.activated_at || new Date().toISOString(), initial_backfill_completed_at: new Date().toISOString() }, userName);
  }

  return { generated, tasks_created: tasksCreated, initial, candidates_considered: allCandidates.length, stale_closed: staleClosed };
}

export async function saveConfig(svc: any, config: any, userName = '') {
  const normalized = normalizeDonorIntelligenceConfig(config);
  const list = pageItems(await svc.entities.DonorIntelligenceConfig.list());
  const existing = list[0];
  const payload = {
    ...normalized,
    version: Number(normalized.version) || 1,
    updated_by_name: userName || normalized.updated_by_name || '',
  };
  if (existing?.id) return svc.entities.DonorIntelligenceConfig.update(existing.id, payload);
  return svc.entities.DonorIntelligenceConfig.create(payload);
}

export async function generateRecommendationsForAllDonors(svc: any, opts: any = {}) {
  const donors: any[] = [];
  let cursor: string | undefined;
  let pageCount = 0;
  while (true) {
    if (pageCount >= 200) break;
    pageCount += 1;
    const page = await svc.entities.Donor.filter({}, { limit: 500, ...(cursor ? { cursor } : {}) });
    donors.push(...pageItems(page));
    cursor = page?.next_cursor;
    if (!cursor || !page?.has_more) break;
  }
  const ids = donors.filter((d) => d.archived !== true && !d.merged_into_id).map((d) => d.id);
  const cfg = await loadConfig(svc, opts.config);
  const initial = opts.initial === true || !cfg.initial_backfill_completed_at;
  if (initial) {
    const result = await generateRecommendationsForDonors(svc, ids, { ...opts, initial: true, markInitialComplete: true, config: cfg });
    return { donors: ids.length, ...result };
  }
  let generated = 0;
  let tasksCreated = 0;
  let remaining = Math.max(0, Number(cfg.initialGenerationLimit) || 25);
  for (const part of chunkArray(ids, 100)) {
    if (remaining <= 0) break;
    const result = await generateRecommendationsForDonors(svc, part, { ...opts, initial: false, config: cfg, maxNew: remaining });
    generated += result.generated;
    tasksCreated += result.tasks_created;
    remaining -= result.generated;
  }
  return { donors: ids.length, generated, tasks_created: tasksCreated, initial: false };
}

export { orgTodayString };