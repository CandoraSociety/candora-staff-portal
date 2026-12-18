// Summarises each donor's recorded gifts so the donor database can show giving
// history (gift count, lifetime, this year, last gift) alongside the donor.
import { isReceivedFinancialGift } from '@/lib/donationMath';
import { orgYear } from '@/lib/orgDate';

export function buildGivingStats(donations = []) {
  const year = orgYear();
  const map = {};

  donations.forEach((gift) => {
    if (!gift?.donor_id) return;
    if (!isReceivedFinancialGift(gift)) return;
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

// Activity is based on recorded gifts only — dates carried over from an uploaded
// donor list are not individual gift records and are not treated as a last gift.
export const donorIsActive = (donor, stats) => {
  const last = stats?.lastDate;
  if (!last) return false;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  return new Date(last) >= cutoff;
};