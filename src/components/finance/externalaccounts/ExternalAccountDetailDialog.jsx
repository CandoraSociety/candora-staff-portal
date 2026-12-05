import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2, Loader2 } from 'lucide-react';
import { formatMoney } from '@/lib/externalAccounts';
import { toast } from 'sonner';
import ExternalAccountPaymentDialog from './ExternalAccountPaymentDialog';

const CYCLE_LABEL = {
  monthly: 'Monthly', annual: 'Annual', prepaid: 'Prepaid / top-up',
  usage: 'Usage-based', other: 'Other',
};

const METHOD_LABEL = {
  credit_card: 'Credit card', pre_authorized_debit: 'Pre-authorized debit',
  e_transfer: 'E-transfer', cheque: 'Cheque', paypal: 'PayPal', other: 'Other',
};

const fmtDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('en-CA', { dateStyle: 'medium' }) : '—');

function Term({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground mt-0.5">{value || '—'}</p>
    </div>
  );
}

export default function ExternalAccountDetailDialog({ open, onOpenChange, account, onEdit }) {
  const queryClient = useQueryClient();
  const [paymentDialog, setPaymentDialog] = useState({ open: false, payment: null });

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['externalAccountPayments', account?.id],
    queryFn: () => base44.entities.ExternalAccountPayment.filter({ account_id: account.id }, '-paid_date', 200),
    enabled: open && !!account?.id,
  });

  if (!account) return null;

  const total = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const currency = account.currency || 'CAD';

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['externalAccountPayments', account.id] });
    queryClient.invalidateQueries({ queryKey: ['externalAccountTotals'] });
  };

  const removePayment = async (payment) => {
    if (!window.confirm(`Delete the ${formatMoney(payment.amount, payment.currency || currency)} payment from ${fmtDate(payment.paid_date)}?`)) return;
    try {
      await base44.entities.ExternalAccountPayment.delete(payment.id);
      toast.success('Payment deleted');
      refresh();
    } catch (error) {
      toast.error(error.message || 'Could not delete the payment');
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  {account.name}
                  {!account.is_active && <Badge variant="secondary">Not in use</Badge>}
                </DialogTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {[account.provider, account.plan_name].filter(Boolean).join(' · ') || 'No plan recorded'}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={onEdit} className="gap-1.5">
                <Pencil className="w-3.5 h-3.5" /> Edit terms
              </Button>
            </div>
          </DialogHeader>

          <div className="rounded-xl border border-border p-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Term label="Billing" value={CYCLE_LABEL[account.billing_cycle]} />
            <Term
              label="Recurring cost"
              value={account.cost_amount != null ? formatMoney(account.cost_amount, currency) : null}
            />
            <Term label="Paid to date" value={formatMoney(total, currency)} />
            <Term label="Contract no." value={account.contract_number} />
            <Term label="Term" value={account.contract_start || account.contract_end
              ? `${fmtDate(account.contract_start)} → ${fmtDate(account.contract_end)}`
              : null} />
            <Term label="Renewal" value={account.auto_renew ? 'Renews automatically' : 'Does not auto-renew'} />
            <Term label="Notice to cancel" value={account.notice_days != null ? `${account.notice_days} days` : null} />
            <Term label="Payment method" value={account.payment_method} />
            <Term label="Account no." value={account.account_reference} />
            {account.cancellation_terms && (
              <div className="col-span-2 sm:col-span-3">
                <Term label="Cancellation terms" value={account.cancellation_terms} />
              </div>
            )}
            {account.notes && (
              <div className="col-span-2 sm:col-span-3">
                <Term label="Notes" value={account.notes} />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 mt-2">
            <div>
              <h3 className="font-semibold text-foreground">Payments</h3>
              <p className="text-xs text-muted-foreground">{payments.length} recorded · {formatMoney(total, currency)} in total</p>
            </div>
            <Button size="sm" onClick={() => setPaymentDialog({ open: true, payment: null })} className="gap-1.5">
              <Plus className="w-4 h-4" /> Record payment
            </Button>
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading payments…
            </div>
          ) : payments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center border border-dashed border-border rounded-lg">
              No payments recorded for this account yet.
            </p>
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date paid</TableHead>
                    <TableHead>Period covered</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="whitespace-nowrap">{fmtDate(payment.paid_date)}</TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {payment.period_from || payment.period_to
                          ? `${fmtDate(payment.period_from)} → ${fmtDate(payment.period_to)}`
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right font-medium whitespace-nowrap">
                        {formatMoney(payment.amount, payment.currency || currency)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{payment.reference || '—'}</TableCell>
                      <TableCell className="text-muted-foreground">{METHOD_LABEL[payment.payment_method] || '—'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 justify-end">
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7"
                            onClick={() => setPaymentDialog({ open: true, payment })}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                            onClick={() => removePayment(payment)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ExternalAccountPaymentDialog
        open={paymentDialog.open}
        onOpenChange={(v) => setPaymentDialog((s) => ({ ...s, open: v }))}
        account={account}
        payment={paymentDialog.payment}
        onSaved={refresh}
      />
    </>
  );
}