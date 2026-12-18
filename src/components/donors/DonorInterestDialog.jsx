import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const TYPES = [
  { value: 'program', label: 'Candora program' },
  { value: 'service', label: 'Service' },
  { value: 'community_initiative', label: 'Community initiative' },
  { value: 'campaign', label: 'Campaign' },
  { value: 'event', label: 'Event' },
  { value: 'cause', label: 'Cause / area of interest' },
  { value: 'other', label: 'Other' },
];

const EMPTY = { interest_type: 'other', name: '', notes: '' };

export default function DonorInterestDialog({ open, onOpenChange, donorId, interest }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY, ...(interest || {}) });
    setError('');
  }, [open, interest]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        donor_id: donorId,
        interest_type: form.interest_type || 'other',
        name: form.name.trim(),
        notes: (form.notes || '').trim(),
        source: 'recorded',
      };
      if (interest?.id) return base44.entities.DonorInterest.update(interest.id, payload);
      return base44.entities.DonorInterest.create({
        ...payload,
        created_by_name: user?.full_name || user?.email || '',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'interests', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', donorId] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.message || 'Could not save this interest.'),
  });

  const submit = () => {
    if (!form.name?.trim()) { setError('Add the interest or area of affinity.'); return; }
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{interest ? 'Edit interest' : 'Record interest'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Interest type</Label>
            <Select value={form.interest_type} onValueChange={(v) => setForm({ ...form, interest_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Interest or area of affinity</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Community Lunch, Kids Gift Shop, senior programming" />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save interest'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}