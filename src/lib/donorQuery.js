// Server-side donor queries. The donor list searches, filters, sorts and totals
// across the whole donor database using the summary fields stored on each donor
// record, so it never loads every donor or every gift into the browser.

import { orgDateMonthsAgo } from '@/lib/orgDate';
import { DONOR_CLASSIFICATION_CONFIG } from '@/lib/donorClassification';

// Stage 3 stores the materialized classification on each donor so the screen and
// server filters use the same result. The fallback keeps older records working
// until the next recalculation.
const STORED_LIFECYCLE = {
  prospect: 'prospect',
  new: 'new',
  active: 'active',
  lapsed: 'lapsed',
  inactive: 'inactive',
};

const STORED_CHARACTERISTIC = {
  first_time: 'first_time',
  returning: 'returning',
  recurring: 'recurring',
  major: 'major',
  historical: 'historical',
  needs_review: 'needs_review',
};

export const DONORS_PAGE_SIZE = 50;

export function donorActiveCutoff() {
  return orgDateMonthsAgo(DONOR_CLASSIFICATION_CONFIG.activeWindowMonths);
}

export function donorLapsedCutoff() {
  return orgDateMonthsAgo(DONOR_CLASSIFICATION_CONFIG.lapsedWindowMonths);
}

export function donorNewCutoff() {
  return orgDateMonthsAgo(DONOR_CLASSIFICATION_CONFIG.newWindowMonths);
}

function missingOrZero(field) {
  return {
    $or: [
      { [field]: { $exists: false } },
      { [field]: { $lte: 0 } },
    ],
  };
}

function noHistoricalGiving() {
  return {
    $and: [
      missingOrZero('imported_total'),
      missingOrZero('historical_total'),
      missingOrZero('confirmed_historical_total'),
      missingOrZero('historical_estimated_total'),
    ],
  };
}

function noRecordedGifts() {
  return missingOrZero('recorded_gift_count');
}

function legacyClassificationCondition(classification) {
  if (!classification || classification === 'all') return null;
  const activeCutoff = donorActiveCutoff();
  const lapsedCutoff = donorLapsedCutoff();
  const newCutoff = donorNewCutoff();
  const cfg = DONOR_CLASSIFICATION_CONFIG;

  switch (classification) {
    case 'prospect':
      return { $and: [noRecordedGifts(), noHistoricalGiving()] };
    case 'new':
      return {
        $and: [
          { recorded_gift_count: { $gt: 0 } },
          { recorded_first_date: { $gte: newCutoff } },
          noHistoricalGiving(),
        ],
      };
    case 'first_time':
      return { $and: [{ recorded_gift_count: 1 }, noHistoricalGiving()] };
    case 'returning':
      return {
        $and: [
          { recorded_gift_count: { $gte: cfg.returningMinGifts } },
          {
            $or: [
              { recorded_first_date: { $lt: newCutoff } },
              { imported_first_date: { $lt: newCutoff } },
              { historical_first_date: { $lt: newCutoff } },
            ],
          },
        ],
      };
    case 'recurring':
      return {
        $or: [
          { recurring_arrangement_verified: true },
          { recorded_recurring_gift: true },
          { regular_giving_pattern: true },
        ],
      };
    case 'active':
      return {
        $or: [
          { recorded_last_date: { $gte: activeCutoff } },
          {
            $and: [
              noRecordedGifts(),
              {
                $or: [
                  { imported_last_date: { $gte: activeCutoff } },
                  { historical_last_date: { $gte: activeCutoff } },
                ],
              },
            ],
          },
        ],
      };
    case 'lapsed':
      return {
        $or: [
          {
            $and: [
              { recorded_last_date: { $lt: activeCutoff } },
              { recorded_last_date: { $gte: lapsedCutoff } },
            ],
          },
          {
            $and: [
              noRecordedGifts(),
              {
                $or: [
                  {
                    $and: [
                      { imported_last_date: { $lt: activeCutoff } },
                      { imported_last_date: { $gte: lapsedCutoff } },
                    ],
                  },
                  {
                    $and: [
                      { historical_last_date: { $lt: activeCutoff } },
                      { historical_last_date: { $gte: lapsedCutoff } },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      };
    case 'inactive':
      return {
        $or: [
          { recorded_last_date: { $lt: lapsedCutoff } },
          {
            $and: [
              noRecordedGifts(),
              {
                $or: [
                  { imported_last_date: { $lt: lapsedCutoff } },
                  { historical_last_date: { $lt: lapsedCutoff } },
                ],
              },
            ],
          },
        ],
      };
    case 'major':
      return {
        $or: [
          { recorded_largest: { $gte: cfg.majorLargestGift } },
          { recorded_total: { $gte: cfg.majorLifetimeTotal } },
        ],
      };
    case 'historical':
      return {
        $or: [
          { imported_total: { $gt: 0 } },
          { historical_total: { $gt: 0 } },
          { confirmed_historical_total: { $gt: 0 } },
          { historical_estimated_total: { $gt: 0 } },
        ],
      };
    case 'needs_review':
      return { needs_review: true };
    default:
      return null;
  }
}

function missingField(field) {
  return {
    $or: [
      { [field]: { $exists: false } },
      { [field]: '' },
      { [field]: null },
    ],
  };
}

export function classificationCondition(classification) {
  if (!classification || classification === 'all') return null;
  const fallback = legacyClassificationCondition(classification);
  if (!fallback) return null;
  const lifecycle = STORED_LIFECYCLE[classification];
  if (lifecycle) {
    return {
      $or: [
        { lifecycle_status: lifecycle },
        { $and: [missingField('lifecycle_status'), fallback] },
      ],
    };
  }
  const characteristic = STORED_CHARACTERISTIC[classification];
  if (characteristic) {
    return {
      $or: [
        { giving_characteristics: characteristic },
        { $and: [missingField('giving_characteristics'), fallback] },
      ],
    };
  }
  return fallback;
}
export function buildDonorQuery({ search = '', level = 'all', type = 'all', activity = 'all', classification = 'all' } = {}) {
  const and = [];
  const q = String(search || '').trim();
  if (q) {
    const rx = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    and.push({
      $or: [
        { first_name: rx },
        { last_name: rx },
        { organization: rx },
        { email: rx },
        { phone: rx },
        { city: rx },
        { tags: rx },
      ],
    });
  }
  if (level !== 'all') and.push({ giving_level: level });
  if (type !== 'all') and.push({ donor_type: type });

  const cutoff = donorActiveCutoff();
  if (activity === 'active') {
    and.push({ recorded_last_date: { $gte: cutoff } });
  } else if (activity === 'lapsed') {
    and.push({
      $or: [
        { recorded_last_date: '' },
        { recorded_last_date: null },
        { recorded_last_date: { $exists: false } },
        { recorded_last_date: { $lt: cutoff } },
      ],
    });
  } else if (activity === 'never') {
    and.push({ $or: [{ recorded_gift_count: 0 }, { recorded_gift_count: { $exists: false } }] });
  } else if (activity === 'needs_review') {
    and.push({ needs_review: true });
  }

  const classCondition = classificationCondition(classification);
  if (classCondition) and.push(classCondition);

  if (and.length === 0) return {};
  if (and.length === 1) return and[0];
  return { $and: and };
}

const SORT_FIELDS = {
  name: 'last_name',
  type: 'donor_type',
  level: 'giving_level',
  count: 'recorded_gift_count',
  total: 'recorded_total',
  thisYear: 'recorded_this_year',
  lastDate: 'recorded_last_date',
};

export function buildDonorSort(sort = { key: 'total', dir: 'desc' }) {
  const field = SORT_FIELDS[sort.key] || 'recorded_total';
  return sort.dir === 'asc' ? field : `-${field}`;
}

// Adds one more condition to a query built by buildDonorQuery (for counting
// subsets such as active or recurring donors within the current filters).
export function withDonorCondition(query, condition) {
  if (!query || Object.keys(query).length === 0) return condition;
  if (Array.isArray(query.$and)) return { $and: [...query.$and, condition] };
  return { $and: [query, condition] };
}

// Human-readable summary of the current filters, for dialog titles and labels.
export function describeDonorView({ search, level, type, activity, classification }) {
  const bits = [];
  if (search?.trim()) bits.push(`search “${search.trim()}”`);
  if (level !== 'all') bits.push(`${level} level`);
  if (type !== 'all') bits.push(`${type} type`);
  if (activity !== 'all') bits.push(activity === 'needs_review' ? 'needs review' : activity);
  if (classification && classification !== 'all') bits.push(`${classification.replace(/_/g, ' ')} classification`);
  return bits.length ? bits.join(', ') : 'all donors';
}