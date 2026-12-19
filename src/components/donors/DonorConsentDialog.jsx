import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2, Plus } from 'lucide-react';

const CHANNELS = [
  { value: 'all', label: 'All channels' },
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'Text message' },
  { value: 'phone', label: 'Phone' },
  { value: 'mail', label: 'Mail' },
];
const PURPOSES = [
  { value: 'all', label: 'All purposes' },
  { value: 'transactional', label: 'Transactional' },
  { value: 'relationship_stewardship', label: 'Relationship and stewardship' },
  { value: 'charitable_fundraising', label: 'Charitable fundraising (email exemption; text requires express consent)' },
  { value: 'fundraising_promotional', label: 'Promotional (text requires express consent)' },
  { value: 'other', label: 'Other' },
];
const STATUSES = [
  { value: 'express', label: 'Express consent' },
  { value: 'implied', label: 'Implied consent' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'unknown', label: 'Unknown' },
];
const STATUS_CLASS = {
  express: 'bg-emerald-100 text-emerald-700',
  implied: 'bg-blue-100 text-blue-700',
  withdrawn: 'bg-rose-100 text-rose-700',
  unknown: 'bg-muted text-muted-foreground',
};

export default function DonorConsentDialog({ open, onOpenChange, donor }) {
  const qc = useQueryClient();
  const [channel, setChannel] = useState('all');
  const [purpose, setPurpose] = useState('all');
  const [status, setStatus] = useState('unknown');
  const [recordedAt, setRecordedAt] = useState('');
  const [qualifyingEventDate, setQualifyingEventDate] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [source, setSource] = useState('');
  const [evidence, setEvidence] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dnc, setDnc] = useState(!!donor?.do_not_contact);

  const { data: consents = [] } = useQuery({
    queryKey: ['donor', 'consents', donor?.id],
    queryFn: () => base44.entities.DonorConsent.filter({ donor_id: donor.id }, { sort: '-recorded_at', limit: 200 }),
    enabled: open && !!donor?.id,
  });

  const toggleDnc = useMutation({
    mutationFn: async () => {
      const res = await base44.functions.invoke('donorAdmin', {
        action: 'setDoNotContact',
        donor_id: donor.id,
        do_not_contact: !dnc,
        reason: !dnc ? 'Set from communication preferences' : 'Cleared from communication preferences',
      });
      return res.data;
    },
    onSuccess: (data) => {
      setDnc(!!data?.donor?.do_not_contact);
      qc.invalidateQueries({ queryKey: ['donor', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'consents', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donor.id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
    },
  });

  useEffect(() => {
    if (!open) return;
    setDnc(!!donor?.do_not_contact);
    setChannel('all');
    setPurpose('all');
    setStatus('unknown');
    setRecordedAt(new Date().toISOString().slice(0, 10));
    setQualifyingEventDate('');
    setExpiresAt('');
    setSource('');
    setEvidence('');
    setNotes('');
    setError('');
  }, [open, donor?.id, donor?.do_not_contact]);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await base44.functions.invoke('donorCommunication', {
        action: 'recordConsent',
        donor_id: donor.id,
        channel,
        purpose,
        status,
        recorded_at: recordedAt ? new Date(`${recordedAt}T12:00:00`).toISOString() : new Date().toISOString(),
        qualifying_event_date: qualifyingEventDate || '',
        expires_at: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : '',
        source: source.trim(),
        evidence: evidence.trim(),
        notes: notes.trim(),
      });
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      qc.invalidateQueries({ queryKey: ['donor', 'consents', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      setSource('');
      setEvidence('');
      setNotes('');
      setQualifyingEventDate('');
      setExpiresAt('');
      setStatus('unknown');
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not save this consent record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Communication preferences & consent</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {dnc && (
            <div className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 flex flex-wrap items-center justify-between gap-2">
              <span>General do-not-contact is currently set on this donor. No communication is eligible until it is cleared by an authorized staff member. Official tax receipts remain issued and retained.</span>
              <Button variant="outline" size="sm" onClick={() => toggleDnc.mutate()} disabled={toggleDnc.isPending}>Clear do-not-contact</Button>
            </div>
          )}
          {donor && !dnc && (
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => toggleDnc.mutate()} disabled={toggleDnc.isPending}>Set general do-not-contact</Button>
            </div>
          )}

          <div className="rounded-lg border p-4 space-y-3">
            <div className="text-sm font-semibold">Record a consent decision</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Channel</Label>
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CHANNELS.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Purpose</Label>
                <Select value={purpose} onValueChange={setPurpose}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PURPOSES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <Label>Consent status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Date recorded</Label>
                <Input type="date" value={recordedAt} onChange={(e) => setRecordedAt(e.target.value)} />
              </div>
              <div>
                <Label>Qualifying event date</Label>
                <Input type="date" value={qualifyingEventDate} onChange={(e) => setQualifyingEventDate(e.target.value)} />
              </div>
              <div>
                <Label>Expiry (implied consent)</Label>
                <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Implied consent expires two years after the most recent qualifying donation or other documented qualifying event. Express consent remains valid until withdrawn.
            </p>
            <div>
              <Label>Source</Label>
              <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. signed form, email request, phone conversation, SMS STOP" />
            </div>
            <div>
              <Label>Supporting evidence or reference</Label>
              <Input value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="e.g. Email dated 2026-11-04 requesting no campaign mail" />
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex justify-end">
              <Button onClick={save} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                Add consent record
              </Button>
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold mb-2">Consent history</div>
            {consents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No consent records yet. Charitable fundraising email may rely on the registered charity fundraising exemption unless the donor has opted out; non-commercial relationship and stewardship outreach may proceed where consent is unknown; promotional email and all fundraising or promotional texts require valid consent.</p>
            ) : (
              <div className="rounded-md border divide-y max-h-72 overflow-y-auto">
                {consents.map((c) => (
                  <div key={c.id} className="p-3 text-sm space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={STATUS_CLASS[c.status] || STATUS_CLASS.unknown}>{STATUSES.find((s) => s.value === c.status)?.label || c.status}</Badge>
                      <span className="font-medium capitalize">{c.channel === 'all' ? 'All channels' : c.channel}</span>
                      <span className="text-muted-foreground">· {PURPOSES.find((p) => p.value === c.purpose)?.label || c.purpose}</span>
                      <span className="text-xs text-muted-foreground ml-auto">{c.recorded_at ? moment(c.recorded_at).format('MMM D, YYYY') : ''}</span>
                    </div>
                    {c.source && <div className="text-xs text-muted-foreground">Source: {c.source}{c.recorded_by_name ? ` · ${c.recorded_by_name}` : ''}</div>}
                    {c.expires_at && <div className="text-xs text-muted-foreground">Expires: {moment(c.expires_at).format('MMM D, YYYY')}</div>}
                    {c.withdrawn_at && <div className="text-xs text-rose-700">Withdrawn: {moment(c.withdrawn_at).format('MMM D, YYYY')}</div>}
                    {c.evidence && <div className="text-xs text-muted-foreground">Evidence: {c.evidence}</div>}
                    {c.notes && <div className="text-xs text-muted-foreground">{c.notes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}