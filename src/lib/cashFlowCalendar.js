/**
 * When money is expected to arrive: the payment schedule of every funder
 * agreement, flattened into dated payments and grouped into the months of a
 * year so staff can see the timing of incoming money at a glance.
 */

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const isoDay = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
};

/** Every dated payment across all agreements, newest agreement first as loaded. */
export function expectedPayments(agreements = []) {
  return agreements.flatMap((agreement) =>
    (agreement.payment_schedule || [])
      .filter((payment) => payment.amount !== null && payment.amount !== undefined && payment.amount !== '')
      .map((payment) => ({
        id: `${agreement.id}:${payment.id || payment.label || payment.due_date}`,
        agreement_id: agreement.id,
        agreement: agreement.name,
        funder: agreement.funder_name || agreement.name,
        label: payment.label || 'Payment',
        date: payment.due_date || '',
        amount: Number(payment.amount) || 0,
        status: payment.status === 'received' ? 'received' : 'scheduled',
        details: payment.details || '',
      })),
  );
}

/** Every year the payments fall in, newest first. */
export function paymentYears(payments = []) {
  return [...new Set(payments.map((payment) => (payment.date || '').slice(0, 4)).filter(Boolean))]
    .sort((a, b) => b.localeCompare(a));
}

/** Twelve month buckets for one year, each with its payments and total. */
export function monthBuckets(payments = [], year) {
  const wanted = String(year);
  const buckets = MONTH_NAMES.map((name, index) => ({
    month: index,
    name,
    payments: [],
    total: 0,
    received: 0,
  }));

  payments.forEach((payment) => {
    if ((payment.date || '').slice(0, 4) !== wanted) return;
    const index = Number(payment.date.slice(5, 7)) - 1;
    if (!(index >= 0 && index <= 11)) return;
    const bucket = buckets[index];
    bucket.payments.push(payment);
    bucket.total += payment.amount;
    if (payment.status === 'received') bucket.received += payment.amount;
  });

  buckets.forEach((bucket) => bucket.payments.sort((a, b) => a.date.localeCompare(b.date)));
  return buckets;
}

/** What the year adds up to, and which payments are already past their date. */
export function yearSummary(payments = [], year, today = new Date()) {
  const wanted = String(year);
  const todayIso = isoDay(today);
  const inYear = payments.filter((payment) => (payment.date || '').slice(0, 4) === wanted);

  const expected = inYear.reduce((sum, payment) => sum + payment.amount, 0);
  const received = inYear
    .filter((payment) => payment.status === 'received')
    .reduce((sum, payment) => sum + payment.amount, 0);
  const overdue = inYear.filter((payment) => payment.status !== 'received' && payment.date && payment.date < todayIso);

  return {
    expected,
    received,
    outstanding: expected - received,
    overdueCount: overdue.length,
    overdueAmount: overdue.reduce((sum, payment) => sum + payment.amount, 0),
  };
}

/** Payments that carry an amount but no date yet — they cannot sit on a month. */
export const undatedPayments = (payments = []) => payments.filter((payment) => !payment.date);