// Server-side donor queries. The donor list searches, filters, sorts and totals
// across the whole donor database using the summary fields stored on each donor
// record, so it never loads every donor or every gift into the browser.

export const DONORS_PAGE_SIZE = 50;

export function donorActiveCutoff() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d.toISOString().slice(0, 10);
}

export function buildDonorQuery({ search = '', level = 'all', type = 'all', activity = 'all' } = {}) {
  const and = [];
  const q = String(search || '').trim();
  if (q) {
    const rx = { $regex: q, $options: 'i' };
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
export function describeDonorView({ search, level, type, activity }) {
  const bits = [];
  if (search?.trim()) bits.push(`search “${search.trim()}”`);
  if (level !== 'all') bits.push(`${level} level`);
  if (type !== 'all') bits.push(`${type} type`);
  if (activity !== 'all') bits.push(activity === 'needs_review' ? 'needs review' : activity);
  return bits.length ? bits.join(', ') : 'all donors';
}