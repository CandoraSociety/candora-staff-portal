// Donor giving summaries, kept in sync with the gift records.
//
// Definitions (used consistently by the donor list, donor profiles, dashboard,
// reports and marketing views):
//   Recorded giving  = individually recorded gifts that are received financial
//                      contributions: status 'received' (or unset), donation_type
//                      not 'in_kind' and not 'pledge'. Refunded, pending and
//                      failed gifts are excluded from totals and dates.
//   Pledges          = recorded_pledge_total (outstanding, not in recorded_total)
//   In-kind gifts    = recorded_in_kind_total (value, not in recorded_total)
//   Refunded gifts   = recorded_refunded_total (not in recorded_total)
//   Historical       = imported_* (original imported aggregate, never touched
//                      here), confirmed_historical_total (staff-confirmed
//                      non-overlapping), historical_estimated_total (unverified
//                      estimate). Never added to recorded_total.
//
// Dates and the current giving year use the organization's timezone
// (America/Edmonton), so year rollover and backdated/corrected gifts stay
// consistent regardless of the viewer's browser timezone.

import { computeDonorIntelligence, normalizeDonorIntelligenceConfig } from './donorIntelligenceConfig.ts';

export const ORG_TZ = 'America/Edmonton';

export function chunkList(items: any[], size = 100) {
  const out: any[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function orgDateString(d = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: ORG_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch (_e) {
    return d.toISOString().slice(0, 10);
  }
}

export function orgYear(d = new Date()) {
  return orgDateString(d).slice(0, 4);
}

export function emptySummary() {
  return {
    count: 0,
    total: 0,
    thisYear: 0,
    largest: 0,
    firstDate: '',
    lastDate: '',
    lastCampaign: '',
    pledgeTotal: 0,
    inKindTotal: 0,
    refundedTotal: 0,
    dates: [],
    recurringArrangement: false,
    recurringTypes: [],
    recurringGiftNote: '',
    regularPattern: false,
    regularPatternNote: '',
    entries: [],
    campaigns: [],
    lastAmount: 0,
    lastGiftId: '',
  };
}

const round2 = (n: any) => Math.round((Number(n) || 0) * 100) / 100;
const sameList = (a: any, b: any) => JSON.stringify(Array.isArray(a) ? a : []) === JSON.stringify(Array.isArray(b) ? b : []);

function dayNumber(dateStr: string) {
  const [y, m, d] = String(dateStr || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return NaN;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

// Detects only a clearly regular cadence. Two unrelated gifts are never enough.
function detectRegularGivingPattern(dates: string[]) {
  const unique = Array.from(new Set((dates || []).filter(Boolean))).sort();
  if (unique.length < 3) return { detected: false, note: '' };
  const days = unique.map(dayNumber).filter(Number.isFinite);
  if (days.length < 3) return { detected: false, note: '' };
  const intervals: number[] = [];
  for (let i = 1; i < days.length; i++) intervals.push(days[i] - days[i - 1]);
  const span = days[days.length - 1] - days[0];
  const allBetween = (min: number, max: number) => intervals.length > 0 && intervals.every((d) => d >= min && d <= max);

  if (days.length >= 4 && intervals.length >= 3 && span >= 75 && allBetween(25, 35)) {
    return { detected: true, note: `${days.length} gifts at approximately monthly intervals` };
  }
  if (days.length >= 3 && intervals.length >= 2 && span >= 160 && allBetween(80, 100)) {
    return { detected: true, note: `${days.length} gifts at approximately quarterly intervals` };
  }
  if (days.length >= 3 && intervals.length >= 2 && span >= 700 && allBetween(350, 380)) {
    return { detected: true, note: `${days.length} gifts at approximately annual intervals` };
  }
  return { detected: false, note: '' };
}

export function isReceivedFinancialGift(gift: any) {
  if (!gift) return false;
  const status = gift.status || 'received';
  if (status !== 'received') return false;
  if (gift.donation_type === 'in_kind' || gift.donation_type === 'pledge') return false;
  return true;
}

function pageItems(res: any): any[] {
  return Array.isArray(res) ? res : (res?.items || []);
}

// Reads every gift for the given donors, a page at a time, so totals are
// complete however many gifts a donor has.
export async function loadGiftSummaries(entities: any, donorIds: string[], year = orgYear()) {
  const map = new Map<string, any>();
  const unique = Array.from(new Set((donorIds || []).filter(Boolean)));
  unique.forEach((id) => map.set(id, emptySummary()));

  for (const part of chunkList(unique, 100)) {
    let cursor: string | undefined;
    for (let i = 0; i < 200; i++) {
      const page = await entities.Donation.filter(
        { donor_id: { $in: part } },
        { limit: 500, ...(cursor ? { cursor } : {}) }
      );
      const items = pageItems(page);
      for (const gift of items) {
        const s = map.get(gift.donor_id);
        if (!s) continue;
        const amount = Number(gift.amount) || 0;
        const status = gift.status || 'received';
        if (status === 'refunded') {
          s.refundedTotal += amount;
          continue;
        }
        if (gift.donation_type === 'in_kind') {
          s.inKindTotal += Number(gift.in_kind_value ?? amount) || 0;
          continue;
        }
        if (gift.donation_type === 'pledge') {
          s.pledgeTotal += amount;
          continue;
        }
        if (status !== 'received') continue; // pending / failed
        s.count += 1;
        s.total += amount;
        if (amount > s.largest) s.largest = amount;
        if (gift.donation_type === 'recurring_monthly' || gift.donation_type === 'recurring_annual') {
          s.recurringArrangement = true;
          const recurringType = gift.donation_type === 'recurring_monthly' ? 'monthly' : 'annual';
          if (!s.recurringTypes.includes(recurringType)) s.recurringTypes.push(recurringType);
        }
        const date = String(gift.donation_date || '').slice(0, 10);
        if (date) {
          s.dates.push(date);
          s.entries.push({
            id: gift.id || '',
            date,
            amount,
            campaign: gift.campaign_name || 'General giving',
          });
          const campaignName = gift.campaign_name || 'General giving';
          if (campaignName && !s.campaigns.includes(campaignName)) s.campaigns.push(campaignName);
          if (date.slice(0, 4) === year) s.thisYear += amount;
          if (!s.firstDate || date < s.firstDate) s.firstDate = date;
          if (!s.lastDate || date >= s.lastDate) {
            s.lastDate = date;
            s.lastCampaign = campaignName;
            s.lastAmount = amount;
            s.lastGiftId = gift.id || '';
          }
        }
      }
      cursor = page?.next_cursor;
      if (!cursor || !page?.has_more) break;
    }
  }
  for (const s of map.values()) {
    const pattern = detectRegularGivingPattern(s.dates);
    s.regularPattern = pattern.detected;
    s.regularPatternNote = pattern.note;
    s.campaigns.sort();
    s.entries.sort((a: any, b: any) => a.date.localeCompare(b.date) || String(a.id || '').localeCompare(String(b.id || '')));
    const lastEntry = s.entries[s.entries.length - 1];
    if (lastEntry) {
      s.lastDate = lastEntry.date;
      s.lastCampaign = lastEntry.campaign || 'General giving';
      s.lastAmount = lastEntry.amount;
      s.lastGiftId = lastEntry.id || '';
    }
    s.recurringGiftNote = s.recurringTypes.length
      ? `Received financial gift recorded as ${s.recurringTypes.join('/')} recurring giving`
      : '';
  }
  return map;
}

async function loadDonorsByIds(entities: any, ids: string[]) {
  const donors: any[] = [];
  for (const part of chunkList(ids, 100)) {
    const page = await entities.Donor.filter({ id: { $in: part } }, { limit: 500 });
    donors.push(...pageItems(page));
  }
  return donors;
}

function hasHistoricalValue(donor: any) {
  return (Number(donor.imported_total) || 0) > 0
    || (Number(donor.historical_total) || 0) > 0
    || (Number(donor.historical_estimated_total) || 0) > 0
    || (Number(donor.confirmed_historical_total) || 0) > 0;
}

function buildPatch(donor: any, s: any, now: string, year: string, cfg: any, today: string) {
  const recordedTotal = round2(s.total);
  const patch: any = {
    id: donor.id,
    recorded_total: recordedTotal,
    recorded_gift_count: s.count,
    recorded_first_date: s.firstDate,
    recorded_last_date: s.lastDate,
    recorded_this_year: round2(s.thisYear),
    recorded_year: year,
    recorded_largest: round2(s.largest),
    recorded_last_campaign: s.lastCampaign,
    recorded_pledge_total: round2(s.pledgeTotal),
    recorded_in_kind_total: round2(s.inKindTotal),
    recorded_refunded_total: round2(s.refundedTotal),
    recorded_recurring_gift: s.recurringArrangement === true,
    recorded_recurring_gift_note: s.recurringGiftNote || '',
    regular_giving_pattern: s.regularPattern === true,
    regular_giving_pattern_note: s.regularPatternNote || '',
    summary_updated_at: now,
    ...computeDonorIntelligence(donor, s, cfg, today),
  };
  // First-time giver moves prospect -> new, but only when no imported or
  // historical giving suggests they gave before recorded gifts began.
  if (recordedTotal > 0 && !hasHistoricalValue(donor) && (!donor.giving_level || donor.giving_level === 'prospect')) {
    patch.giving_level = 'new';
  }
  return patch;
}

async function loadIntelligenceConfig(entities: any, provided: any) {
  if (provided) return normalizeDonorIntelligenceConfig(provided);
  try {
    const listed = await entities.DonorIntelligenceConfig.list();
    const first = pageItems(listed)[0] || {};
    return normalizeDonorIntelligenceConfig(first);
  } catch (_e) {
    return normalizeDonorIntelligenceConfig({});
  }
}

// Recalculates and saves the recorded summary fields for the given donors.
// Only ever writes values derived from the gift records: original imported
// values and reconciliation decisions are never touched. Concurrent writers are
// detected through summary_updated_at; a donor changed by another recalculation
// mid-run is recalculated again rather than overwritten with a stale result.
export async function recalcDonorSummaries(entities: any, donorIds: string[], opts: { maxAttempts?: number; config?: any } = {}) {
  const ids = Array.from(new Set((donorIds || []).filter(Boolean)));
  if (!ids.length) return 0;
  const maxAttempts = Math.max(1, Math.min(5, opts.maxAttempts || 3));
  const year = orgYear();
  const today = orgDateString();
  const cfg = await loadIntelligenceConfig(entities, opts.config);
  let pending = ids;
  let updated = 0;

  for (let attempt = 0; attempt < maxAttempts && pending.length; attempt++) {
    const donors = await loadDonorsByIds(entities, pending);
    if (!donors.length) break;
    const summaries = await loadGiftSummaries(entities, donors.map((d) => d.id), year);
    const now = new Date().toISOString();
    const snapshot = new Map<string, string>(donors.map((d) => [d.id, d.summary_updated_at || '']));
    const patches = donors.map((donor) => buildPatch(donor, summaries.get(donor.id) || emptySummary(), now, year, cfg, today));

    const fresh = await loadDonorsByIds(entities, donors.map((d) => d.id));
    const freshById = new Map<string, any>(fresh.map((d) => [d.id, d]));
    const safe: any[] = [];
    const changed: string[] = [];
    for (const p of patches) {
      const current = freshById.get(p.id);
      if (!current) continue;
      if ((current.summary_updated_at || '') === (snapshot.get(p.id) || '')) safe.push(p);
      else changed.push(p.id);
    }
    if (safe.length) {
      for (const part of chunkList(safe, 100)) await entities.Donor.bulkUpdate(part);
      updated += safe.length;
    }
    if (attempt === maxAttempts - 1 && changed.length) {
      const finalPatches = patches.filter((p) => changed.includes(p.id));
      for (const part of chunkList(finalPatches, 100)) await entities.Donor.bulkUpdate(part);
      updated += finalPatches.length;
      pending = [];
    } else {
      pending = changed;
    }
  }
  return updated;
}

// Checks every donor's stored summary against the authoritative gift records.
// With fix: true, repairs mismatches through recalcDonorSummaries. Returns the
// ids that were verified correct so open sync issues can be resolved.
export async function verifyDonorSummaries(entities: any, { fix = true } = {}) {
  const donors: any[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 100; i++) {
    const page = await entities.Donor.filter({}, { limit: 500, ...(cursor ? { cursor } : {}) });
    donors.push(...pageItems(page));
    cursor = page?.next_cursor;
    if (!cursor || !page?.has_more) break;
  }

  const year = orgYear();
  const today = orgDateString();
  const cfg = await loadIntelligenceConfig(entities);
  const mismatched: string[] = [];
  const failed: { donor_id: string; error: string }[] = [];

  for (const part of chunkList(donors, 100)) {
    const ids = part.map((d) => d.id);
    const summaries = await loadGiftSummaries(entities, ids, year);
    for (const donor of part) {
      const s = summaries.get(donor.id) || emptySummary();
      const expectedTotal = round2(s.total);
      const expectedCount = s.count;
      const staleYear = donor.recorded_year !== year;
      const expectedIntel = computeDonorIntelligence(donor, s, cfg, today);
      const bad = Math.abs((Number(donor.recorded_total) || 0) - expectedTotal) > 0.005
        || (Number(donor.recorded_gift_count) || 0) !== expectedCount
        || (donor.recorded_first_date || '') !== s.firstDate
        || (donor.recorded_last_date || '') !== s.lastDate
        || (Number(donor.recorded_largest) || 0) !== round2(s.largest)
        || (donor.recorded_recurring_gift === true) !== (s.recurringArrangement === true)
        || (donor.recorded_recurring_gift_note || '') !== (s.recurringGiftNote || '')
        || (donor.regular_giving_pattern === true) !== (s.regularPattern === true)
        || (donor.regular_giving_pattern_note || '') !== (s.regularPatternNote || '')
        || (staleYear && (Number(donor.recorded_this_year) || 0) !== round2(s.thisYear))
        || (donor.lifecycle_status || '') !== expectedIntel.lifecycle_status
        || !sameList(donor.giving_characteristics, expectedIntel.giving_characteristics)
        || (donor.giving_trend || '') !== expectedIntel.giving_trend
        || (donor.giving_frequency_trend || '') !== expectedIntel.giving_frequency_trend
        || (donor.expected_cadence || '') !== expectedIntel.expected_cadence
        || (donor.expected_next_gift_date || '') !== expectedIntel.expected_next_gift_date
        || (donor.lapse_risk_date || '') !== expectedIntel.lapse_risk_date
        || !sameList(donor.retention_signals, expectedIntel.retention_signals)
        || (donor.stewardship_attention === true) !== (expectedIntel.stewardship_attention === true)
        || Math.abs((Number(donor.recorded_previous_year) || 0) - expectedIntel.recorded_previous_year) > 0.005
        || (Number(donor.recorded_gifts_last_12_months) || 0) !== expectedIntel.recorded_gifts_last_12_months
        || (Number(donor.recorded_last_amount) || 0) !== expectedIntel.recorded_last_amount
        || !sameList(donor.recorded_campaigns, expectedIntel.recorded_campaigns)
        || (donor.intelligence_config_version || '') !== expectedIntel.intelligence_config_version;
      if (bad) mismatched.push(donor.id);
    }
  }

  let repaired = 0;
  if (fix && mismatched.length) {
    for (const part of chunkList(mismatched, 100)) {
      try {
        repaired += await recalcDonorSummaries(entities, part);
      } catch (e) {
        for (const id of part) failed.push({ donor_id: id, error: String(e?.message || e).slice(0, 200) });
      }
    }
  }

  const failedIds = new Set(failed.map((f) => f.donor_id));
  const verified = donors.map((d) => d.id).filter((id) => !mismatched.includes(id));
  return { checked: donors.length, mismatched: mismatched.length, repaired, failed, verified };
}