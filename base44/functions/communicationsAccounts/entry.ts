import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';

// Live balances for the outside services that carry Candora's texts and email.
// Read-only: Twilio and Brevo both refuse programmatic top-ups, so refills are
// made in each provider's own console — this function only reports where the
// account stands so staff see it coming.

// What the balance went on this calendar month — the quickest way to see why a
// prepaid balance moved without anyone touching the console.
async function readTwilioUsage(sid: string, token: string) {
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Usage/Records/ThisMonth.json?Category=sms`,
    {
      headers: { Authorization: `Basic ${btoa(`${sid}:${token}`)}` },
      signal: AbortSignal.timeout(12000),
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const sms = (data.usage_records || [])[0];
  if (!sms) return null;
  return {
    sms_count: Number(sms.count ?? 0),
    sms_price: Number(sms.price ?? 0),
    currency: String(sms.price_unit || 'usd').toUpperCase(),
  };
}

async function readTwilio() {
  const sid = secrets.get('TWILIO_ACCOUNT_SID');
  const token = secrets.get('TWILIO_AUTH_TOKEN');
  if (!sid || !token) {
    return { connected: false, error: 'Twilio credentials are not set.' };
  }

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Balance.json`,
    {
      headers: { Authorization: `Basic ${btoa(`${sid}:${token}`)}` },
      signal: AbortSignal.timeout(12000),
    }
  );

  if (!res.ok) {
    console.error('communicationsAccounts: Twilio balance failed', res.status);
    return { connected: false, error: `Twilio replied ${res.status}.` };
  }

  const data = await res.json();
  const usage = await readTwilioUsage(sid, token).catch(() => null);
  return {
    connected: true,
    balance: Number(data.balance ?? 0),
    currency: data.currency || 'USD',
    account_sid: sid,
    usage,
  };
}

async function readBrevo() {
  const key = secrets.get('BREVO_API_KEY');
  if (!key) {
    return { connected: false, error: 'The Brevo API key is not set.' };
  }

  const res = await fetch('https://api.brevo.com/v3/account', {
    headers: { 'api-key': key, accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    console.error('communicationsAccounts: Brevo account failed', res.status);
    return { connected: false, error: `Brevo replied ${res.status}.` };
  }

  const data = await res.json();
  const plans = Array.isArray(data.plan) ? data.plan : [];
  // Brevo reports one entry per channel; sendLimit is the email allowance.
  const emailPlan = plans.find((p: any) => p.creditsType === 'sendLimit') || plans[0] || null;
  // planVerticals carries the commercial plan (e.g. Starter) — Brevo never
  // reports the price, so the monthly fee stays a figure staff record.
  const verticals = Array.isArray(data.planVerticals) ? data.planVerticals : [];
  const emailVertical = verticals.find((v: any) => v.planCategory === 'Marketing') || verticals[0] || null;

  return {
    connected: true,
    email: data.email || null,
    company: data.companyName || null,
    plan_type: emailPlan?.type || null,
    plan_name: emailVertical?.name || null,
    plan_status: emailVertical?.status || null,
    credits: typeof emailPlan?.credits === 'number' ? emailPlan.credits : null,
    credits_type: emailPlan?.creditsType || null,
    plans,
  };
}

// Balances are shown in two places: the admin External Accounts page and the
// finance dashboard. So an admin sees them, and so does anyone the organization
// has given the finance module to.
const ADMIN_ROLES = ['admin', 'super_admin', 'executive_director'];

async function canSeeBalances(base44, user) {
  if (ADMIN_ROLES.includes(user.role)) return true;
  try {
    const permissions = await base44.asServiceRole.entities.AccessPermission.filter({
      target_type: 'module',
      target_id: 'finance',
      is_active: true,
    });
    return (permissions || []).some(
      (p) =>
        p.permission === 'allow' &&
        ((p.scope_type === 'individual' && p.scope_value === user.email) ||
          (p.scope_type === 'role' && p.scope_value === user.role))
    );
  } catch (error) {
    console.error('communicationsAccounts: finance access check failed', error.message);
    return false;
  }
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!(await canSeeBalances(base44, user))) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [twilioResult, brevoResult] = await Promise.allSettled([readTwilio(), readBrevo()]);

    const unwrap = (result: any) =>
      result.status === 'fulfilled'
        ? result.value
        : { connected: false, error: result.reason?.message || 'Could not reach the provider.' };

    return Response.json({
      twilio: unwrap(twilioResult),
      brevo: unwrap(brevoResult),
      checked_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('communicationsAccounts error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}