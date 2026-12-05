import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, ExternalLink, Loader2 } from 'lucide-react';
import {
  EXTERNAL_ACCOUNTS_KEY, fetchExternalAccountBalances, formatMoney, formatCheckedAt,
  TWILIO_BILLING_URL, BREVO_CREDITS_URL, TWILIO_LOW_BALANCE, BREVO_LOW_CREDITS,
} from '@/lib/externalAccounts';

// The same live balances the External Accounts page shows, sized for the finance
// dashboard: what is left on the accounts that carry Candora's texts and email,
// with the way to refill each one.
export default function ExternalAccountsBillingCard() {
  const { data, isLoading } = useQuery({
    queryKey: EXTERNAL_ACCOUNTS_KEY,
    queryFn: fetchExternalAccountBalances,
    staleTime: 60 * 1000,
    retry: false,
  });

  const twilio = data?.twilio || {};
  const brevo = data?.brevo || {};
  const checkedAt = formatCheckedAt(data?.checked_at);

  const rows = [
    {
      name: 'Twilio — text messages',
      value: twilio.connected ? formatMoney(twilio.balance, twilio.currency) : '—',
      note: twilio.connected
        ? [
            `Billed in ${twilio.currency || 'USD'}`,
            twilio.usage?.sms_count
              ? `${twilio.usage.sms_count} texts this month · ${formatMoney(twilio.usage.sms_price, twilio.usage.currency)}`
              : null,
          ].filter(Boolean).join(' · ')
        : twilio.error || 'Not available',
      low: twilio.connected && Number(twilio.balance || 0) < TWILIO_LOW_BALANCE,
      url: TWILIO_BILLING_URL,
      action: 'Add funds',
    },
    {
      name: 'Brevo — email credits',
      value: brevo.connected && brevo.credits != null
        ? Number(brevo.credits).toLocaleString('en-CA')
        : '—',
      note: brevo.connected
        ? [
            brevo.plan_name ? `${brevo.plan_name} plan` : brevo.plan_type ? `Plan: ${brevo.plan_type}` : null,
            'credits remaining',
          ].filter(Boolean).join(' · ')
        : brevo.error || 'Not available',
      low: brevo.connected && brevo.credits != null && brevo.credits < BREVO_LOW_CREDITS,
      url: BREVO_CREDITS_URL,
      action: 'Manage credits',
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-base">External accounts</CardTitle>
          <div className="flex items-center gap-3">
            {checkedAt && <span className="text-xs text-muted-foreground">Checked {checkedAt}</span>}
            <Link
              to="/finance/external-accounts"
              className="text-xs font-medium text-primary hover:underline"
            >
              Payments &amp; terms
            </Link>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="w-4 h-4 animate-spin" /> Checking balances…
          </div>
        ) : (
          <div className="divide-y divide-border">
            {rows.map((row) => (
              <div key={row.name} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{row.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{row.note}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-lg font-bold ${row.low ? 'text-destructive' : 'text-foreground'}`}>
                    {row.value}
                  </span>
                  {row.low && <AlertTriangle className="w-4 h-4 text-destructive" title="Running low" />}
                  <a
                    href={row.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
                  >
                    {row.action} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}