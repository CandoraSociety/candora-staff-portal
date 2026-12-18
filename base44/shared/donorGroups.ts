import { hasHistoricalGiving } from './donorIntelligenceConfig.ts';

export const CRITERIA_FIELDS = [
  { key: 'donor_type', label: 'Donor type', type: 'select', operators: ['equals', 'not_equals'], options: [
    { value: 'individual', label: 'Individual' }, { value: 'corporate', label: 'Corporate' },
    { value: 'foundation', label: 'Foundation' }, { value: 'government', label: 'Government' }, { value: 'other', label: 'Other' },
  ] },
  { key: 'lifecycle_status', label: 'Lifecycle status', type: 'select', operators: ['equals', 'not_equals'], options: [
    { value: 'prospect', label: 'Prospect' }, { value: 'new', label: 'New' }, { value: 'active', label: 'Active' },
    { value: 'lapsed', label: 'Lapsed' }, { value: 'inactive', label: 'Inactive' },
  ] },
  { key: 'giving_characteristics', label: 'Giving characteristic', type: 'select', operators: ['has', 'does_not_have'], options: [
    { value: 'first_time', label: 'First-time' }, { value: 'returning', label: 'Returning' },
    { value: 'recurring', label: 'Recurring' }, { value: 'major', label: 'Major' },
    { value: 'historical', label: 'Historical' }, { value: 'needs_review', label: 'Needs review' },
  ] },
  { key: 'recorded_total', label: 'Lifetime recorded giving', type: 'number', operators: ['gte', 'lte', 'equals'] },
  { key: 'recorded_this_year', label: 'Current-year giving', type: 'number', operators: ['gte', 'lte', 'equals'] },
  { key: 'recorded_previous_year', label: 'Previous-year giving', type: 'number', operators: ['gte', 'lte', 'equals'] },
  { key: 'recorded_gift_count', label: 'Recorded gift count', type: 'number', operators: ['gte', 'lte', 'equals'] },
  { key: 'recorded_gifts_last_12_months', label: 'Gifts in last 12 months', type: 'number', operators: ['gte', 'lte', 'equals'] },
  { key: 'recorded_largest', label: 'Largest recorded gift', type: 'number', operators: ['gte', 'lte', 'equals'] },
  { key: 'recorded_first_date', label: 'First gift date', type: 'date', operators: ['before', 'after', 'between'] },
  { key: 'recorded_last_date', label: 'Most recent gift date', type: 'date', operators: ['before', 'after', 'between'] },
  { key: 'recorded_campaigns', label: 'Campaign participation', type: 'text', operators: ['has', 'does_not_have'], placeholder: 'Campaign name' },
  { key: 'interest', label: 'Recorded or inferred interest', type: 'text', operators: ['has'], placeholder: 'Interest or campaign name' },
  { key: 'assigned_to', label: 'Assigned staff responsibility', type: 'staff', operators: ['equals', 'unassigned'] },
  { key: 'tags', label: 'Manual tag', type: 'text', operators: ['has', 'does_not_have'], placeholder: 'Tag' },
  { key: 'open_task_count', label: 'Outstanding follow-ups', type: 'number', operators: ['gte', 'lte', 'equals'] },
  { key: 'preferred_communication', label: 'Preferred communication', type: 'select', operators: ['equals', 'not_equals'], options: [
    { value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }, { value: 'mail', label: 'Mail' }, { value: 'none', label: 'No preference' },
  ] },
  { key: 'historical_status', label: 'Historical reconciliation status', type: 'select', operators: ['equals', 'not_equals'], options: [
    { value: 'none', label: 'No imported history' }, { value: 'unreconciled', label: 'Needs reconciliation' }, { value: 'reconciled', label: 'Reconciled' },
  ] },
  { key: 'historical_overlap', label: 'Historical overlap decision', type: 'select', operators: ['equals', 'not_equals'], options: [
    { value: 'unknown', label: 'Unknown' }, { value: 'none', label: 'Separate period' }, { value: 'full', label: 'Already recorded' }, { value: 'partial', label: 'Partly separate' },
  ] },
  { key: 'has_historical', label: 'Has imported historical giving', type: 'boolean', operators: ['is_true', 'is_false'] },
  { key: 'stewardship_attention', label: 'Requires stewardship attention', type: 'boolean', operators: ['is_true', 'is_false'] },
  { key: 'giving_trend', label: 'Giving trend', type: 'select', operators: ['equals', 'not_equals'], options: [
    { value: 'increasing', label: 'Increasing' }, { value: 'declining', label: 'Declining' },
    { value: 'stable', label: 'Stable' }, { value: 'insufficient_data', label: 'Insufficient data' },
  ] },
  { key: 'expected_cadence', label: 'Expected giving cadence', type: 'select', operators: ['equals', 'not_equals'], options: [
    { value: 'monthly', label: 'Monthly' }, { value: 'quarterly', label: 'Quarterly' }, { value: 'annual', label: 'Annual' },
    { value: 'irregular', label: 'Irregular' }, { value: 'unknown', label: 'Unknown' },
  ] },
  { key: 'retention_signals', label: 'Retention signal', type: 'select', operators: ['has', 'does_not_have'], options: [
    { value: 'approaching_lapse', label: 'Approaching lapse' }, { value: 'recently_lapsed', label: 'Recently lapsed' },
    { value: 'interrupted_recurring', label: 'Interrupted recurring' }, { value: 'declining_giving', label: 'Declining giving' },
    { value: 'resumed_giving', label: 'Resumed giving' }, { value: 'first_gift_not_repeated', label: 'First gift not repeated' },
  ] },
];

export const OPERATOR_LABELS = {
  equals: 'is',
  not_equals: 'is not',
  gte: 'is at least',
  lte: 'is at most',
  before: 'is before',
  after: 'is after',
  between: 'is between',
  has: 'includes',
  does_not_have: 'does not include',
  unassigned: 'is unassigned',
  is_true: 'is yes',
  is_false: 'is no',
};

const FIELD_MAP = CRITERIA_FIELDS.reduce((acc: any, field: any) => { acc[field.key] = field; return acc; }, {});

export function normalizeCriteria(raw: any) {
  const source = raw || {};
  const conditions = (Array.isArray(source.conditions) ? source.conditions : [])
    .map((c: any) => ({
      field: String(c?.field || '').trim(),
      operator: String(c?.operator || '').trim(),
      value: String(c?.value ?? '').trim(),
      value2: String(c?.value2 ?? '').trim(),
    }))
    .filter((c: any) => FIELD_MAP[c.field] && FIELD_MAP[c.field].operators.includes(c.operator))
    .slice(0, 25);
  return { match: source.match === 'any' ? 'any' : 'all', conditions };
}

function regexValue(value: string) {
  return { $regex: String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
}

function noHistorical() {
  const zero = (field: string) => ({
    $or: [{ [field]: { $exists: false } }, { [field]: { $lte: 0 } }],
  });
  return {
    $and: [zero('imported_total'), zero('historical_total'), zero('confirmed_historical_total'), zero('historical_estimated_total')],
  };
}

function hasHistorical() {
  return {
    $or: [
      { imported_total: { $gt: 0 } },
      { historical_total: { $gt: 0 } },
      { confirmed_historical_total: { $gt: 0 } },
      { historical_estimated_total: { $gt: 0 } },
    ],
  };
}

export function buildCriteriaCondition(rawCriteria: any) {
  const criteria = normalizeCriteria(rawCriteria);
  const special: any[] = [];
  const conditions: any[] = [];
  for (const cond of criteria.conditions) {
    const field = FIELD_MAP[cond.field];
    if (!field) continue;
    if (cond.field === 'interest' || cond.field === 'open_task_count') {
      special.push(cond);
      continue;
    }
    const value = cond.value;
    if (cond.operator === 'unassigned') {
      conditions.push({ $or: [{ assigned_to: '' }, { assigned_to: { $exists: false } }, { assigned_to: null }] });
      continue;
    }
    if (cond.operator === 'is_true' || cond.operator === 'is_false') {
      const truthy = cond.operator === 'is_true';
      if (cond.field === 'has_historical') conditions.push(truthy ? hasHistorical() : noHistorical());
      else conditions.push({ [cond.field]: truthy });
      continue;
    }
    if (cond.operator === 'has' || cond.operator === 'does_not_have') {
      if (cond.field === 'giving_characteristics' || cond.field === 'retention_signals') {
        conditions.push(cond.operator === 'has' ? { [cond.field]: value } : { [cond.field]: { $ne: value } });
      } else {
        conditions.push(cond.operator === 'has' ? { [cond.field]: regexValue(value) } : { [cond.field]: { $not: regexValue(value) } });
      }
      continue;
    }
    if (field.type === 'number') {
      const n = Number(value);
      if (!Number.isFinite(n)) continue;
      if (cond.operator === 'gte') conditions.push({ [cond.field]: { $gte: n } });
      else if (cond.operator === 'lte') conditions.push({ [cond.field]: { $lte: n } });
      else conditions.push({ [cond.field]: n });
      continue;
    }
    if (field.type === 'date') {
      if (!value) continue;
      if (cond.operator === 'between') {
        if (!cond.value2) continue;
        conditions.push({ [cond.field]: { $gte: value, $lte: cond.value2 } });
      } else if (cond.operator === 'before') conditions.push({ [cond.field]: { $lt: value } });
      else if (cond.operator === 'after') conditions.push({ [cond.field]: { $gt: value } });
      continue;
    }
    if (!value && cond.field !== 'donor_type' && cond.field !== 'lifecycle_status') continue;
    conditions.push(cond.operator === 'not_equals' ? { [cond.field]: { $ne: value } } : { [cond.field]: value });
  }
  const query = conditions.length === 0 ? {} : (criteria.match === 'any' ? { $or: conditions } : (conditions.length === 1 ? conditions[0] : { $and: conditions }));
  return { query, special, criteria };
}

export function describeCriteria(rawCriteria: any) {
  const criteria = normalizeCriteria(rawCriteria);
  if (!criteria.conditions.length) return 'No criteria set';
  const parts = criteria.conditions.map((cond: any) => {
    const field = FIELD_MAP[cond.field];
    const option = field?.options?.find((o: any) => o.value === cond.value);
    const value = option?.label || cond.value || '';
    const second = cond.operator === 'between' && cond.value2 ? ` and ${cond.value2}` : '';
    return `${field?.label || cond.field} ${OPERATOR_LABELS[cond.operator] || cond.operator} ${value}${second}`.trim();
  });
  return `${criteria.match === 'any' ? 'Match ANY' : 'Match ALL'}: ${parts.join(criteria.match === 'any' ? ' OR ' : ' AND ')}`;
}

function pageItems(res: any): any[] {
  return Array.isArray(res) ? res : (res?.items || []);
}

async function aggregateDonorIds(svc: any, entityName: string, query: any, groupBy = 'donor_id') {
  const ids = new Set<string>();
  try {
    const agg = await svc.entities[entityName].aggregate({ query, groupBy });
    for (const row of (agg?.rows || [])) {
      const id = row[groupBy] || row._id;
      if (id) ids.add(id);
    }
  } catch (e) {
    console.log(`donorGroups: aggregate ${entityName} failed`, e?.message || e);
  }
  return ids;
}

async function countOpenFollowups(svc: any) {
  const counts = new Map<string, number>();
  try {
    const tasks = await svc.entities.DonorTask.aggregate({ query: { status: 'open' }, groupBy: 'donor_id' });
    for (const row of (tasks?.rows || [])) {
      const id = row.donor_id || row._id;
      if (id) counts.set(id, (counts.get(id) || 0) + (Number(row.count) || 0));
    }
  } catch (e) {
    console.log('donorGroups: task aggregate failed', e?.message || e);
  }
  try {
    const recs = await svc.entities.DonorRecommendation.aggregate({ query: { status: { $in: ['open', 'accepted', 'deferred'] } }, groupBy: 'donor_id' });
    for (const row of (recs?.rows || [])) {
      const id = row.donor_id || row._id;
      if (id) counts.set(id, (counts.get(id) || 0) + (Number(row.count) || 0));
    }
  } catch (e) {
    console.log('donorGroups: recommendation aggregate failed', e?.message || e);
  }
  return counts;
}

export async function resolveSpecialConditionIds(svc: any, special: any[]) {
  let combined: Set<string> | null = null;
  for (const cond of special || []) {
    let ids = new Set<string>();
    if (cond.field === 'interest') {
      const rx = regexValue(cond.value);
      const recorded = await aggregateDonorIds(svc, 'DonorInterest', { name: rx });
      const inferred = await aggregateDonorIds(svc, 'Donation', {
        campaign_name: rx,
        status: 'received',
        donation_type: { $nin: ['in_kind', 'pledge'] },
      });
      ids = new Set([...recorded, ...inferred]);
    } else if (cond.field === 'open_task_count') {
      const n = Number(cond.value);
      const counts = await countOpenFollowups(svc);
      if (Number.isFinite(n)) {
        for (const [id, count] of counts.entries()) {
          if (cond.operator === 'gte' && count >= n) ids.add(id);
          else if (cond.operator === 'lte' && count <= n) ids.add(id);
          else if (cond.operator === 'equals' && count === n) ids.add(id);
        }
      }
    }
    if (!combined) combined = ids;
    else combined = new Set([...combined].filter((id) => ids.has(id)));
  }
  return combined;
}

export async function loadAllPages(svc: any, entityName: string, query: any, sort = '-created_date', limit = 500) {
  const out: any[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 200; i++) {
    const page = await svc.entities[entityName].filter(query, { sort, limit, ...(cursor ? { cursor } : {}) });
    out.push(...pageItems(page));
    cursor = page?.next_cursor;
    if (!cursor || !page?.has_more) break;
  }
  return out;
}