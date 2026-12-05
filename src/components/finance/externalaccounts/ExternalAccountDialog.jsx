import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const CATEGORIES = [
  { value: 'comms', label: 'Comms' },
  { value: 'software', label: 'Software' },
  { value: 'finance', label: 'Finance' },
  { value: 'other', label: 'Other' },
];

const CYCLES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Annual' },
  { value: 'prepaid', label: 'Prepaid / top-up' },
  { value: 'usage', label: 'Usage-based' },
  { value: 'other', label: 'Other' },
];

const PROVIDER_FEEDS = [
  { value: 'none', label: 'No live feed' },
  { value: 'brevo', label: 'Brevo' },
  { value: 'twilio', label: 'Twilio' },
];

const EMPTY = {
  name: '', provider_key: 'none', category: 'comms', provider: '', account_reference: '', billing_email: '',
  plan_name: '', billing_cycle: 'monthly', cost_amount: '', currency: 'CAD',
  contract_number: '', contract_start: '', contract_end: '', auto_renew: true,
  notice_days: '', cancellation_terms: '', payment_method: '', notes: '', is_active: true,
};

export default function ExternalAccountDialog({ open, onOpenChange, account, onSaved }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(account || {}) }));
  const [saving, setSaving] = useState(false);
  const [seededId, setSeededId] = useState(account?.id || null);

  // Reopen on a different account without carrying the previous one's values over.
  if (open && (account?.id || null) !== seededId) {
    setForm({ ...EMPTY, ...(account || {}) });
    setSeededId(account?.id || null);
  }

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    if (!form.name.trim()) {
      toast.error('Give the account a name');
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      name: form.name.trim(),
      cost_amount: form.cost_amount === '' ? null : Number(form.cost_amount),
      notice_days: form.notice_days === '' ? null : Number(form.notice_days),
      contract_start: form.contract_start || null,
      contract_end: form.contract_end || null,
    };
    delete payload.id;
    delete payload.created_date;
    delete payload.updated_date;
    delete payload.created_by_id;
    try {
      if (account?.id) {
        await base44.entities.ExternalAccount.update(account.id, payload);
        toast.success('Account updated');
      } else {
        await base44.entities.ExternalAccount.create({ ...payload, created_by_name: user?.full_name || user?.email });
        toast.success('Account added');
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(error.message || 'Could not save the account');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{account?.id ? 'Edit external account' : 'Add external account'}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Name *</Label>
            <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Twilio" />
          </div>

          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => set('category', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Live provider feed</Label>
            <Select value={form.provider_key || 'none'} onValueChange={(v) => set('provider_key', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PROVIDER_FEEDS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Provider</Label>
            <Input value={form.provider || ''} onChange={(e) => set('provider', e.target.value)} placeholder="Twilio Inc." />
          </div>

          <div className="space-y-1.5">
            <Label>Account / customer number</Label>
            <Input value={form.account_reference || ''} onChange={(e) => set('account_reference', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Billing email</Label>
            <Input value={form.billing_email || ''} onChange={(e) => set('billing_email', e.target.value)} placeholder="finance@candora360.ca" />
          </div>

          <div className="space-y-1.5">
            <Label>Plan</Label>
            <Input value={form.plan_name || ''} onChange={(e) => set('plan_name', e.target.value)} placeholder="Standard" />
          </div>

          <div className="space-y-1.5">
            <Label>Billing cycle</Label>
            <Select value={form.billing_cycle} onValueChange={(v) => set('billing_cycle', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CYCLES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Recurring cost</Label>
            <Input type="number" step="0.01" value={form.cost_amount ?? ''} onChange={(e) => set('cost_amount', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Input value={form.currency || ''} onChange={(e) => set('currency', e.target.value.toUpperCase())} placeholder="CAD" />
          </div>

          <div className="space-y-1.5">
            <Label>Contract number</Label>
            <Input value={form.contract_number || ''} onChange={(e) => set('contract_number', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Payment method</Label>
            <Input value={form.payment_method || ''} onChange={(e) => set('payment_method', e.target.value)} placeholder="Visa ending 4242" />
          </div>

          <div className="space-y-1.5">
            <Label>Contract start</Label>
            <Input type="date" value={form.contract_start || ''} onChange={(e) => set('contract_start', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Contract end / renewal</Label>
            <Input type="date" value={form.contract_end || ''} onChange={(e) => set('contract_end', e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Notice to cancel (days)</Label>
            <Input type="number" value={form.notice_days ?? ''} onChange={(e) => set('notice_days', e.target.value)} />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 mt-6">
            <Label className="text-sm">Renews automatically</Label>
            <Switch checked={!!form.auto_renew} onCheckedChange={(v) => set('auto_renew', v)} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Cancellation terms</Label>
            <Textarea rows={2} value={form.cancellation_terms || ''} onChange={(e) => set('cancellation_terms', e.target.value)} placeholder="30 days' written notice; unused prepaid credit is not refunded." />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
            <Label className="text-sm">Account in use</Label>
            <Switch checked={!!form.is_active} onCheckedChange={(v) => set('is_active', v)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}