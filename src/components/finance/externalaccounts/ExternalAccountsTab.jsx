import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Loader2, Receipt } from 'lucide-react';
import { formatMoney, fetchExternalAccountBalances, EXTERNAL_ACCOUNTS_KEY, BREVO_CREDITS_URL } from '@/lib/externalAccounts';
import ExternalAccountDialog from './ExternalAccountDialog';
import ExternalAccountDetailDialog from './ExternalAccountDetailDialog';
import AccountLiveStatus from './AccountLiveStatus';

const CYCLE_LABEL = {
  monthly: 'Monthly', annual: 'Annual', prepaid: 'Prepaid / top-up',
  usage: 'Usage-based', other: 'Other',
};

const CATEGORY_LABEL = {
  comms: 'Comms', software: 'Software', finance: 'Finance', other: 'Other',
};

const fmtDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('en-CA', { dateStyle: 'medium' }) : null);

export default function ExternalAccountsTab() {
  const [accountDialog, setAccountDialog] = useState({ open: false, account: null });
  const [detailId, setDetailId] = useState(null);

  const { data: accounts = [], isLoading, refetch } = useQuery({
    queryKey: ['externalAccounts'],
    queryFn: () => base44.entities.ExternalAccount.list('-created_date'),
  });

  // One call gives the paid-to-date figure for every account.
  const { data: totals = {}, refetch: refetchTotals } = useQuery({
    queryKey: ['externalAccountTotals'],
    queryFn: async () => {
      const { rows } = await base44.entities.ExternalAccountPayment.aggregate({
        groupBy: 'account_id',
        sum: ['amount'],
      });
      return Object.fromEntries((rows || []).map((r) => [r.account_id, { total: r.sum_amount || 0, count: r.count }]));
    },
  });

  // Live plan, credits and balance straight from the providers.
  const { data: live } = useQuery({
    queryKey: EXTERNAL_ACCOUNTS_KEY,
    queryFn: fetchExternalAccountBalances,
    retry: false,
  });

  const openDetail = accounts.find((a) => a.id === detailId) || null;

  const refreshAll = () => {
    refetch();
    refetchTotals();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground max-w-2xl">
          Every account Candora pays an outside service for — the terms it runs on, and every payment made
          against it.
        </p>
        <Button onClick={() => setAccountDialog({ open: true, account: null })} className="gap-1.5">
          <Plus className="w-4 h-4" /> Add account
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-10">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading accounts…
        </div>
      ) : accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground py-10 text-center border border-dashed border-border rounded-lg">
          No external accounts recorded yet.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {accounts.map((account) => {
            const paid = totals[account.id] || { total: 0, count: 0 };
            const currency = account.currency || 'CAD';
            return (
              <Card key={account.id} className={account.is_active ? '' : 'opacity-70'}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-foreground truncate">{account.name}</h3>
                        <Badge variant="secondary">{CATEGORY_LABEL[account.category] || 'Other'}</Badge>
                        {!account.is_active && <Badge variant="outline">Not in use</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {[account.provider, account.plan_name].filter(Boolean).join(' · ') || 'No plan recorded'}
                      </p>
                      <div className="mt-1">
                        <AccountLiveStatus providerKey={account.provider_key} live={live} />
                      </div>
                    </div>
                    <Button
                      variant="ghost" size="icon" className="h-7 w-7 shrink-0"
                      onClick={() => setAccountDialog({ open: true, account })}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Billing</p>
                      <p className="text-foreground">{CYCLE_LABEL[account.billing_cycle] || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Recurring cost</p>
                      {account.cost_amount != null ? (
                        <p className="text-foreground">
                          {formatMoney(account.cost_amount, currency)}
                          <span className="text-muted-foreground text-xs">
                            {account.billing_cycle === 'monthly' ? ' / month' : ''}
                          </span>
                        </p>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setAccountDialog({ open: true, account })}
                            className="text-primary text-sm hover:underline"
                          >
                            Add fee
                          </button>
                          {account.provider_key === 'brevo' && (
                            <a
                              href={BREVO_CREDITS_URL}
                              target="_blank"
                              rel="noreferrer"
                              className="block text-xs text-muted-foreground hover:underline"
                            >
                              See it on Brevo
                            </a>
                          )}
                        </>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Renewal</p>
                      <p className="text-foreground">{fmtDate(account.contract_end) || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Contract no.</p>
                      <p className="text-foreground truncate">{account.contract_number || '—'}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
                    <button
                      type="button"
                      onClick={() => setDetailId(account.id)}
                      className="flex items-center gap-1.5 text-sm text-left hover:underline"
                    >
                      <Receipt className="w-4 h-4 text-muted-foreground" />
                      <span className="font-medium">{paid.count || 0}</span>
                      <span className="text-muted-foreground">
                        payments · {formatMoney(paid.total, currency)}
                      </span>
                    </button>
                    <Button variant="outline" size="sm" onClick={() => setDetailId(account.id)}>
                      Open
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ExternalAccountDialog
        open={accountDialog.open}
        onOpenChange={(v) => setAccountDialog((s) => ({ ...s, open: v }))}
        account={accountDialog.account}
        onSaved={refreshAll}
      />

      <ExternalAccountDetailDialog
        open={!!openDetail}
        onOpenChange={(v) => { if (!v) setDetailId(null); }}
        account={openDetail}
        onEdit={() => setAccountDialog({ open: true, account: openDetail })}
      />
    </div>
  );
}