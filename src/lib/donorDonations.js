import { base44 } from '@/api/base44Client';

// Loads every recorded gift, a page at a time, so all-time giving totals stay
// correct once the gift history grows past a single page.
export async function fetchAllDonations() {
  const all = [];
  let cursor;
  for (let i = 0; i < 50; i++) {
    const page = await base44.entities.Donation.filter({}, {
      sort: '-donation_date',
      limit: 500,
      ...(cursor ? { cursor } : {}),
    });
    const items = Array.isArray(page) ? page : (page.items || []);
    all.push(...items);
    cursor = page.next_cursor;
    if (!cursor || !page.has_more) break;
  }
  return all;
}