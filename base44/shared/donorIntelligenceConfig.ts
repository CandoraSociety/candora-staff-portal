// Central Stage 3 donor intelligence rules and configurable defaults.
// All screens and backend processes read the same normalized configuration.
// Thresholds reuse the Stage 2 classification values.

export const ORG_TZ = 'America/Edmonton';

export const RULE_DEFINITIONS = [
  { key: 'welcome_new_donor', label: 'Welcome a new donor', description: 'A donor has made a first recorded gift recently.', defaultPriority: 'medium', defaultTimeframeDays: 7, defaultAutoTask: false, category: 'welcome' },
  { key: 'thank_first_time_donor', label: 'Personally thank a first-time donor', description: 'A donor made their first recorded gift and has no historical giving.', defaultPriority: 'high', defaultTimeframeDays: 3, defaultAutoTask: false, category: 'stewardship' },
  { key: 'acknowledge_significant_gift', label: 'Acknowledge a significant donation', description: 'A recent gift is unusually large or is a first significant gift.', defaultPriority: 'high', defaultTimeframeDays: 2, defaultAutoTask: false, category: 'stewardship' },
  { key: 'recognize_giving_milestone', label: 'Recognize a donor giving milestone', description: 'A donor is approaching a meaningful giving anniversary.', defaultPriority: 'medium', defaultTimeframeDays: 7, defaultAutoTask: false, category: 'stewardship' },
  { key: 'follow_up_prospect', label: 'Follow up with a prospective donor', description: 'A prospect is assigned, flagged for review, or newly added.', defaultPriority: 'low', defaultTimeframeDays: 14, defaultAutoTask: false, category: 'development' },
  { key: 'reconnect_approaching_lapse', label: 'Reconnect with a donor approaching lapse', description: 'A donor is nearing the point their giving pattern would lapse.', defaultPriority: 'high', defaultTimeframeDays: 7, defaultAutoTask: false, category: 'retention' },
  { key: 'reengage_recently_lapsed', label: 'Re-engage a recently lapsed donor', description: 'A donor recently crossed the active-giving window.', defaultPriority: 'high', defaultTimeframeDays: 5, defaultAutoTask: false, category: 'retention' },
  { key: 'acknowledge_resumed_giving', label: 'Acknowledge a donor who resumed giving', description: 'A previously inactive donor made a new recorded gift.', defaultPriority: 'medium', defaultTimeframeDays: 5, defaultAutoTask: false, category: 'stewardship' },
  { key: 'recognize_recurring_donor', label: 'Recognize a recurring donor', description: 'A donor has a verified or clearly regular recurring giving pattern.', defaultPriority: 'medium', defaultTimeframeDays: 14, defaultAutoTask: false, category: 'stewardship' },
  { key: 'follow_up_pattern_change', label: 'Follow up on a giving pattern change', description: 'A donor has a material increase, decrease or frequency change.', defaultPriority: 'medium', defaultTimeframeDays: 7, defaultAutoTask: false, category: 'retention' },
  { key: 'develop_major_donor', label: 'Develop a major donor relationship', description: 'A donor has reached major donor status.', defaultPriority: 'high', defaultTimeframeDays: 14, defaultAutoTask: false, category: 'development' },
  { key: 'share_interest_information', label: 'Share information about a recorded interest', description: 'A donor has a recorded interest and is active or major.', defaultPriority: 'low', defaultTimeframeDays: 21, defaultAutoTask: false, category: 'development' },
  { key: 'follow_up_relationship_commitment', label: 'Follow up on a relationship commitment', description: 'An open donor task is due or overdue.', defaultPriority: 'medium', defaultTimeframeDays: 3, defaultAutoTask: false, category: 'relationship' },
];

export const DEFAULT_RULES = RULE_DEFINITIONS.reduce((acc: any, rule: any) => {
  acc[rule.key] = {
    enabled: true,
    auto_task_enabled: rule.defaultAutoTask,
    priority: rule.defaultPriority,
    timeframe_days: rule.defaultTimeframeDays,
    default_assignee_id: '',
    default_assignee_name: '',
  };
  return acc;
}, {});

export const DEFAULT_DONOR_INTELLIGENCE_CONFIG = {
  version: 1,
  activated_at: '',
  initial_backfill_completed_at: '',
  activeWindowMonths: 12,
  lapsedWindowMonths: 24,
  newWindowMonths: 12,
  returningMinGifts: 2,
  majorLargestGift: 1000,
  majorLifetimeTotal: 5000,
  approachingLapseDays: 30,
  recentLapseDays: 60,
  patternGraceDays: 30,
  givingIncreasePct: 20,
  givingDeclinePct: 20,
  frequencyChangeMinDifference: 2,
  firstGiftFollowUpDays: 30,
  firstSignificantGiftAmount: 500,
  unusualGiftMultiplier: 3,
  resumedGivingDays: 90,
  milestoneLookaheadDays: 45,
  prospectFollowUpDays: 30,
  recommendationRegenerationDays: 90,
  autoTaskWaitDays: 30,
  initialGenerationLimit: 25,
  default_assignee_id: '',
  default_assignee_name: '',
  rules: DEFAULT_RULES,
};

const NUMBER_FIELDS = [
  'activeWindowMonths', 'lapsedWindowMonths', 'newWindowMonths', 'returningMinGifts',
  'majorLargestGift', 'majorLifetimeTotal', 'approachingLapseDays', 'recentLapseDays',
  'patternGraceDays', 'givingIncreasePct', 'givingDeclinePct', 'frequencyChangeMinDifference',
  'firstGiftFollowUpDays', 'firstSignificantGiftAmount', 'unusualGiftMultiplier',
  'resumedGivingDays', 'milestoneLookaheadDays', 'prospectFollowUpDays',
  'recommendationRegenerationDays', 'autoTaskWaitDays', 'initialGenerationLimit',
];

export function normalizeDonorIntelligenceConfig(raw: any = {}) {
  const source = raw || {};
  const out: any = { ...DEFAULT_DONOR_INTELLIGENCE_CONFIG, ...source };
  out.version = Number(source.version) || 1;
  out.activated_at = source.activated_at || '';
  out.initial_backfill_completed_at = source.initial_backfill_completed_at || '';
  for (const key of NUMBER_FIELDS) {
    const n = Number(out[key]);
    out[key] = Number.isFinite(n) && n >= 0 ? n : DEFAULT_DONOR_INTELLIGENCE_CONFIG[key as keyof typeof DEFAULT_DONOR_INTELLIGENCE_CONFIG];
  }
  out.lapsedWindowMonths = Math.max(out.lapsedWindowMonths, out.activeWindowMonths + 1);
  out.newWindowMonths = Math.min(out.newWindowMonths, out.activeWindowMonths);
  out.rules = {};
  for (const rule of RULE_DEFINITIONS) {
    const incoming = source?.rules?.[rule.key] || {};
    out.rules[rule.key] = {
      ...DEFAULT_RULES[rule.key],
      ...incoming,
      priority: ['low', 'medium', 'high'].includes(incoming.priority) ? incoming.priority : DEFAULT_RULES[rule.key].priority,
      timeframe_days: Number.isFinite(Number(incoming.timeframe_days)) && Number(incoming.timeframe_days) >= 0
        ? Number(incoming.timeframe_days)
        : DEFAULT_RULES[rule.key].timeframe_days,
      auto_task_enabled: incoming.auto_task_enabled === true,
      enabled: incoming.enabled !== false,
    };
  }
  return out;
}

export function configVersion(config: any) {
  return String(Number(config?.version) || 1);
}

export function dayNumber(dateStr: string) {
  const [y, m, d] = String(dateStr || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return NaN;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function dateFromDayNumber(day: number) {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number) {
  const day = dayNumber(dateStr);
  if (!Number.isFinite(day)) return '';
  return dateFromDayNumber(day + Math.round(days));
}

export function addMonths(dateStr: string, months: number) {
  const [y, m, d] = String(dateStr || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '';
  const target = new Date(Date.UTC(y, m - 1 + months, d));
  return target.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  const a = dayNumber(from);
  const b = dayNumber(to);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return b - a;
}

export function monthsSince(dateStr: string, today: string) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const [ty, tm, td] = String(today).slice(0, 10).split('-').map(Number);
  let months = (ty - y) * 12 + (tm - m);
  if (td < d) months -= 1;
  return Math.max(0, months);
}

export function hasHistoricalGiving(donor: any) {
  return (Number(donor?.imported_total) || 0) > 0
    || (Number(donor?.historical_total) || 0) > 0
    || (Number(donor?.confirmed_historical_total) || 0) > 0
    || (Number(donor?.historical_estimated_total) || 0) > 0;
}

export function firstGivingDate(donor: any) {
  return donor?.recorded_first_date || donor?.imported_first_date || donor?.historical_first_date || '';
}

export function lastGivingDate(donor: any) {
  return donor?.recorded_last_date || donor?.imported_last_date || donor?.historical_last_date || '';
}

function round2(n: any) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function detectCadence(dates: string[], recurringTypes: string[] = []) {
  const unique = Array.from(new Set((dates || []).filter(Boolean))).sort();
  const days = unique.map(dayNumber).filter(Number.isFinite);
  if (days.length >= 3) {
    const intervals: number[] = [];
    for (let i = 1; i < days.length; i++) intervals.push(days[i] - days[i - 1]);
    const span = days[days.length - 1] - days[0];
    if (days.length >= 4 && span >= 75 && intervals.every((d) => d >= 25 && d <= 35)) {
      return { cadence: 'monthly', intervalDays: 30, note: `${days.length} gifts at approximately monthly intervals` };
    }
    if (span >= 160 && intervals.every((d) => d >= 80 && d <= 100)) {
      return { cadence: 'quarterly', intervalDays: 90, note: `${days.length} gifts at approximately quarterly intervals` };
    }
    if (span >= 700 && intervals.every((d) => d >= 350 && d <= 380)) {
      return { cadence: 'annual', intervalDays: 365, note: `${days.length} gifts at approximately annual intervals` };
    }
  }
  if (recurringTypes.includes('monthly')) {
    return { cadence: 'monthly', intervalDays: 30, note: 'Recorded monthly recurring gift' };
  }
  if (recurringTypes.includes('annual')) {
    return { cadence: 'annual', intervalDays: 365, note: 'Recorded annual recurring gift' };
  }
  if (days.length >= 2) return { cadence: 'irregular', intervalDays: 0, note: 'Giving dates do not form a reliable regular cadence' };
  if (days.length === 1) return { cadence: 'unknown', intervalDays: 0, note: 'Only one recorded gift date' };
  return { cadence: 'unknown', intervalDays: 0, note: 'No recorded gift dates' };
}

function nextAnniversary(firstDate: string, today: string) {
  if (!firstDate) return { date: '', years: 0 };
  const [fy, fm, fd] = firstDate.slice(0, 10).split('-').map(Number);
  const [ty, tm, td] = today.slice(0, 10).split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return { date: '', years: 0 };
  let year = ty;
  if (tm > fm || (tm === fm && td > fd)) year += 1;
  const date = `${year}-${String(fm).padStart(2, '0')}-${String(fd).padStart(2, '0')}`;
  return { date, years: year - fy };
}

function sumBetween(entries: any[], start: string, end: string) {
  let total = 0;
  let count = 0;
  for (const entry of entries || []) {
    const d = entry.date;
    if (d && d >= start && d <= end) {
      total += Number(entry.amount) || 0;
      count += 1;
    }
  }
  return { total: round2(total), count };
}

export function computeDonorIntelligence(donor: any, summary: any, cfgInput: any, today: string) {
  const cfg = normalizeDonorIntelligenceConfig(cfgInput);
  const entries = Array.isArray(summary?.entries) ? summary.entries.filter((e: any) => e?.date).sort((a: any, b: any) => a.date.localeCompare(b.date)) : [];
  const count = Number(summary?.count) || 0;
  const total = round2(summary?.total);
  const largest = round2(summary?.largest);
  const historical = hasHistoricalGiving(donor);
  const first = summary?.firstDate || firstGivingDate(donor);
  const last = summary?.lastDate || lastGivingDate(donor);
  const lastMonths = monthsSince(last, today);
  const firstMonths = monthsSince(first, today);

  let lifecycle = 'prospect';
  if (count > 0 || historical) {
    if (lastMonths !== null && lastMonths > cfg.lapsedWindowMonths) lifecycle = 'inactive';
    else if (lastMonths !== null && lastMonths > cfg.activeWindowMonths) lifecycle = 'lapsed';
    else if (count === 0 && historical) lifecycle = lastMonths !== null && lastMonths <= cfg.activeWindowMonths ? 'active' : 'lapsed';
    else if (firstMonths !== null && firstMonths <= cfg.newWindowMonths && !historical) lifecycle = 'new';
    else if (lastMonths !== null && lastMonths <= cfg.activeWindowMonths) lifecycle = 'active';
    else lifecycle = 'lapsed';
  }

  const characteristics: string[] = [];
  if (count === 1 && !historical) characteristics.push('first_time');
  if (donor?.recurring_arrangement_verified === true
    || donor?.recorded_recurring_gift === true
    || donor?.regular_giving_pattern === true
    || summary?.regularPattern === true) {
    characteristics.push('recurring');
  }
  if (count >= cfg.returningMinGifts && firstMonths !== null && firstMonths > cfg.newWindowMonths) characteristics.push('returning');
  if (largest >= cfg.majorLargestGift || total >= cfg.majorLifetimeTotal) characteristics.push('major');
  if (historical) characteristics.push('historical');
  if (donor?.needs_review) characteristics.push('needs_review');

  const cadence = detectCadence(entries.map((e: any) => e.date), summary?.recurringTypes || []);
  const expectedNextGiftDate = cadence.intervalDays && last ? addDays(last, cadence.intervalDays) : '';
  const lapseRiskDate = expectedNextGiftDate
    ? addDays(expectedNextGiftDate, cfg.patternGraceDays)
    : (last ? addMonths(last, cfg.activeWindowMonths) : '');

  const year = String(today).slice(0, 4);
  const prevYear = String(Number(year) - 1);
  const currentYtd = sumBetween(entries, `${year}-01-01`, today);
  const previousYtd = sumBetween(entries, `${prevYear}-01-01`, `${prevYear}${String(today).slice(4)}`);
  const previousYear = sumBetween(entries, `${prevYear}-01-01`, `${prevYear}-12-31`);

  const last12Start = addDays(today, -365);
  const prev12Start = addDays(today, -730);
  const last12Count = sumBetween(entries, last12Start, today).count;
  const prev12Count = sumBetween(entries, prev12Start, addDays(last12Start, -1)).count;

  let givingTrend = 'insufficient_data';
  let givingTrendNote = 'Not enough comparable recorded giving in both periods.';
  if (entries.length > 0 && previousYtd.total > 0 && currentYtd.total > 0) {
    const pct = ((currentYtd.total - previousYtd.total) / previousYtd.total) * 100;
    if (pct >= cfg.givingIncreasePct) {
      givingTrend = 'increasing';
      givingTrendNote = `Recorded giving is up ${Math.round(pct)}% for ${today.slice(0, 4)} to date compared with the same period in ${prevYear}.`;
    } else if (pct <= -cfg.givingDeclinePct) {
      givingTrend = 'declining';
      givingTrendNote = `Recorded giving is down ${Math.abs(Math.round(pct))}% for ${today.slice(0, 4)} to date compared with the same period in ${prevYear}.`;
    } else {
      givingTrend = 'stable';
      givingTrendNote = `Recorded giving is within ${Math.round(cfg.givingDeclinePct)}% of the same period in ${prevYear}.`;
    }
  } else if (cadence.cadence === 'annual' && currentYtd.total === 0 && expectedNextGiftDate && expectedNextGiftDate > today) {
    givingTrendNote = `Annual giving pattern: the next expected gift is ${expectedNextGiftDate}; current-year giving is not yet due.`;
  } else if (currentYtd.total === 0 && previousYtd.total > 0) {
    givingTrendNote = `No recorded giving yet in ${year} compared with the same period in ${prevYear}.`;
  }

  let frequencyTrend = 'insufficient_data';
  let frequencyNote = 'Not enough recorded giving history to compare frequency.';
  if (prev12Count >= 2 || last12Count >= 2) {
    if (last12Count >= prev12Count + cfg.frequencyChangeMinDifference) {
      frequencyTrend = 'increased';
      frequencyNote = `${last12Count} recorded gifts in the last 12 months versus ${prev12Count} in the previous 12 months.`;
    } else if (last12Count <= prev12Count - cfg.frequencyChangeMinDifference) {
      frequencyTrend = 'decreased';
      frequencyNote = `${last12Count} recorded gifts in the last 12 months versus ${prev12Count} in the previous 12 months.`;
    } else {
      frequencyTrend = 'stable';
      frequencyNote = `${last12Count} recorded gifts in the last 12 months versus ${prev12Count} in the previous 12 months.`;
    }
  }

  const retentionSignals: string[] = [];
  const retentionNotes: string[] = [];
  if (lifecycle === 'active' && lapseRiskDate) {
    const approachingStart = addDays(lapseRiskDate, -cfg.approachingLapseDays);
    if (today >= approachingStart && today <= lapseRiskDate) {
      retentionSignals.push('approaching_lapse');
      retentionNotes.push(`Approaching the expected lapse point on ${lapseRiskDate}${cadence.cadence !== 'unknown' ? ` based on a ${cadence.cadence} giving pattern` : ''}.`);
    }
  }
  if (lifecycle === 'lapsed' && last) {
    const lapsedAt = addMonths(last, cfg.activeWindowMonths);
    if (today <= addDays(lapsedAt, cfg.recentLapseDays)) {
      retentionSignals.push('recently_lapsed');
      retentionNotes.push(`Crossed the active-giving window on ${lapsedAt}.`);
    }
  }
  if (characteristics.includes('recurring') && lapseRiskDate && today > lapseRiskDate) {
    retentionSignals.push('interrupted_recurring');
    retentionNotes.push(`Expected recurring activity has passed the grace period ending ${lapseRiskDate}.`);
  }
  if (givingTrend === 'declining') {
    retentionSignals.push('declining_giving');
    retentionNotes.push(givingTrendNote);
  }
  const priorDates = entries.slice(0, -1).map((e: any) => e.date);
  const historicalLast = donor?.imported_last_date || donor?.historical_last_date || '';
  const priorLast = [historicalLast, ...priorDates].filter(Boolean).sort().pop() || '';
  if (last && priorLast && monthsSince(priorLast, last) > cfg.lapsedWindowMonths && daysBetween(last, today) !== null && daysBetween(last, today) <= cfg.resumedGivingDays) {
    retentionSignals.push('resumed_giving');
    retentionNotes.push(`Recorded a new gift on ${last} after a gap of more than ${cfg.lapsedWindowMonths} months.`);
  }
  if (count === 1 && !historical && first && daysBetween(first, today) !== null && daysBetween(first, today) > cfg.firstGiftFollowUpDays) {
    retentionSignals.push('first_gift_not_repeated');
    retentionNotes.push(`First recorded gift was ${first}; no subsequent recorded gift yet.`);
  }

  const stewardshipAttention = retentionSignals.length > 0 || donor?.needs_review === true;
  const anniversary = nextAnniversary(first, today);
  const firstSignificantGift = count === 1 && largest >= cfg.firstSignificantGiftAmount;
  const previousAverage = count > 1 ? (total - (Number(summary?.lastAmount) || 0)) / (count - 1) : 0;
  const lastAmount = round2(summary?.lastAmount);
  const unusualGift = count > 1 && previousAverage > 0 && lastAmount >= previousAverage * cfg.unusualGiftMultiplier && lastAmount > 0;
  const unusualGiftNote = unusualGift
    ? `Most recent gift of ${lastAmount.toFixed(2)} is ${Math.round((lastAmount / previousAverage) * 10) / 10}x the donor's previous average recorded gift.`
    : '';

  return {
    lifecycle_status: lifecycle,
    giving_characteristics: characteristics,
    giving_trend: givingTrend,
    giving_trend_note: givingTrendNote,
    giving_trend_current_total: currentYtd.total,
    giving_trend_previous_total: previousYtd.total,
    giving_trend_current_count: currentYtd.count,
    giving_trend_previous_count: previousYtd.count,
    giving_trend_period_note: `${year} to date compared with the same period in ${prevYear}`,
    giving_frequency_trend: frequencyTrend,
    giving_frequency_note: frequencyNote,
    giving_frequency_last_12_months: last12Count,
    giving_frequency_previous_12_months: prev12Count,
    expected_cadence: cadence.cadence,
    expected_cadence_note: cadence.note,
    expected_next_gift_date: expectedNextGiftDate,
    lapse_risk_date: lapseRiskDate,
    retention_signals: retentionSignals,
    retention_note: retentionNotes.join(' '),
    stewardship_attention: stewardshipAttention,
    recorded_previous_year: previousYear.total,
    recorded_previous_year_count: previousYear.count,
    recorded_gifts_last_12_months: last12Count,
    recorded_gifts_previous_12_months: prev12Count,
    recorded_campaigns: summary?.campaigns || [],
    recorded_last_amount: lastAmount,
    recorded_last_gift_id: summary?.lastGiftId || '',
    resumed_giving_date: retentionSignals.includes('resumed_giving') ? last : '',
    next_giving_anniversary: anniversary.date,
    giving_anniversary_years: anniversary.years,
    first_significant_gift: firstSignificantGift,
    unusual_gift: unusualGift,
    unusual_gift_note: unusualGiftNote,
    last_intelligence_at: new Date().toISOString(),
    intelligence_config_version: configVersion(cfg),
  };
}

export const SYSTEM_GROUPS = [
  { key: 'prospect', name: 'Prospective donors', description: 'No recorded or historical giving yet.', type: 'system', criteria_summary: 'Lifecycle is Prospect' },
  { key: 'new', name: 'New donors', description: 'First recorded gift within the new-donor period, with no historical giving.', type: 'system', criteria_summary: 'Lifecycle is New' },
  { key: 'first_time', name: 'First-time donors', description: 'Exactly one recorded gift and no historical giving.', type: 'system', criteria_summary: 'Characteristic: First-time' },
  { key: 'returning', name: 'Returning donors', description: 'At least two recorded gifts, with the first gift older than the new-donor period.', type: 'system', criteria_summary: 'Characteristic: Returning' },
  { key: 'recurring', name: 'Recurring donors', description: 'Verified recurring arrangement, recorded recurring gift, or reliable regular giving pattern.', type: 'system', criteria_summary: 'Characteristic: Recurring' },
  { key: 'active', name: 'Active donors', description: 'Most recent giving is within the active window.', type: 'system', criteria_summary: 'Lifecycle is Active' },
  { key: 'lapsed', name: 'Lapsed donors', description: 'Most recent giving is between the active and lapsed thresholds.', type: 'system', criteria_summary: 'Lifecycle is Lapsed' },
  { key: 'inactive', name: 'Inactive donors', description: 'Most recent giving is older than the lapsed threshold.', type: 'system', criteria_summary: 'Lifecycle is Inactive' },
  { key: 'major', name: 'Major donors', description: 'Reached the configured largest-gift or lifetime-giving threshold.', type: 'system', criteria_summary: 'Characteristic: Major' },
  { key: 'historical', name: 'Historical donors', description: 'Has imported historical giving on record.', type: 'system', criteria_summary: 'Characteristic: Historical' },
  { key: 'approaching_lapse', name: 'Donors approaching lapse', description: 'Approaching the expected lapse point based on their giving pattern or active window.', type: 'system', criteria_summary: 'Retention signal: Approaching lapse' },
  { key: 'recently_lapsed', name: 'Recently lapsed donors', description: 'Crossed the active-giving window recently.', type: 'system', criteria_summary: 'Retention signal: Recently lapsed' },
  { key: 'interrupted_recurring', name: 'Recurring giving interrupted', description: 'Recurring donor whose expected giving activity has passed the grace period.', type: 'system', criteria_summary: 'Retention signal: Interrupted recurring' },
  { key: 'increasing_giving', name: 'Donors with increasing giving', description: 'Current-year giving is materially higher than the same period last year.', type: 'system', criteria_summary: 'Giving trend: Increasing' },
  { key: 'declining_giving', name: 'Donors with declining giving', description: 'Current-year giving is materially lower than the same period last year.', type: 'system', criteria_summary: 'Giving trend: Declining' },
  { key: 'resumed_giving', name: 'Donors who resumed giving', description: 'Previously inactive donors who made a new recorded gift recently.', type: 'system', criteria_summary: 'Retention signal: Resumed giving' },
  { key: 'first_gift_not_repeated', name: 'First-time donors not yet repeated', description: 'One recorded gift older than the follow-up period and no subsequent gift.', type: 'system', criteria_summary: 'Retention signal: First gift not repeated' },
  { key: 'stewardship_attention', name: 'Donors requiring stewardship attention', description: 'Donors with a retention signal or review flag.', type: 'system', criteria_summary: 'Stewardship attention is needed' },
  { key: 'outstanding_followups', name: 'Donors with outstanding follow-ups', description: 'Donors with an open task or open stewardship recommendation.', type: 'system', criteria_summary: 'Open task or recommendation' },
];

export function systemGroupCondition(key: string) {
  switch (key) {
    case 'prospect':
    case 'new':
    case 'active':
    case 'lapsed':
    case 'inactive':
      return { lifecycle_status: key };
    case 'first_time':
    case 'returning':
    case 'recurring':
    case 'major':
    case 'historical':
      return { giving_characteristics: key };
    case 'approaching_lapse':
    case 'recently_lapsed':
    case 'interrupted_recurring':
    case 'resumed_giving':
    case 'first_gift_not_repeated':
      return { retention_signals: key };
    case 'increasing_giving':
      return { giving_trend: 'increasing' };
    case 'declining_giving':
      return { giving_trend: 'declining' };
    case 'stewardship_attention':
      return { stewardship_attention: true };
    default:
      return null;
  }
}