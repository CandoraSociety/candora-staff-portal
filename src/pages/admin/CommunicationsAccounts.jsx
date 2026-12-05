import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  MessageSquare, RefreshCw, ExternalLink, AlertTriangle,
  CheckCircle2, Loader2, Mail, Smartphone,
} from 'lucide-react';

const TWILIO_BILLING_URL = 'https://console.twilio.com/us1/billing/manage-billing/billing-overview';
const BREVO_CREDITS_URL = 'https://app.brevo.com/billing/account/plans/subscriptions';

// Below this the account is close enough to empty that texts can start failing.
const TWILIO_LOW_BALANCE = 20;
const BREVO_LOW_CREDITS = 1000;

function StatusPill({ connected, error }) {
  if (!connected) {
    return (
      <Badge className="bg-red-100 text-red-700 border-red-200 gap-1">
        <AlertTriangle className="w-3 h-3" /> Not reachable
      </Badge>
    );
  }
  return (
    <Badge className="bg-green-100 text-green-700 border-green-200 gap-1">
      <CheckCircle2 className="w-3 h-3" /> Connected
    </Badge>
  );
}

function AccountShell({ icon: Icon, name, connected, error, children, action }) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-accent flex items-center justify-center shrink-0">
              <Icon className="h-5 w-5 text-accent-foreground" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg leading-tight">{name}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">{connected ? 'Live account' : 'Check the credentials'}</p>
            </div>
          </div>
          <StatusPill connected={connected} error={error} />
        </div>

        <div className="p-5 space-y-4">
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : (
            children
          )}
          {action}
        </div>
      </CardContent>
    </Card>
  );
}

function Figure({ label, value, note, low, lowText }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`text-3xl font-display font-bold mt-1 ${low ? 'text-destructive' : 'text-foreground'}`}>{value}</p>
      {note && <p className="text-xs text-muted-foreground mt-1">{note}</p>}
      {low && (
        <p className="flex items-center gap-1.5 text-xs text-destructive mt-2 font-medium">
          <AlertTriangle className="w-3.5 h-3.5" /> {lowText}
        </p>
      )}
    </div>
  );
}

export default function CommunicationsAccounts() {
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['communicationsAccounts'],
    queryFn: async () => (await base44.functions.invoke('communicationsAccounts', {})).data,
    staleTime: 60 * 1000,
  });

  const twilio = data?.twilio || {};
  const brevo = data?.brevo || {};
  const money = (amount, currency) => {
    const symbol = currency === 'CAD' ? 'C$' : currency === 'USD' ? '$' : `${currency} `;
    return `${symbol}${Number(amount || 0).toFixed(2)}`;
  };
  const checkedAt = data?.checked_at
    ? new Date(data.checked_at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-accent flex items-center justify-center">
            <MessageSquare className="h-6 w-6 text-accent-foreground" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold">Communications</h1>
            <p className="text-muted-foreground mt-1">
              The outside accounts that carry Candora's texts and email.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {checkedAt && <span className="text-xs text-muted-foreground">Checked {checkedAt}</span>}
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Refresh
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        Refills and top-ups are made at each provider — neither Twilio nor Brevo allows another app to add
        money to the account. This page shows where each account stands so nothing runs dry unnoticed, and
        takes you straight to the provider to refill.
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground py-10">
          <Loader2 className="w-5 h-5 animate-spin" /> Checking balances…
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <AccountShell
            icon={Smartphone}
            name="Twilio — text messages"
            connected={twilio.connected}
            error={twilio.error}
            action={
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button asChild size="sm">
                  <a href={TWILIO_BILLING_URL} target="_blank" rel="noopener noreferrer">
                    Add funds in Twilio <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </Button>
                <span className="text-xs text-muted-foreground">
                  Turn on Auto-recharge there so the balance refills itself.
                </span>
              </div>
            }
          >
            <Figure
              label="Current balance"
              value={money(twilio.balance, twilio.currency)}
              note={twilio.currency ? `Billed in ${twilio.currency}` : undefined}
              low={Number(twilio.balance || 0) < TWILIO_LOW_BALANCE}
              lowText="Running low — texts will stop when this reaches zero."
            />
          </AccountShell>

          <AccountShell
            icon={Mail}
            name="Brevo — email"
            connected={brevo.connected}
            error={brevo.error}
            action={
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button asChild size="sm">
                  <a href={BREVO_CREDITS_URL} target="_blank" rel="noopener noreferrer">
                    Manage credits in Brevo <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </Button>
                {brevo.email && (
                  <span className="text-xs text-muted-foreground">Account {brevo.email}</span>
                )}
              </div>
            }
          >
            <Figure
              label="Email credits remaining"
              value={brevo.credits == null ? '—' : Number(brevo.credits).toLocaleString('en-CA')}
              note={brevo.plan_type ? `Plan: ${brevo.plan_type}` : undefined}
              low={brevo.credits != null && brevo.credits < BREVO_LOW_CREDITS}
              lowText="Running low — family and donor email will start failing."
            />
          </AccountShell>
        </div>
      )}
    </div>
  );
}