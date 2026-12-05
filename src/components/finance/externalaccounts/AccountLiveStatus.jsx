import React from 'react';
import { formatMoney } from '@/lib/externalAccounts';

const fmtDay = (value) => {
  if (!value) return null;
  const date = new Date(value.length > 10 ? value : `${value}T12:00:00`);
  return date.toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' });
};

// The live line on an account card — what the provider itself reports right now:
// Brevo's plan and remaining email credits, or Twilio's prepaid balance.
export default function AccountLiveStatus({ providerKey, live }) {
  if (!live || !providerKey || providerKey === 'none') return null;

  if (providerKey === 'brevo') {
    const brevo = live.brevo;
    if (!brevo?.connected) return null;
    const plans = brevo.plans || [];
    const plan = plans.find((p) => p.creditsType === 'sendLimit') || plans[0] || {};
    const period =
      plan.startDate && plan.endDate ? ` · ${fmtDay(plan.startDate)} – ${fmtDay(plan.endDate)}` : '';
    const credits =
      typeof brevo.credits === 'number' ? `${brevo.credits.toLocaleString('en-CA')} email credits left` : 'connected';
    return (
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Live at Brevo:</span> {credits}
        {period}
      </p>
    );
  }

  if (providerKey === 'twilio') {
    const twilio = live.twilio;
    if (!twilio?.connected) return null;
    return (
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Live at Twilio:</span>{' '}
        {formatMoney(twilio.balance, twilio.currency)} prepaid balance
      </p>
    );
  }

  return null;
}