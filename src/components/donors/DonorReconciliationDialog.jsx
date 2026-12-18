import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatMoneyExact } from '@/lib/donorConstants';

const OVERLAP_OPTIONS = [
  { value: 'unknown', label: 'Not yet known — keep unresolved' },
  { value: 'none', label: 'Separate period — none of it is among the recorded gifts' },
  { value: 'full', label: 'All of it is already among the recorded gifts' },
  { value: 'partial', label: 'Part of it is separate — enter the confirmed amount' },
];

export default function DonorReconciliationDialog({ open, onOpenChange, donor }) {
  const qc = useQueryClient();
  const [overlap, setOverlap] = useState('unknown');
  const [confirmed, setConfirmed] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const importedTotal = Number(donor?.imported_total ?? donor?.historical_total) || 0;

  useEffect(() => {
    if (!open) return;
    setOverlap(donor?.historical_overlap || 'unknown');
    setConfirmed(donor?.confirmed_historical_total ? String(donor.confirmed_historical_total) : '');
    setNote(donor?.historical_reconciliation_note || '');
    setError('');
  }, [open, donor]);

  const save = useMutation({
    mutationFn: async () => {
      const res = await base44.functions.invoke('donorReconcile', {
        donor_id: donor.id,
        overlap,
        confirmed_amount: overlap === 'partial' || overlap === 'none' ? confirmed : 0,
        note,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donor.id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-recommendations', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.response?.data?.error || err?.message || 'Could not save the reconciliation decision.'),
  });

  const submit = () => {
    if (note.trim().length < 5) {
      setError('Add a short explanation or evidence for this decision.');
      return;
    }
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reconcile imported historical giving</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
            <div>Original imported total: <strong>{formatMoneyExact(importedTotal)}</strong></div>
            <div>Recorded gifts total: <strong>{formatMoneyExact(Number(donor?.recorded_total) || 0)}</strong></div>
            <p className="text-xs text-muted-foreground">
              The original imported values are preserved and never changed. Choose how the imported giving relates
              to the individually recorded gifts.
            </p>
          </div>

          <div>
            <Label>How does the imported giving relate to recorded gifts?</Label>
            <Select value={overlap} onValueChange={setOverlap}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {OVERLAP_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {(overlap === 'partial' || overlap === 'none') && (
            <div>
              <Label>
                {overlap === 'none'
                  ? 'Confirmed separate historical amount (defaults to the full imported total)'
                  : 'Confirmed separate historical amount'}
              </Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={confirmed}
                onChange={(e) => setConfirmed(e.target.value)}
                placeholder={overlap === 'none' ? String(importedTotal) : '0.00'}
              />
            </div>
          )}

          <div>
            <Label>Supporting evidence or explanation</Label>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Confirmed with the 2019 donor list export that the imported total covers 2015–2018 only." />
          </div>

          {overlap === 'unknown' && (
            <p className="text-xs text-amber-700">
              Choosing “Not yet known” keeps this record unresolved; no amount will be treated as separate historical giving.
            </p>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save decision'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}