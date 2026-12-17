// Summarises each donor's recorded gifts so the donor database can show giving
// history (gift count, lifetime, this year, last gift) alongside the donor.
export function buildGivingStats(donations = []) {
  const year = String(new Date().getFullYear());
  const map = {};

  donations.forEach((gift) => {
    if (!gift?.donor_id) return;
    const s = map[gift.donor_id] || (map[gift.donor_id] = {
      count: 0,
      total: 0,
      thisYear: 0,
      largest: 0,
      firstDate: '',
      lastDate: '',
      lastCampaign: '',
    });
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
  });

  return map;
}

export const donorIsActive = (donor, stats) => {
  const last = donor?.last_donation_date || stats?.lastDate;
  if (!last) return false;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  return new Date(last) >= cutoff;
};