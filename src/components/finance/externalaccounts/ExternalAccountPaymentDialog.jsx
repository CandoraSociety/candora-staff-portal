import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const METHODS = [
  { value: 'credit_card', label: 'Credit card' },
  { value: 'pre_authorized_debit', label: 'Pre-authorized debit' },
  { value: 'e_transfer', label: 'E-transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'paypal', label: 'PayPal' },
  { value: 'other', label: 'Other' },
];

const EMPTY = {
  paid_date: '', amount: '', currency: 'CAD', period_from: '', period_to: '',
  reference: '', payment_method: 'credit_card', notes: '',
};

export default function ExternalAccountPaymentDialog({ open, onOpenChange, account, payment, onSaved }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    currency: account?.currency || 'CAD',
    ...(payment || {}),
  }));
  const [saving, setSaving] = useState(false);
  const [seededKey, setSeededKey] = useState(payment?.id || null);

  if (open && (payment?.id || null) !== seededKey) {
    setForm({ ...EMPTY, currency: account?.currency || 'CAD', ...(payment || {}) });
    setSeededKey(payment?.id || null);
  }

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    if (!form.paid_date || form.amount === '') {
      toast.error('A payment needs a date and an amount');
      return;
    }
    setSaving(true);
    const payload = {
      account_id: account.id,
      account_name: account.name,
      paid_date: form.paid_date,
      amount: Number(form.amount),
      currency: form.currency || 'CAD',
      period_from: form.period_from || null,
      period_to: form.period_to || null,
      reference: form.reference || '',
      payment_method: form.payment_method,
      notes: form.notes || '',
      recorded_by_name: payment?.recorded_by_name || user?.full_name || user?.email,
    };
    try {
      if (payment?.id) {
        await base44.entities.ExternalAccountPayment.update(payment.id, payload);
        toast.success('Payment updated');
      } else {
        await base44.entities.ExternalAccountPayment.create(payload);
        toast.success('Payment recorded');
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(error.message || 'Could not save the payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {payment?.id ? 'Edit payment' : 'Record a payment'} — {account?.name}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Date paid *</Label>
            <Input type="date" value={form.paid_date || ''} onChange={(e) => set('paid_date', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Amount *</Label>
            <Input type="number" step="0.01" value={form.amount ?? ''} onChange={(e) => set('amount', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Input value={form.currency || ''} onChange={(e) => set('currency', e.target.value.toUpperCase())} />
          </div>

          <div className="space-y-1.5">
            <Label>Payment method</Label>
            <Select value={form.payment_method} onValueChange={(v) => set('payment_method', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Covers from</Label>
            <Input type="date" value={form.period_from || ''} onChange={(e) => set('period_from', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Covers to</Label>
            <Input type="date" value={form.period_to || ''} onChange={(e) => set('period_to', e.target.value)} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Invoice / reference</Label>
            <Input value={form.reference || ''} onChange={(e) => set('reference', e.target.value)} placeholder="Invoice or transaction number" />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}