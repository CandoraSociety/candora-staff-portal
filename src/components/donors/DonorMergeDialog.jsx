import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { donorName, formatMoneyExact } from '@/lib/donorConstants';

const COMPARE_FIELDS = [
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'organization', label: 'Organization' },
  { key: 'donor_type', label: 'Donor type' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'address', label: 'Address' },
  { key: 'city', label: 'City' },
  { key: 'province', label: 'Province' },
  { key: 'postal_code', label: 'Postal code' },
  { key: 'preferred_communication', label: 'Preferred communication' },
  { key: 'receipt_preference', label: 'Receipt preference' },
  { key: 'assigned_to_name', label: 'Assigned staff' },
];

const CONFLICT_FIELDS = ['first_name', 'last_name', 'organization', 'donor_type', 'email', 'phone', 'address', 'city', 'province', 'postal_code', 'preferred_communication', 'receipt_preference', 'assigned_to_name'];

function displayValue(value) {
  if (value === undefined || value === null || value === '') return '—';
  return String(value).replace(/_/g, ' ');
}

export default function DonorMergeDialog({ open, onOpenChange, review, onMerged }) {
  const qc = useQueryClient();
  const donorA = review?.donor_a || null;
  const donorB = review?.donor_b || null;
  const [survivorId, setSurvivorId] = useState('');
  const [decisions, setDecisions] = useState({});
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSurvivorId(donorA?.id || '');
    setDecisions({});
    setConfirmed(false);
    setBusy(false);
    setError('');
  }, [open, donorA?.id, donorB?.id]);

  const survivor = survivorId === donorB?.id ? donorB : donorA;
  const merged = survivorId === donorB?.id ? donorA : donorB;
  const conflicts = useMemo(() => CONFLICT_FIELDS.filter((field) => String(survivor?.[field] ?? '') !== String(merged?.[field] ?? '')), [survivor, merged]);

  const setDecision = (field, value) => setDecisions((prev) => ({ ...prev, [field]: value }));

  const submit = async () => {
    if (!survivor?.id || !merged?.id || !confirmed) return;
    setBusy(true);
    setError('');
    try {
      const res = await base44.functions.invoke('donorAdmin', {
        action: 'merge',
        survivor_id: survivor.id,
        merged_id: merged.id,
        decisions,
        confirm: true,
      });
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor-recommendations'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor-admin'] });
      qc.invalidateQueries({ queryKey: ['donor-admin', 'duplicates'] });
      if (onMerged) onMerged(data);
      onOpenChange(false);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'The donor merge could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  if (!donorA || !donorB) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-amber-600" /> Merge donor records</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 space-y-1">
            <p className="font-medium">Review both records carefully before merging.</p>
            <p>The surviving record keeps its donor id. The other record is archived with a reference to the survivor and is not deleted. Donation amounts and financial values are never changed.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {[donorA, donorB].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => { setSurvivorId(d.id); setDecisions({}); setConfirmed(false); }}
                className={`rounded-lg border p-3 text-left transition-colors ${survivorId === d.id ? 'border-primary ring-2 ring-primary/20' : 'hover:bg-muted/40'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{donorName(d) || 'Donor'}</span>
                  {survivorId === d.id && <Badge className="bg-primary/20 text-foreground">Surviving record</Badge>}
                </div>
                <div className="mt-1 text-xs text-muted-foreground space-y-0.5">
                  <div>{d.email || 'No email'} · {d.phone || 'No phone'}</div>
                  <div>Recorded lifetime: {formatMoneyExact(d.recorded_total || 0)} · {Number(d.recorded_gift_count) || 0} gifts</div>
                  <div>Imported historical: {formatMoneyExact(d.imported_total ?? d.historical_total ?? 0)} · {d.historical_status || 'none'}</div>
                  <div>Do not contact: {d.do_not_contact ? 'Yes' : 'No'} · Archived: {d.archived ? 'Yes' : 'No'}</div>
                </div>
              </button>
            ))}
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-2">Conflict resolution</h3>
            <div className="rounded-md border divide-y">
              {COMPARE_FIELDS.map((field) => {
                const a = survivor?.[field.key];
                const b = merged?.[field.key];
                const conflict = String(a ?? '') !== String(b ?? '');
                return (
                  <div key={field.key} className="grid sm:grid-cols-[160px_1fr_1fr] gap-2 px-3 py-2 text-sm items-center">
                    <div className="text-muted-foreground">{field.label}</div>
                    <div className="break-words"><span className="text-xs text-muted-foreground sm:hidden">Survivor: </span>{displayValue(a)}</div>
                    <div className="break-words">
                      <span className="text-xs text-muted-foreground sm:hidden">Merged: </span>{displayValue(b)}
                      {conflict && (
                        <div className="mt-1">
                          <Select value={decisions[field.key] || 'survivor'} onValueChange={(v) => setDecision(field.key, v)}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="survivor">Use surviving record value</SelectItem>
                              <SelectItem value="merged">Use merged record value</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {conflicts.length > 0 && (
            <div className="text-xs text-muted-foreground">
              {conflicts.length} conflicting field{conflicts.length === 1 ? '' : 's'}. By default the surviving record is kept unless you choose the merged value.
            </div>
          )}

          <div className="rounded-md border p-3 text-sm space-y-1.5">
            <div className="font-semibold">What the merge will preserve and do</div>
            <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
              <li>All recorded donations and financial values stay unchanged and are reassigned to the surviving donor.</li>
              <li>Contacts, relationships, interests, notes, tasks, communication history, manual group memberships, stewardship recommendations and consent records are reassigned.</li>
              <li>Tags are combined. General do-not-contact and opt-out flags use the more restrictive setting.</li>
              <li>Imported historical totals are never automatically added together. Conflicting historical giving is marked for reconciliation review.</li>
              <li>The merged donor is archived with a permanent reference to the surviving record and the merge history is recorded.</li>
              <li>Donor summaries, classifications, group membership and stewardship recommendations are recalculated after the merge.</li>
            </ul>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <label className="flex items-start gap-2 rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
            <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} disabled={busy} />
            <span>I understand this is a consequential merge and confirm that {donorName(merged) || 'this donor'} should be merged into {donorName(survivor) || 'the surviving donor'}.</span>
          </label>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            <Button variant="destructive" onClick={submit} disabled={busy || !confirmed}>
              {busy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Merging…</> : 'Merge donors'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}