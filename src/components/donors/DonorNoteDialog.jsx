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
import { orgToday } from '@/lib/orgDate';

const TYPES = [
  { value: 'conversation', label: 'Conversation' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'correspondence', label: 'Correspondence' },
  { value: 'visit', label: 'Visit' },
  { value: 'general', label: 'General note' },
];

const EMPTY = { note_type: 'general', subject: '', body: '', occurred_at: orgToday() };

export default function DonorNoteDialog({ open, onOpenChange, donorId, note }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY, ...(note || {}), occurred_at: note?.occurred_at || note?.created_date?.slice(0, 10) || orgToday() });
    setError('');
  }, [open, note]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        donor_id: donorId,
        note_type: form.note_type || 'general',
        subject: (form.subject || '').trim(),
        body: form.body.trim(),
        occurred_at: form.occurred_at || orgToday(),
      };
      if (note?.id) {
        return base44.entities.DonorNote.update(note.id, {
          ...payload,
          updated_by_name: user?.full_name || user?.email || '',
        });
      }
      return base44.entities.DonorNote.create({
        ...payload,
        author_id: user?.id || '',
        author_name: user?.full_name || user?.email || '',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'notes', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.message || 'Could not save this note.'),
  });

  const submit = () => {
    if (!form.body?.trim()) { setError('Write the note.'); return; }
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{note ? 'Edit note' : 'Add relationship note'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Note type</Label>
              <Select value={form.note_type} onValueChange={(v) => setForm({ ...form, note_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={form.occurred_at} onChange={(e) => setForm({ ...form, occurred_at: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Subject (optional)</Label>
            <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </div>
          <div>
            <Label>Note</Label>
            <Textarea rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save note'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}