import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DONATION_TYPES, PAYMENT_METHODS, donorName } from '@/lib/donorConstants';

const today = () => new Date().toISOString().slice(0, 10);

export default function DonationDialog({ open, onOpenChange, donation, donors = [], campaigns = [], defaultDonorId }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const linkedDonor = donation?.donor_id
      ? donors.find((d) => d.id === donation.donor_id)
      : donors.find((d) => d.id === defaultDonorId);
    setForm({
      donor_id: defaultDonorId || '',
      amount: '',
      donation_date: today(),
      donation_type: 'one_time',
      payment_method: 'e_transfer',
      campaign_id: '',
      receipt_issued: false,
      receipt_number: '',
      notes: '',
      new_first_name: '',
      new_last_name: '',
      new_organization: '',
      new_email: '',
      new_phone: '',
      is_business: !!linkedDonor?.is_business,
      opt_out_public_recognition: !!linkedDonor?.opt_out_public_recognition,
      ...(donation || {}),
      amount: donation?.amount ?? '',
    });
  }, [open, donation, defaultDonorId]);

  const addingDonor = form.donor_id === '__new__';
  const isOnlineGift = donation?.source === 'online_campaign';

  const save = useMutation({
    mutationFn: async ({ donationPayload, donorPatch, newDonor }) => {
      let donorId = donationPayload.donor_id;
      let donorNameValue = donationPayload.donor_name;
      if (newDonor) {
        const created = await base44.entities.Donor.create(newDonor);
        donorId = created.id;
        donorNameValue = donorName(created);
      } else if (donorPatch) {
        await base44.entities.Donor.update(donorId, donorPatch);
      }
      const payload = { ...donationPayload, donor_id: donorId, donor_name: donorNameValue };
      // The gift is written through the authorized gift function, which also
      // recalculates the affected donor summaries (both donors on reassignment).
      const res = await base44.functions.invoke('donorGift', {
        action: donation?.id ? 'update' : 'create',
        donation_id: donation?.id,
        donation: payload,
      });
      return res.data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['donations'] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor'] });
      qc.invalidateQueries({ queryKey: ['donor-recommendations'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      if (data?.summary_sync === 'failed') {
        setError('The gift was saved, but the donor summary could not be updated automatically. An administrator has been notified and the nightly check will repair it.');
        return;
      }
      onOpenChange(false);
    },
    onError: (err) => setError(err?.message || 'Could not save this gift.'),
  });

  const submit = () => {
    if (!form.donor_id) { setError('Choose the donor this gift belongs to, or add a new donor.'); return; }
    if (!isOnlineGift && (!form.amount || Number(form.amount) <= 0)) { setError('Enter a gift amount greater than zero.'); return; }

    let newDonor = null;
    if (addingDonor) {
      const organization = (form.new_organization || '').trim();
      if (form.is_business && !organization) { setError('Enter the business name.'); return; }
      if (!form.is_business && !(form.new_last_name || '').trim()) { setError('Enter the new donor’s last name.'); return; }
      newDonor = {
        first_name: (form.new_first_name || '').trim(),
        last_name: (form.new_last_name || '').trim(),
        organization,
        donor_type: form.is_business ? 'corporate' : 'individual',
        email: (form.new_email || '').trim(),
        phone: (form.new_phone || '').trim(),
        giving_level: 'new',
        is_business: !!form.is_business,
        opt_out_public_recognition: !!form.opt_out_public_recognition,
      };
    }

    const donor = donors.find((d) => d.id === form.donor_id);
    const campaign = campaigns.find((c) => c.id === form.campaign_id);
    save.mutate({
      newDonor,
      donorPatch: addingDonor ? null : {
        is_business: !!form.is_business,
        opt_out_public_recognition: !!form.opt_out_public_recognition,
      },
      donationPayload: {
        donor_id: addingDonor ? '' : form.donor_id,
        donor_name: donor ? donorName(donor) : form.donor_name || '',
        ...(isOnlineGift ? {} : { amount: Number(form.amount) }),
        donation_date: form.donation_date,
        donation_type: form.donation_type,
        payment_method: form.payment_method,
        campaign_id: form.campaign_id || '',
        campaign_name: campaign?.name || '',
        receipt_issued: !!form.receipt_issued,
        receipt_number: form.receipt_number || '',
        receipt_date: form.receipt_issued ? form.receipt_date || form.donation_date : '',
        in_kind_description: form.in_kind_description || '',
        in_kind_value: form.in_kind_value ? Number(form.in_kind_value) : undefined,
        ...(isOnlineGift ? {
          donor_email: form.donor_email || '',
          gift_message: form.gift_message || '',
          is_anonymous: !!form.is_anonymous,
        } : {}),
        notes: form.notes || '',
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{donation ? 'Edit gift' : 'Record a gift'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Donor</Label>
            <Select
              value={form.donor_id}
              onValueChange={(v) => {
                const picked = donors.find((d) => d.id === v);
                setForm({
                  ...form,
                  donor_id: v,
                  is_business: v === '__new__' ? form.is_business : !!picked?.is_business,
                  opt_out_public_recognition: v === '__new__' ? form.opt_out_public_recognition : !!picked?.opt_out_public_recognition,
                });
              }}
            >
              <SelectTrigger><SelectValue placeholder="Choose a donor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__new__">+ New donor</SelectItem>
                {donors.map((d) => <SelectItem key={d.id} value={d.id}>{donorName(d)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!form.is_business}
                onChange={(e) => setForm({ ...form, is_business: e.target.checked })} />
              This gift is from a business
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!form.opt_out_public_recognition}
                onChange={(e) => setForm({ ...form, opt_out_public_recognition: e.target.checked })} />
              Opt out of public recognition
            </label>
          </div>

          {addingDonor && (
            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-xs text-muted-foreground">
                This new donor will be added to the donor list when you save the gift.
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>First name</Label>
                  <Input value={form.new_first_name || ''}
                    onChange={(e) => setForm({ ...form, new_first_name: e.target.value })} />
                </div>
                <div>
                  <Label>Last name</Label>
                  <Input value={form.new_last_name || ''}
                    onChange={(e) => setForm({ ...form, new_last_name: e.target.value })} />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>{form.is_business ? 'Business name' : 'Organization (optional)'}</Label>
                  <Input value={form.new_organization || ''}
                    onChange={(e) => setForm({ ...form, new_organization: e.target.value })} />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input type="email" value={form.new_email || ''}
                    onChange={(e) => setForm({ ...form, new_email: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={form.new_phone || ''}
                  onChange={(e) => setForm({ ...form, new_phone: e.target.value })} />
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Amount (CAD)</Label>
              <Input type="number" min="0" step="0.01" value={form.amount}
                disabled={isOnlineGift}
                onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              {isOnlineGift && (
                <p className="text-xs text-muted-foreground mt-1">
                  Paid through the donation page — the amount can’t be changed.
                </p>
              )}
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={form.donation_date}
                onChange={(e) => setForm({ ...form, donation_date: e.target.value })} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Gift type</Label>
              <Select value={form.donation_type} onValueChange={(v) => setForm({ ...form, donation_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DONATION_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Payment method</Label>
              <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Campaign</Label>
            <Select value={form.campaign_id || 'none'} onValueChange={(v) => setForm({ ...form, campaign_id: v === 'none' ? '' : v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No campaign (general giving)</SelectItem>
                {campaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.receipt_issued}
              onChange={(e) => setForm({ ...form, receipt_issued: e.target.checked })} />
            Tax receipt issued
          </label>
          {form.receipt_issued && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Receipt number</Label>
                <Input value={form.receipt_number || ''} onChange={(e) => setForm({ ...form, receipt_number: e.target.value })} />
              </div>
              <div>
                <Label>Receipt date</Label>
                <Input type="date" value={form.receipt_date || ''} onChange={(e) => setForm({ ...form, receipt_date: e.target.value })} />
              </div>
            </div>
          )}

          {isOnlineGift && (
            <>
              <div>
                <Label>Donor email (from checkout)</Label>
                <Input type="email" value={form.donor_email || ''}
                  onChange={(e) => setForm({ ...form, donor_email: e.target.value })} />
              </div>
              <div>
                <Label>Gift message</Label>
                <Textarea rows={2} value={form.gift_message || ''}
                  onChange={(e) => setForm({ ...form, gift_message: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!form.is_anonymous}
                  onChange={(e) => setForm({ ...form, is_anonymous: e.target.checked })} />
                Supporter asked to give anonymously
              </label>
            </>
          )}

          <div>
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save gift'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}