// Central donor classification rules.
//
// Lifecycle (one value, shown as the main classification):
//   prospect  - no recorded received gifts and no historical giving
//   new       - first recorded gift within the new-donor window (12 months) and no historical giving
//   active    - most recent giving within the active window (12 months)
//   lapsed    - most recent giving between 12 and 24 months ago
//   inactive  - most recent giving more than 24 months ago
//
// Characteristics (multiple allowed, never force a single label):
//   first_time, returning, recurring, major, historical, needs_review
//
// Recurring is evidence-based only: a staff-verified recurring arrangement, a
// received gift explicitly recorded as recurring, or a reliably identifiable
// regular giving pattern calculated from gift dates. It is never inferred from
// gift count alone.
//
// Thresholds are kept here so Stage 3 can move them into configuration without
// changing every screen. They are also mirrored in base44/shared/donorSummary.ts
// only where the server needs the same values.
import { orgDateMonthsAgo, orgToday } from '@/lib/orgDate';

export const DONOR_CLASSIFICATION_CONFIG = {
  activeWindowMonths: 12,
  lapsedWindowMonths: 24,
  newWindowMonths: 12,
  returningMinGifts: 2,
  majorLargestGift: 1000,
  majorLifetimeTotal: 5000,
};

export const LIFECYCLE_META = {
  prospect: { label: 'Prospect', className: 'bg-muted text-muted-foreground' },
  new: { label: 'New', className: 'bg-blue-100 text-blue-700' },
  active: { label: 'Active', className: 'bg-emerald-100 text-emerald-700' },
  lapsed: { label: 'Lapsed', className: 'bg-amber-100 text-amber-800' },
  inactive: { label: 'Inactive', className: 'bg-rose-100 text-rose-700' },
};

export const CHARACTERISTIC_META = {
  first_time: { label: 'First-time', className: 'bg-sky-100 text-sky-700' },
  returning: { label: 'Returning', className: 'bg-indigo-100 text-indigo-700' },
  recurring: { label: 'Recurring', className: 'bg-emerald-100 text-emerald-700' },
  major: { label: 'Major', className: 'bg-purple-100 text-purple-700' },
  historical: { label: 'Historical', className: 'bg-violet-100 text-violet-700' },
  needs_review: { label: 'Needs review', className: 'bg-amber-100 text-amber-800' },
};

export const CLASSIFICATION_FILTERS = [
  { value: 'all', label: 'All classifications' },
  { value: 'prospect', label: 'Prospects' },
  { value: 'new', label: 'New donors' },
  { value: 'first_time', label: 'First-time givers' },
  { value: 'returning', label: 'Returning donors' },
  { value: 'recurring', label: 'Recurring donors' },
  { value: 'active', label: 'Active donors' },
  { value: 'lapsed', label: 'Lapsed donors' },
  { value: 'inactive', label: 'Inactive donors' },
  { value: 'major', label: 'Major donors' },
  { value: 'historical', label: 'Historical givers' },
  { value: 'needs_review', label: 'Needs review' },
];

export function hasHistoricalGiving(donor) {
  return (Number(donor?.imported_total) || 0) > 0
    || (Number(donor?.historical_total) || 0) > 0
    || (Number(donor?.confirmed_historical_total) || 0) > 0
    || (Number(donor?.historical_estimated_total) || 0) > 0;
}

export function lastGivingDate(donor) {
  return donor?.recorded_last_date || donor?.imported_last_date || donor?.historical_last_date || '';
}

export function firstGivingDate(donor) {
  return donor?.recorded_first_date || donor?.imported_first_date || donor?.historical_first_date || '';
}

function monthsSince(dateStr, today = orgToday()) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const [ty, tm, td] = today.split('-').map(Number);
  let months = (ty - y) * 12 + (tm - m);
  if (td < d) months -= 1;
  return Math.max(0, months);
}

export function classifyDonor(donor) {
  const count = Number(donor?.recorded_gift_count) || 0;
  const total = Number(donor?.recorded_total) || 0;
  const largest = Number(donor?.recorded_largest) || 0;
  const historical = hasHistoricalGiving(donor);
  const first = firstGivingDate(donor);
  const last = lastGivingDate(donor);
  const lastMonths = monthsSince(last);
  const firstMonths = monthsSince(first);
  const cfg = DONOR_CLASSIFICATION_CONFIG;

  let lifecycle = 'prospect';
  if (count > 0 || historical) {
    if (lastMonths !== null && lastMonths > cfg.lapsedWindowMonths) lifecycle = 'inactive';
    else if (lastMonths !== null && lastMonths > cfg.activeWindowMonths) lifecycle = 'lapsed';
    else if (count === 0 && historical) lifecycle = lastMonths !== null && lastMonths <= cfg.activeWindowMonths ? 'active' : 'lapsed';
    else if (firstMonths !== null && firstMonths <= cfg.newWindowMonths && !historical) lifecycle = 'new';
    else if (lastMonths !== null && lastMonths <= cfg.activeWindowMonths) lifecycle = 'active';
    else lifecycle = 'lapsed';
  }

  const characteristics = [];
  if (count === 1 && !historical) characteristics.push('first_time');
  if (donor?.recurring_arrangement_verified === true
    || donor?.recorded_recurring_gift === true
    || donor?.regular_giving_pattern === true) {
    characteristics.push('recurring');
  }
  if (count >= cfg.returningMinGifts && firstMonths !== null && firstMonths > cfg.newWindowMonths) characteristics.push('returning');
  if (largest >= cfg.majorLargestGift || total >= cfg.majorLifetimeTotal) characteristics.push('major');
  if (historical) characteristics.push('historical');
  if (donor?.needs_review) characteristics.push('needs_review');

  return { lifecycle, characteristics };
}

export function recurringEvidenceLabel(donor) {
  if (donor?.recurring_arrangement_verified) {
    return donor.recurring_arrangement_note || 'Verified recurring arrangement';
  }
  if (donor?.recorded_recurring_gift) {
    return donor.recorded_recurring_gift_note || 'Recurring gift recorded';
  }
  if (donor?.regular_giving_pattern) {
    return donor.regular_giving_pattern_note || 'Regular giving pattern';
  }
  return '';
}

export function classificationLabels(donor) {
  const { lifecycle, characteristics } = classifyDonor(donor);
  return {
    lifecycle: LIFECYCLE_META[lifecycle]?.label || 'Prospect',
    lifecycleClass: LIFECYCLE_META[lifecycle]?.className || LIFECYCLE_META.prospect.className,
    characteristics: characteristics.map((key) => ({
      key,
      label: CHARACTERISTIC_META[key]?.label || key,
      className: CHARACTERISTIC_META[key]?.className || 'bg-muted text-muted-foreground',
    })),
  };
}

export function donorClassificationSummary(donor) {
  const labels = classificationLabels(donor);
  return [labels.lifecycle, ...labels.characteristics.map((c) => c.label)].join(', ');
}

export { orgDateMonthsAgo };