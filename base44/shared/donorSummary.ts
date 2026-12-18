// Donor giving summaries, kept in sync with the gift records.
//
// The donor list filters, sorts and totals across the whole donor database on
// these fields, so it never has to download every gift into the browser. They
// are recalculated from the donor's complete gift history whenever a gift is
// created, edited, deleted or imported.
//
// Historical giving carried over from an imported donor list lives in its own
// fields (historical_*) and is never overwritten by recorded gifts, and never
// added to recorded totals automatically where the two could overlap.

export function chunkList(items, size = 100) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function emptySummary() {
  return { count: 0, total: 0, thisYear: 0, largest: 0, firstDate: '', lastDate: '', lastCampaign: '' };
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Reads every gift for the given donors, a page at a time, so totals are
// complete however many gifts a donor has.
export async function loadGiftSummaries(entities, donorIds) {
  const map = new Map();
  const unique = Array.from(new Set((donorIds || []).filter(Boolean)));
  unique.forEach((id) => map.set(id, emptySummary()));
  const year = String(new Date().getFullYear());

  for (const part of chunkList(unique, 100)) {
    let cursor;
    for (let i = 0; i < 100; i++) {
      const page = await entities.Donation.filter(
        { donor_id: { $in: part } },
        { limit: 500, ...(cursor ? { cursor } : {}) }
      );
      const items = Array.isArray(page) ? page : (page.items || []);
      for (const gift of items) {
        const s = map.get(gift.donor_id);
        if (!s) continue;
        const amount = Number(gift.amount) || 0;
        s.count += 1;
        s.total += amount;
        if (amount > s.largest) s.largest = amount;
        const date = gift.donation_date || '';
        if (date) {
          if (String(date).slice(0, 4) === year) s.thisYear += amount;
          if (!s.firstDate || date < s.firstDate) s.firstDate = date;
          if (!s.lastDate || date > s.lastDate) {
            s.lastDate = date;
            s.lastCampaign = gift.campaign_name || 'General giving';
          }
        }
      }
      cursor = page.next_cursor;
      if (!cursor || !page.has_more) break;
    }
  }
  return map;
}

// Recalculates and saves the summary fields for the given donors. Safe to run
// repeatedly — it only ever writes values derived from the gift records.
export async function recalcDonorSummaries(entities, donorIds) {
  const ids = Array.from(new Set((donorIds || []).filter(Boolean)));
  if (!ids.length) return 0;

  const summaries = await loadGiftSummaries(entities, ids);
  const donors = [];
  for (const part of chunkList(ids, 100)) {
    const page = await entities.Donor.filter({ id: { $in: part } }, { limit: 500 });
    const items = Array.isArray(page) ? page : (page.items || []);
    donors.push(...items);
  }

  const now = new Date().toISOString();
  const year = String(new Date().getFullYear());
  const patches = donors.map((donor) => {
    const s = summaries.get(donor.id) || emptySummary();
    const recordedTotal = round2(s.total);

    // One-time safe migration: if a legacy stored total is larger than the
    // recorded gifts and no historical total has been set yet, keep the
    // difference as historical imported giving instead of discarding it.
    let historicalTotal = donor.historical_total;
    const firstHistoricalRun = historicalTotal === undefined || historicalTotal === null;
    if (firstHistoricalRun) {
      const legacy = Number(donor.total_donated) || 0;
      historicalTotal = legacy > recordedTotal ? round2(legacy - recordedTotal) : 0;
    }
    historicalTotal = Number(historicalTotal) || 0;

    let status = donor.historical_status || 'none';
    if (historicalTotal <= 0) status = 'none';
    else if (status !== 'reconciled') status = 'unreconciled';

    const patch = {
      id: donor.id,
      recorded_total: recordedTotal,
      recorded_gift_count: s.count,
      recorded_first_date: s.firstDate,
      recorded_last_date: s.lastDate,
      recorded_this_year: round2(s.thisYear),
      recorded_year: year,
      recorded_largest: round2(s.largest),
      recorded_last_campaign: s.lastCampaign,
      summary_updated_at: now,
      historical_total: historicalTotal,
      historical_status: status,
    };
    if (firstHistoricalRun && historicalTotal > 0) {
      patch.historical_first_date = donor.first_donation_date || '';
      patch.historical_last_date = donor.last_donation_date || '';
    }

    // A first-time giver moves from prospect to new — but only when there is no
    // historical giving suggesting they gave before recorded gifts began.
    if (recordedTotal > 0 && historicalTotal <= 0 && (!donor.giving_level || donor.giving_level === 'prospect')) {
      patch.giving_level = 'new';
    }
    return patch;
  });

  for (const part of chunkList(patches, 100)) {
    await entities.Donor.bulkUpdate(part);
  }
  return patches.length;
}