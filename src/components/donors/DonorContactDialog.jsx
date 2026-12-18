import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const EMPTY = {
  full_name: '', position: '', email: '', phone: '', organization: '', is_primary: false, notes: '',
};

export default function DonorContactDialog({ open, onOpenChange, donorId, contact }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY, ...(contact || {}) });
    setError('');
  }, [open, contact]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        donor_id: donorId,
        full_name: form.full_name.trim(),
        position: (form.position || '').trim(),
        email: (form.email || '').trim(),
        phone: (form.phone || '').trim(),
        organization: (form.organization || '').trim(),
        is_primary: !!form.is_primary,
        notes: (form.notes || '').trim(),
      };
      if (payload.is_primary) {
        await base44.entities.DonorContact.updateMany(
          { donor_id: donorId, is_primary: true },
          { $set: { is_primary: false } }
        );
      }
      if (contact?.id) return base44.entities.DonorContact.update(contact.id, payload);
      return base44.entities.DonorContact.create({
        ...payload,
        created_by_name: user?.full_name || user?.email || '',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'contacts', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', donorId] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.message || 'Could not save this contact.'),
  });

  const submit = () => {
    if (!form.full_name?.trim()) { setError('Add the contact’s name.'); return; }
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{contact ? 'Edit contact' : 'Add contact'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Full name</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div>
              <Label>Position / role</Label>
              <Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Organization / affiliation</Label>
            <Input value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.is_primary} onChange={(e) => setForm({ ...form, is_primary: e.target.checked })} />
            Primary contact for this donor
          </label>
          <div>
            <Label>Notes</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save contact'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}