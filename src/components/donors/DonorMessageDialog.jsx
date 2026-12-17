import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const digitsOf = (phone) => String(phone || '').replace(/\D/g, '');
const hasEmail = (d) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email || '').trim());
const hasPhone = (d) => digitsOf(d.phone).length >= 10;

// Compose and send an email or text to donors from the Donor Management portal.
// Used by the Donors tab (the donors currently shown) and the Campaigns tab
// (the donors who gave to one campaign).
export default function DonorMessageDialog({ open, onOpenChange, channel = 'email', donors = [], context = '' }) {
  const isEmail = channel === 'email';
  const eligible = useMemo(
    () => (donors || []).filter((d) => !d.do_not_contact && (isEmail ? hasEmail(d) : hasPhone(d))),
    [donors, isEmail]
  );
  const eligibleKey = eligible.map((d) => d.id).join('|');

  const [selected, setSelected] = useState({});
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const initial = {};
    eligible.forEach((d) => { initial[d.id] = true; });
    setSelected(initial);
    setSubject('');
    setMessage('');
    setResults(null);
    setError('');
    setSending(false);
    setProgress({ done: 0, total: 0 });
  }, [open, channel, eligibleKey]);

  const targets = eligible.filter((d) => selected[d.id]);
  const allSelected = eligible.length > 0 && targets.length === eligible.length;

  const toggle = (id) => setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  const selectAll = () => {
    const next = {};
    eligible.forEach((d) => { next[d.id] = true; });
    setSelected(next);
  };
  const clearAll = () => setSelected({});

  const send = async () => {
    if (!targets.length) { setError('Select at least one recipient.'); return; }
    if (isEmail && !subject.trim()) { setError('Add a subject line.'); return; }
    if (!message.trim()) { setError('Write the message to send.'); return; }
    setError('');
    setResults(null);
    setSending(true);
    setProgress({ done: 0, total: targets.length });
    try {
      if (isEmail) {
        const res = await base44.functions.invoke('sendDonorEmail', {
          recipients: targets.map((d) => ({ email: String(d.email || '').trim(), name: d.name || '' })),
          subject: subject.trim(),
          message: message.trim(),
        });
        const data = res?.data || {};
        if (data.error) throw new Error(data.error);
        const failures = (data.results || [])
          .filter((r) => !r.ok)
          .map((r) => ({ name: r.name || r.email, reason: r.reason || 'Could not send' }));
        setResults({ sent: data.sent || 0, failures });
      } else {
        const failures = [];
        let sent = 0;
        for (let i = 0; i < targets.length; i += 1) {
          const d = targets[i];
          try {
            const res = await base44.functions.invoke('sendSms', { to: d.phone, body: message.trim() });
            if (res?.data?.error) throw new Error(res.data.error);
            sent += 1;
          } catch (err) {
            failures.push({ name: d.name || d.phone, reason: err?.message || 'Could not send' });
          }
          setProgress({ done: i + 1, total: targets.length });
        }
        setResults({ sent, failures });
      }
    } catch (err) {
      setError(err?.message || 'Could not send the message.');
    } finally {
      setSending(false);
    }
  };

  const title = `${isEmail ? 'Send email' : 'Send text'}${context ? ` — ${context}` : ''}`;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!sending) onOpenChange(v); }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {eligible.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {isEmail
                ? 'None of these donors has an email address on file.'
                : 'None of these donors has a phone number on file.'}
            </p>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label>Recipients ({targets.length} of {eligible.length})</Label>
                <div className="flex gap-2">
                  <button type="button" className="text-xs text-primary hover:underline" onClick={allSelected ? clearAll : selectAll}>
                    {allSelected ? 'Clear all' : 'Select all'}
                  </button>
                </div>
              </div>
              <div className="max-h-44 overflow-y-auto rounded-md border divide-y">
                {eligible.map((d) => (
                  <label key={d.id} className="flex items-center gap-2.5 px-3 py-2 text-sm cursor-pointer hover:bg-muted/50">
                    <Checkbox
                      checked={!!selected[d.id]}
                      onCheckedChange={() => toggle(d.id)}
                      disabled={sending}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="font-medium">{d.name || '—'}</span>
                      <span className="block text-xs text-muted-foreground truncate">{isEmail ? d.email : d.phone}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {isEmail && (
              <div>
                <Label>Subject</Label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={sending} />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <Label>Message</Label>
                {!isEmail && (
                  <span className="text-xs text-muted-foreground">{message.length} characters</span>
                )}
              </div>
              <Textarea
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={sending}
                placeholder={isEmail ? 'Write your message to the donors…' : 'Write the text message…'}
              />
              {!isEmail && (
                <p className="text-xs text-muted-foreground mt-1">
                  Each donor receives this message as an individual text from the Candora number.
                </p>
              )}
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            {results && (
              <div className="rounded-md border p-3 text-sm space-y-1.5">
                <p className="font-medium">
                  Sent to {results.sent} {results.sent === 1 ? 'recipient' : 'recipients'}.
                  {results.failures.length > 0 && ` ${results.failures.length} failed.`}
                </p>
                {results.failures.map((f, i) => (
                  <p key={i} className="text-xs text-destructive">
                    {f.name}: {f.reason}
                  </p>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
                {results ? 'Close' : 'Cancel'}
              </Button>
              <Button onClick={send} disabled={sending || targets.length === 0}>
                {sending
                  ? (isEmail ? 'Sending…' : `Sending ${progress.done + 1} of ${progress.total}…`)
                  : (isEmail ? 'Send email' : 'Send text')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}