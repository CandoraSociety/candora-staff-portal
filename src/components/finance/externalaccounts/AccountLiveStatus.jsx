import React from 'react';
import { formatMoney } from '@/lib/externalAccounts';

const fmtDay = (value) => {
  if (!value) return null;
  const date = new Date(value.length > 10 ? value : `${value}T12:00:00`);
  return date.toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' });
};

function LiveFigure({ value, note }) {
  return (
    <div className="mt-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Remaining right now</p>
      <p className="text-sm font-semibold text-foreground">{value}</p>
      {note && <p className="text-xs text-muted-foreground mt-0.5">{note}</p>}
    </div>
  );
}

// The live line on an account card — what the provider itself reports right now:
// Brevo's plan and remaining email credits, or Twilio's prepaid balance and what
// this month's texts have cost so far.
export default function AccountLiveStatus({ providerKey, live }) {
  if (!live || !providerKey || providerKey === 'none') return null;

  if (providerKey === 'brevo') {
    const brevo = live.brevo;
    if (!brevo?.connected) return null;
    const plans = brevo.plans || [];
    const plan = plans.find((p) => p.creditsType === 'sendLimit') || plans[0] || {};
    const period =
      plan.startDate && plan.endDate ? `${fmtDay(plan.startDate)} – ${fmtDay(plan.endDate)}` : null;
    const note = [brevo.plan_name || plan.type, period, 'live from Brevo'].filter(Boolean).join(' · ');
    return (
      <LiveFigure
        value={typeof brevo.credits === 'number' ? `${brevo.credits.toLocaleString('en-CA')} email credits` : 'Connected'}
        note={note}
      />
    );
  }

  if (providerKey === 'twilio') {
    const twilio = live.twilio;
    if (!twilio?.connected) return null;
    const usage = twilio.usage;
    const spent =
      usage && usage.sms_count > 0
        ? `${usage.sms_count.toLocaleString('en-CA')} texts this month · ${formatMoney(usage.sms_price, usage.currency)}`
        : 'No texts this month';
    return (
      <LiveFigure
        value={`${formatMoney(twilio.balance, twilio.currency)} ${twilio.currency || 'USD'} prepaid`}
        note={`${spent} · live from Twilio`}
      />
    );
  }

  return null;
}