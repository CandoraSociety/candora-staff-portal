// Organization date helpers (America/Edmonton), so giving-year figures and
// activity cutoffs match the server-side summaries regardless of the viewer's
// browser timezone.
export const ORG_TZ = 'America/Edmonton';

export function orgToday() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: ORG_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch (_e) {
    return new Date().toISOString().slice(0, 10);
  }
}

export function orgYear() {
  return orgToday().slice(0, 4);
}

// A donor's stored this-year figure is only meaningful for the current
// organization year; the daily integrity check refreshes it after rollover.
export function donorThisYear(donor) {
  return donor?.recorded_year === orgYear() ? Number(donor.recorded_this_year) || 0 : 0;
}

// One year before today's organization date (YYYY-MM-DD).
export function oneYearAgoOrgDate() {
  const today = orgToday();
  const year = Number(today.slice(0, 4)) - 1;
  return `${year}${today.slice(4)}`;
}

// A date N months before today's organization date (YYYY-MM-DD).
export function orgDateMonthsAgo(months) {
  const today = orgToday();
  const [year, month, day] = today.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1 - months, day));
  return d.toISOString().slice(0, 10);
}

export function addDays(dateStr, days) {
  const [year, month, day] = String(dateStr || orgToday()).split('-').map(Number);
  if (!year || !month || !day) return '';
  const d = new Date(Date.UTC(year, month - 1, day + Math.round(Number(days) || 0)));
  return d.toISOString().slice(0, 10);
}