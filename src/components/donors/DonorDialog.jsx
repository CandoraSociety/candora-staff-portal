import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GIVING_LEVELS, DONOR_TYPES } from '@/lib/donorConstants';

const EMPTY = {
  first_name: '', last_name: '', organization: '', donor_type: 'individual',
  email: '', phone: '', address: '', city: '', province: '', postal_code: '',
  giving_level: 'prospect', preferred_communication: 'email',
  receipt_preference: 'email', do_not_contact: false, notes: '',
  is_business: false, opt_out_public_recognition: false, needs_review: false,
  recurring_arrangement_verified: false, recurring_arrangement_note: '',
  tags: [],
};

const EDITABLE = [
  'first_name', 'last_name', 'organization', 'donor_type', 'email', 'phone',
  'address', 'city', 'province', 'postal_code', 'giving_level', 'receipt_preference',
  'preferred_communication', 'notes', 'needs_review', 'do_not_contact', 'is_business',
  'opt_out_public_recognition', 'recurring_arrangement_verified', 'recurring_arrangement_note', 'tags',
];

const FIELD_LABELS = {
  first_name: 'First name', last_name: 'Last name', organization: 'Organization', donor_type: 'Donor type',
  email: 'Email', phone: 'Phone', address: 'Address', city: 'City', province: 'Province',
  postal_code: 'Postal code', giving_level: 'Giving level', receipt_preference: 'Receipts',
  preferred_communication: 'Preferred communication', notes: 'Notes', needs_review: 'Needs review',
  do_not_contact: 'Do not contact', is_business: 'Business donor', opt_out_public_recognition: 'Opt out of recognition',
  recurring_arrangement_verified: 'Verified recurring arrangement',
  recurring_arrangement_note: 'Recurring arrangement note',
  tags: 'Tags',
};

const norm = (v) => {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.map((item) => String(item).trim()).filter(Boolean).join('|');
  return typeof v === 'string' ? v.trim() : v;
};

export default function DonorDialog({ open, onOpenChange, donor }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [original, setOriginal] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      const base = { ...EMPTY, ...(donor || {}) };
      setForm(base);
      setOriginal(donor?.id ? { ...base } : null);
      setError('');
    }
  }, [open, donor]);

  const save = useMutation({
    mutationFn: async (data) => {
      if (!donor?.id) return base44.entities.Donor.create(data);
      // Only the fields the user actually changed are sent. Before saving, the
      // current record is re-read and checked: if one of those fields changed
      // since this dialog opened, stop instead of overwriting a newer edit.
      const fresh = await base44.entities.Donor.get(donor.id);
      const conflicts = Object.keys(data).filter((key) => norm(fresh?.[key]) !== norm(original?.[key]));
      if (conflicts.length) {
        const labels = conflicts.map((k) => FIELD_LABELS[k] || k).join(', ');
        throw new Error(`Someone else changed this donor (${labels}) since you opened this form. Close and reopen it to see the latest details before saving.`);
      }
      return base44.entities.Donor.update(donor.id, data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor', 'groups'] });
      if (donor?.id) qc.invalidateQueries({ queryKey: ['donor', donor.id] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.message || 'Could not save this donor.'),
  });

  const submit = () => {
    if (!form.last_name?.trim() && !form.organization?.trim()) {
      setError('Add a last name or an organization name.');
      return;
    }
    const cleaned = {};
    EDITABLE.forEach((key) => { cleaned[key] = norm(form[key]); });

    if (donor?.id) {
      const changed = {};
      EDITABLE.forEach((key) => {
        if (norm(cleaned[key]) !== norm(original?.[key])) changed[key] = cleaned[key];
      });
      if (Object.keys(changed).length === 0) {
        onOpenChange(false);
        return;
      }
      save.mutate(changed);
      return;
    }
    save.mutate(cleaned);
  };

  const field = (key, label, props = {}) => (
    <div>
      <Label>{label}</Label>
      <Input value={form[key] || ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{donor ? 'Edit donor' : 'Add donor'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            {field('first_name', 'First name')}
            {field('last_name', 'Last name')}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {field('organization', 'Organization')}
            <div>
              <Label>Donor type</Label>
              <Select value={form.donor_type} onValueChange={(v) => setForm({ ...form, donor_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DONOR_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {field('email', 'Email', { type: 'email' })}
            {field('phone', 'Phone')}
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            {field('address', 'Address')}
            {field('city', 'City')}
            {field('province', 'Province')}
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            {field('postal_code', 'Postal code')}
            <div>
              <Label>Giving level</Label>
              <Select value={form.giving_level} onValueChange={(v) => setForm({ ...form, giving_level: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(GIVING_LEVELS).map(([value, meta]) => (
                    <SelectItem key={value} value={value}>{meta.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Receipts</Label>
              <Select value={form.receipt_preference} onValueChange={(v) => setForm({ ...form, receipt_preference: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="mail">Mail</SelectItem>
                  <SelectItem value="none">No receipts</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Preferred communication</Label>
            <Select value={form.preferred_communication || 'email'} onValueChange={(v) => setForm({ ...form, preferred_communication: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="phone">Phone</SelectItem>
                <SelectItem value="mail">Mail</SelectItem>
                <SelectItem value="none">No preference</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Tags (comma separated)</Label>
            <Input
              value={(form.tags || []).join(', ')}
              onChange={(e) => setForm({
                ...form,
                tags: e.target.value.split(',').map((tag) => tag.trim()).filter(Boolean),
              })}
              placeholder="e.g. Christmas campaign, volunteer, board connection"
            />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea rows={3} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!form.recurring_arrangement_verified}
              onChange={(e) => setForm({ ...form, recurring_arrangement_verified: e.target.checked })}
            />
            Verified recurring giving arrangement
          </label>
          {form.recurring_arrangement_verified && (
            <div>
              <Label>Recurring arrangement note</Label>
              <Input
                value={form.recurring_arrangement_note || ''}
                onChange={(e) => setForm({ ...form, recurring_arrangement_note: e.target.value })}
                placeholder="e.g. Monthly pre-authorized gift confirmed with donor"
              />
            </div>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!form.needs_review}
              onChange={(e) => setForm({ ...form, needs_review: e.target.checked })}
            />
            Needs review (new donor — decide before future campaigns)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!form.do_not_contact}
              onChange={(e) => setForm({ ...form, do_not_contact: e.target.checked })}
            />
            Do not contact this donor
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!form.is_business}
              onChange={(e) => setForm({ ...form, is_business: e.target.checked })}
            />
            This donor is a business
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!form.opt_out_public_recognition}
              onChange={(e) => setForm({ ...form, opt_out_public_recognition: e.target.checked })}
            />
            Opt out of public recognition
          </label>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save donor'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}