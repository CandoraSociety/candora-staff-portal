import { base44 } from '@/api/base44Client';

// The outside accounts Candora pays for that carry its texts and email.
// Refills happen at each provider — neither allows another app to add money —
// so these constants only point staff at the right console.

export const TWILIO_BILLING_URL = 'https://console.twilio.com/us1/billing/manage-billing/billing-overview';
export const BREVO_CREDITS_URL = 'https://app.brevo.com/billing/account/plans/subscriptions';

// Below these the account is close enough to empty that messages start failing.
export const TWILIO_LOW_BALANCE = 20;
export const BREVO_LOW_CREDITS = 1000;

export const EXTERNAL_ACCOUNTS_KEY = ['externalAccountBalances'];

export async function fetchExternalAccountBalances() {
  const res = await base44.functions.invoke('communicationsAccounts', {});
  return res.data;
}

export function formatMoney(amount, currency) {
  const symbol = currency === 'CAD' ? 'C$' : currency === 'USD' || !currency ? '$' : `${currency} `;
  return `${symbol}${Number(amount || 0).toFixed(2)}`;
}

export function formatCheckedAt(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' });
}