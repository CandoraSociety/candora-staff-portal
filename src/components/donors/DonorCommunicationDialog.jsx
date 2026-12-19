import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mail, MessageSquare, Loader2 } from 'lucide-react';
import { DONOR_COMMUNICATION_TEMPLATES, renderDonorTemplate } from '@/lib/donorCommunicationTemplates';
import { donorName } from '@/lib/donorConstants';

const PURPOSE_OPTIONS = [
  { value: 'relationship_stewardship', label: 'Relationship and stewardship' },
  { value: 'transactional', label: 'Transactional (receipt, confirmation, acknowledgment)' },
  { value: 'charitable_fundraising', label: 'Charitable fundraising (email exemption; text requires express consent)' },
  { value: 'fundraising_promotional', label: 'Promotional (email requires consent; text requires express consent)' },
  { value: 'other', label: 'Other' },
];

const CONSENT_LABELS = {
  express: 'Express consent',
  implied: 'Valid implied consent',
  withdrawn: 'Withdrawn',
  unknown: 'Unknown',
  transactional_exemption: 'Transactional purpose',
  charitable_fundraising_exemption: 'Charitable fundraising exemption',
  non_commercial_stewardship: 'Non-commercial stewardship',
};

function samePurpose(a, b) {
  if (a === b) return true;
  const fundraising = ['charitable_fundraising', 'fundraising_promotional'];
  return fundraising.includes(a) && fundraising.includes(b);
}

function latestConsent(consents, channel, purpose) {
  return (consents || [])
    .filter((c) => (c.channel === channel || c.channel === 'all') && (samePurpose(c.purpose, purpose) || c.purpose === 'all'))
    .sort((a, b) => String(b.recorded_at || b.created_date || '').localeCompare(String(a.recorded_at || a.created_date || '')))[0] || null;
}

export default function DonorCommunicationDialog({ open, onOpenChange, donor, defaultChannel = 'email', defaultTaskId = '', defaultRecommendationId = '' }) {
  const qc = useQueryClient();
  const [channel, setChannel] = useState(defaultChannel);
  const [recipientMode, setRecipientMode] = useState('donor');
  const [contactId, setContactId] = useState('');
  const [templateKey, setTemplateKey] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [purpose, setPurpose] = useState('relationship_stewardship');
  const [taskId, setTaskId] = useState('');
  const [recommendationId, setRecommendationId] = useState('');
  const [markTaskComplete, setMarkTaskComplete] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const { data: contacts = [] } = useQuery({
    queryKey: ['donor', 'contacts', donor?.id],
    queryFn: () => base44.entities.DonorContact.filter({ donor_id: donor.id }, { sort: '-created_date', limit: 100 }),
    enabled: open && !!donor?.id,
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ['donor', 'open-tasks', donor?.id],
    queryFn: () => base44.entities.DonorTask.filter({ donor_id: donor.id, status: 'open' }, { sort: 'due_date', limit: 50 }),
    enabled: open && !!donor?.id,
  });
  const { data: recommendations = [] } = useQuery({
    queryKey: ['donor-recommendations', donor?.id],
    queryFn: () => base44.entities.DonorRecommendation.filter({ donor_id: donor.id, status: { $in: ['open', 'accepted'] } }, { sort: '-generated_at', limit: 50 }),
    enabled: open && !!donor?.id,
  });
  const { data: consents = [] } = useQuery({
    queryKey: ['donor', 'consents', donor?.id],
    queryFn: () => base44.entities.DonorConsent.filter({ donor_id: donor.id }, { sort: '-recorded_at', limit: 100 }),
    enabled: open && !!donor?.id,
  });

  useEffect(() => {
    if (!open) return;
    setChannel(defaultChannel === 'sms' ? 'sms' : 'email');
    setRecipientMode('donor');
    setContactId('');
    setTemplateKey('');
    setSubject('');
    setMessage('');
    setPurpose('relationship_stewardship');
    setTaskId(defaultTaskId || '');
    setRecommendationId(defaultRecommendationId || '');
    setMarkTaskComplete(false);
    setConfirmed(false);
    setSending(false);
    setResult(null);
    setError('');
  }, [open, donor?.id, defaultChannel, defaultTaskId, defaultRecommendationId]);

  const isEmail = channel === 'email';
  const contactOptions = useMemo(() => {
    return (contacts || [])
      .filter((c) => (isEmail ? String(c.email || '').trim() : String(c.phone || '').trim()))
      .sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) || String(a.full_name || '').localeCompare(String(b.full_name || '')));
  }, [contacts, isEmail]);

  const selectedContact = contactOptions.find((c) => c.id === contactId) || null;
  const recipient = recipientMode === 'contact' && selectedContact
    ? (isEmail ? selectedContact.email : selectedContact.phone)
    : (isEmail ? donor?.email : donor?.phone);
  const consentRecord = latestConsent(consents, channel, purpose);
  const smsFundraising = channel === 'sms' && ['charitable_fundraising', 'fundraising_promotional'].includes(purpose);
  const consentLabel = donor?.do_not_contact
    ? 'General do-not-contact is set'
    : consentRecord
      ? `${CONSENT_LABELS[consentRecord.status] || consentRecord.status}${consentRecord.expires_at ? ` · expires ${String(consentRecord.expires_at).slice(0, 10)}` : ''}${smsFundraising && consentRecord.status !== 'express' ? ' — not valid for fundraising or promotional texts' : ''}`
      : (smsFundraising ? 'No consent record — express consent is required for fundraising or promotional texts' : 'No consent record — server will apply the purpose rule');

  const applyTemplate = (key) => {
    setTemplateKey(key);
    const tpl = DONOR_COMMUNICATION_TEMPLATES.find((t) => t.key === key);
    if (!tpl) return;
    setSubject(tpl.subject || '');
    setMessage(tpl.body || '');
    setPurpose(tpl.purpose || 'relationship_stewardship');
    setConfirmed(false);
    setResult(null);
  };

  const previewSubject = renderDonorTemplate(subject, donor);
  const previewMessage = renderDonorTemplate(message, donor);

  const send = async () => {
    if (!recipient) { setError(isEmail ? 'This donor has no email address selected.' : 'This donor has no phone number selected.'); return; }
    if (isEmail && !subject.trim()) { setError('Add a subject line.'); return; }
    if (!message.trim()) { setError('Write the message to send.'); return; }
    if (!confirmed) { setError('Confirm the send before continuing.'); return; }
    setSending(true);
    setError('');
    setResult(null);
    try {
      const res = await base44.functions.invoke('donorCommunication', {
        action: 'sendIndividual',
        donor_id: donor.id,
        channel,
        contact_id: recipientMode === 'contact' ? contactId : '',
        subject: subject.trim(),
        message: message.trim(),
        template_key: templateKey,
        purpose,
        task_id: taskId,
        recommendation_id: recommendationId,
        mark_task_complete: markTaskComplete && !!taskId,
      });
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      setResult(data);
      setConfirmed(false);
      qc.invalidateQueries({ queryKey: ['donor', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'communications', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'consents', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'open-tasks', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'open-task-count', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor-tasks', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor-recommendations', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not send the message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!sending) onOpenChange(v); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEmail ? <Mail className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
            Send {isEmail ? 'email' : 'text'} to {donorName(donor) || 'donor'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Channel</Label>
              <Select value={channel} onValueChange={(v) => { setChannel(v); setContactId(''); setConfirmed(false); setResult(null); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="sms">Text message</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Purpose</Label>
              <Select value={purpose} onValueChange={(v) => { setPurpose(v); setConfirmed(false); setResult(null); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PURPOSE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-1">
            <div><span className="text-muted-foreground">Eligibility check: </span><strong>{consentLabel}</strong></div>
            <div><span className="text-muted-foreground">Recipient: </span><strong>{recipient || '—'}</strong></div>
            <p className="text-muted-foreground">The server re-checks do-not-contact, consent, the charitable fundraising exemption and contact validity when you send.</p>
          </div>

          {contactOptions.length > 0 && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Send to</Label>
                <Select value={recipientMode} onValueChange={(v) => { setRecipientMode(v); setConfirmed(false); setResult(null); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="donor">Donor record ({isEmail ? donor?.email || 'no email' : donor?.phone || 'no phone'})</SelectItem>
                    <SelectItem value="contact">Associated contact</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {recipientMode === 'contact' && (
                <div>
                  <Label>Contact</Label>
                  <Select value={contactId} onValueChange={(v) => { setContactId(v); setConfirmed(false); setResult(null); }}>
                    <SelectTrigger><SelectValue placeholder="Choose a contact" /></SelectTrigger>
                    <SelectContent>
                      {contactOptions.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.full_name}{c.is_primary ? ' (primary)' : ''} · {isEmail ? c.email : c.phone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          <div>
            <Label>Template</Label>
            <Select value={templateKey} onValueChange={applyTemplate}>
              <SelectTrigger><SelectValue placeholder="Start from a donor communication template" /></SelectTrigger>
              <SelectContent>
                {DONOR_COMMUNICATION_TEMPLATES.map((t) => (
                  <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">Templates are editable before sending. Personalization uses reliable donor fields only.</p>
          </div>

          {isEmail && (
            <div>
              <Label>Subject</Label>
              <Input value={subject} onChange={(e) => { setSubject(e.target.value); setConfirmed(false); setResult(null); }} disabled={sending} />
            </div>
          )}

          <div>
            <Label>Message</Label>
            <Textarea rows={8} value={message} onChange={(e) => { setMessage(e.target.value); setConfirmed(false); setResult(null); }} disabled={sending}
              placeholder="Write the message. You can use {{first_name}}, {{last_name}}, {{donor_name}}, {{organization}}, {{total_giving}}, {{last_gift_date}} and {{assigned_staff}}." />
            <p className="text-xs text-muted-foreground mt-1">Do not include confidential relationship notes or internal administrative information.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Associate with task (optional)</Label>
              <Select value={taskId || 'none'} onValueChange={(v) => { setTaskId(v === 'none' ? '' : v); setMarkTaskComplete(false); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No task</SelectItem>
                  {(tasks || []).map((t) => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Associate with stewardship recommendation (optional)</Label>
              <Select value={recommendationId || 'none'} onValueChange={(v) => setRecommendationId(v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No recommendation</SelectItem>
                  {(recommendations || []).map((r) => <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {taskId && (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={markTaskComplete} onCheckedChange={(v) => setMarkTaskComplete(!!v)} />
              <span>Also mark the associated task complete after the message sends (only if checked).</span>
            </label>
          )}

          <div className="rounded-md border p-3 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Personalization preview</div>
            {isEmail && <div className="text-sm font-medium">{previewSubject || 'Subject preview'}</div>}
            <p className="text-sm whitespace-pre-line text-muted-foreground">{previewMessage || 'Message preview'}</p>
          </div>

          {!result && (
            <label className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
              <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} disabled={sending} />
              <span>I confirm this message should be sent to the selected recipient and recorded in the donor's communication history.</span>
            </label>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          {result && (
            <div className="rounded-md border p-3 text-sm space-y-1">
              <p className="font-medium">{result.ok ? 'Message submitted to the provider.' : 'The provider could not accept this message.'}</p>
              <p className="text-xs text-muted-foreground">Recorded status: {String(result.status || '').replace(/_/g, ' ')}</p>
              {result.provider_message_id && <p className="text-xs text-muted-foreground">Provider message ID: {result.provider_message_id}</p>}
              {result.task_completed && <p className="text-xs text-emerald-700">The associated task was marked complete.</p>}
              <p className="text-xs text-muted-foreground">A submitted or sent message is not marked delivered until the provider confirms delivery.</p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
              {result ? 'Close' : 'Cancel'}
            </Button>
            {!result && (
              <Button onClick={send} disabled={sending || !confirmed}>
                {sending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending…</> : (isEmail ? 'Send email' : 'Send text')}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}