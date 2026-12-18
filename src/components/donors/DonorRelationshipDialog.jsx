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
  { value: 'spouse', label: 'Spouse' },
  { value: 'family', label: 'Family' },
  { value: 'friend', label: 'Friend' },
  { value: 'colleague', label: 'Colleague' },
  { value: 'employer', label: 'Employer' },
  { value: 'employee', label: 'Employee' },
  { value: 'board', label: 'Board connection' },
  { value: 'volunteer', label: 'Volunteer connection' },
  { value: 'organization', label: 'Organization' },
  { value: 'other', label: 'Other' },
];

const EMPTY = { related_name: '', relationship_type: 'other', notes: '' };

export default function DonorRelationshipDialog({ open, onOpenChange, donorId, relationship }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY, ...(relationship || {}) });
    setError('');
  }, [open, relationship]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        donor_id: donorId,
        related_name: form.related_name.trim(),
        relationship_type: form.relationship_type || 'other',
        notes: (form.notes || '').trim(),
      };
      if (relationship?.id) return base44.entities.DonorRelationship.update(relationship.id, payload);
      return base44.entities.DonorRelationship.create({
        ...payload,
        created_by_name: user?.full_name || user?.email || '',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'relationships', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', donorId] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.message || 'Could not save this relationship.'),
  });

  const submit = () => {
    if (!form.related_name?.trim()) { setError('Add the related person or organization.'); return; }
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{relationship ? 'Edit relationship' : 'Add relationship'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Related person or organization</Label>
            <Input value={form.related_name} onChange={(e) => setForm({ ...form, related_name: e.target.value })} />
          </div>
          <div>
            <Label>Relationship type</Label>
            <Select value={form.relationship_type} onValueChange={(v) => setForm({ ...form, relationship_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save relationship'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}