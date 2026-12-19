import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mail, MessageSquare, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DONOR_COMMUNICATION_TEMPLATES, renderDonorTemplate } from '@/lib/donorCommunicationTemplates';
import { donorName } from '@/lib/donorConstants';

const PURPOSE_OPTIONS = [
  { value: 'relationship_stewardship', label: 'Relationship and stewardship' },
  { value: 'transactional', label: 'Transactional' },
  { value: 'charitable_fundraising', label: 'Charitable fundraising (email exemption; text requires express consent)' },
  { value: 'fundraising_promotional', label: 'Promotional (email requires consent; text requires express consent)' },
  { value: 'other', label: 'Other' },
];

const CATEGORY_LABELS = {
  archived: 'Archived or merged',
  missing_contact: 'Missing contact information',
  invalid_contact: 'Invalid contact information',
  consent_withdrawn: 'Consent withdrawn or do-not-contact',
  consent_restriction: 'Consent restriction',
  duplicate_recipient: 'Duplicate recipient',
  missing: 'Missing donor record',
};

export default function DonorMessageDialog({ open, onOpenChange, channel = 'email', donors = [], context = '', selection = null, defaultTaskId = '', defaultRecommendationId = '' }) {
  const qc = useQueryClient();
  const isEmail = channel === 'email';
  const [step, setStep] = useState('compose');
  const [templateKey, setTemplateKey] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [purpose, setPurpose] = useState('relationship_stewardship');
  const [preparing, setPreparing] = useState(false);
  const [sending, setSending] = useState(false);
  const [review, setReview] = useState(null);
  const [result, setResult] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');

  const resolvedSelection = useMemo(() => {
    if (selection) return selection;
    const ids = (donors || []).map((d) => d.id).filter(Boolean);
    return { type: 'selected', donor_ids: ids, description: context || `${ids.length} selected donors` };
  }, [selection, donors, context]);

  const sampleDonor = useMemo(() => {
    const first = (donors || [])[0];
    if (first) return first;
    return { first_name: 'Friend', last_name: '', organization: '' };
  }, [donors]);

  useEffect(() => {
    if (!open) return;
    setStep('compose');
    setTemplateKey('');
    setSubject('');
    setMessage('');
    setPurpose('relationship_stewardship');
    setReview(null);
    setResult(null);
    setConfirmed(false);
    setError('');
    setPreparing(false);
    setSending(false);
  }, [open, channel, context]);

  const applyTemplate = (key) => {
    setTemplateKey(key);
    const tpl = DONOR_COMMUNICATION_TEMPLATES.find((t) => t.key === key);
    if (!tpl) return;
    setSubject(tpl.subject || '');
    setMessage(tpl.body || '');
    setPurpose(tpl.purpose || 'relationship_stewardship');
    setError('');
  };

  const previewSubject = renderDonorTemplate(subject, sampleDonor);
  const previewMessage = renderDonorTemplate(message, sampleDonor);

  const prepare = async () => {
    if (isEmail && !subject.trim()) { setError('Add a subject line.'); return; }
    if (!message.trim()) { setError('Write the message to send.'); return; }
    setPreparing(true);
    setError('');
    setReview(null);
    try {
      const res = await base44.functions.invoke('donorCommunication', {
        action: 'prepareBulk',
        channel,
        purpose,
        subject: subject.trim(),
        message: message.trim(),
        template_key: templateKey,
        selection: resolvedSelection,
        selection_description: context || resolvedSelection?.description || '',
        task_id: defaultTaskId,
        recommendation_id: defaultRecommendationId,
      });
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      setReview(data);
      setConfirmed(false);
      setStep('review');
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not prepare this bulk communication.');
    } finally {
      setPreparing(false);
    }
  };

  const send = async () => {
    if (!review?.bulk_id || !confirmed) return;
    setSending(true);
    setError('');
    try {
      const res = await base44.functions.invoke('donorCommunication', {
        action: 'sendBulk',
        bulk_id: review.bulk_id,
        confirm: true,
      });
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      setResult(data);
      setStep('result');
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor-recommendations'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not send the bulk communication.');
    } finally {
      setSending(false);
    }
  };

  const title = `${isEmail ? 'Send email' : 'Send text'}${context ? ` — ${context}` : ''}`;
  const exclusionEntries = Object.entries(review?.exclusion_summary || {});
  const exclusions = review?.exclusions || [];
  const failures = (result?.results || []).filter((r) => !r.ok);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!sending && !preparing) onOpenChange(v); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEmail ? <Mail className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
            {title}
          </DialogTitle>
        </DialogHeader>

        {step === 'compose' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Purpose</Label>
                <Select value={purpose} onValueChange={setPurpose}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PURPOSE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Template</Label>
                <Select value={templateKey} onValueChange={applyTemplate}>
                  <SelectTrigger><SelectValue placeholder="Start from a template" /></SelectTrigger>
                  <SelectContent>
                    {DONOR_COMMUNICATION_TEMPLATES.map((t) => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {isEmail && (
              <div>
                <Label>Subject</Label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={preparing} />
              </div>
            )}

            <div>
              <Label>Message</Label>
              <Textarea
                rows={8}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={preparing}
                placeholder={isEmail ? 'Write your message to the donors…' : 'Write the text message…'}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Personalization fields: {'{{first_name}}'}, {'{{last_name}}'}, {'{{donor_name}}'}, {'{{organization}}'}, {'{{total_giving}}'}, {'{{last_gift_date}}'}, {'{{assigned_staff}}'}.
                Templates are editable before sending.
              </p>
            </div>

            <div className="rounded-md border p-3 space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Personalization preview (sample donor)</div>
              {isEmail && <div className="text-sm font-medium">{previewSubject || 'Subject preview'}</div>}
              <p className="text-sm whitespace-pre-line text-muted-foreground">{previewMessage || 'Message preview'}</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={preparing}>Cancel</Button>
              <Button onClick={prepare} disabled={preparing || !message.trim() || (isEmail && !subject.trim())}>
                {preparing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Preparing review…</> : 'Review recipients'}
              </Button>
            </div>
          </div>
        )}

        {step === 'review' && review && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Total selected</div><div className="text-xl font-bold">{review.total_selected}</div></div>
              <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Eligible recipients</div><div className="text-xl font-bold text-emerald-700">{review.eligible_count}</div></div>
              <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Excluded</div><div className="text-xl font-bold text-amber-700">{review.excluded_count}</div></div>
              <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Duplicates</div><div className="text-xl font-bold">{review.duplicate_recipients?.length || 0}</div></div>
            </div>

            {!review.can_send && (
              <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{review.block_reason}</span>
              </div>
            )}

            {exclusionEntries.length > 0 && (
              <div>
                <div className="text-sm font-semibold mb-2">Exclusion reasons</div>
                <div className="flex flex-wrap gap-2">
                  {exclusionEntries.map(([category, count]) => (
                    <Badge key={category} className="bg-amber-100 text-amber-800">{CATEGORY_LABELS[category] || category}: {count}</Badge>
                  ))}
                </div>
              </div>
            )}

            {review.duplicate_recipients?.length > 0 && (
              <div className="rounded-md border p-3 text-sm space-y-1">
                <div className="font-medium">Duplicate recipient addresses or telephone numbers</div>
                {review.duplicate_recipients.map((d, i) => (
                  <div key={i} className="text-xs text-muted-foreground">
                    {d.recipient}: {(d.donor_names || []).join(', ')}
                  </div>
                ))}
              </div>
            )}

            {exclusions.length > 0 && (
              <div>
                <div className="text-sm font-semibold mb-2">Excluded donors</div>
                <div className="max-h-44 overflow-y-auto rounded-md border divide-y">
                  {exclusions.slice(0, 100).map((row, i) => (
                    <div key={`${row.donor_id}-${i}`} className="px-3 py-2 text-sm">
                      <span className="font-medium">{row.donor_name || 'Donor'}</span>
                      <span className="text-muted-foreground"> — {row.reason}</span>
                    </div>
                  ))}
                </div>
                {exclusions.length > 100 && <p className="text-xs text-muted-foreground mt-1">Showing first 100 of {exclusions.length} exclusions.</p>}
              </div>
            )}

            <div className="rounded-md border p-3 space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Personalized message preview</div>
              {isEmail && <div className="text-sm font-medium">{renderDonorTemplate(review.subject || '', sampleDonor)}</div>}
              <p className="text-sm whitespace-pre-line text-muted-foreground">{review.sample_rendered}</p>
            </div>

            <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
              This review is a stable snapshot of {review.eligible_count} recipient{review.eligible_count === 1 ? '' : 's'}. Later changes to a dynamic group or donor filters will not change this approved send. Eligibility, including consent, the charitable fundraising exemption, do-not-contact and contact validity, is re-checked immediately before each message is sent.
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <label className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
              <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} disabled={sending || !review.can_send} />
              <span>I confirm I am authorized to send this {isEmail ? 'email' : 'text'} to the {review.eligible_count} eligible recipient{review.eligible_count === 1 ? '' : 's'} and understand it will be recorded in each donor's communication history.</span>
            </label>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setStep('compose')} disabled={sending}>Back to edit</Button>
              <Button onClick={send} disabled={sending || !confirmed || !review.can_send}>
                {sending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending…</> : `Send to ${review.eligible_count} recipient${review.eligible_count === 1 ? '' : 's'}`}
              </Button>
            </div>
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-md border p-3">
              <CheckCircle2 className="w-5 h-5 mt-0.5 text-emerald-600 flex-shrink-0" />
              <div className="text-sm space-y-1">
                <p className="font-medium">Bulk communication processed.</p>
                <p className="text-muted-foreground">
                  Sent/submitted to {result.sent || 0} recipient{(result.sent || 0) === 1 ? '' : 's'};
                  {result.failed ? ` ${result.failed} failed.` : ' no failures recorded.'}
                </p>
                {result.already_processed && <p className="text-xs text-muted-foreground">This bulk operation had already been processed; duplicate delivery was prevented.</p>}
                <p className="text-xs text-muted-foreground">Provider-accepted messages are recorded as sent or submitted; they are not marked delivered until the provider confirms delivery.</p>
              </div>
            </div>

            {failures.length > 0 && (
              <div>
                <div className="text-sm font-semibold mb-2">Failures</div>
                <div className="max-h-52 overflow-y-auto rounded-md border divide-y">
                  {failures.map((f, i) => (
                    <div key={i} className="px-3 py-2 text-sm">
                      <span className="font-medium">{f.donor_name || 'Recipient'}</span>
                      <span className="text-destructive"> — {f.reason || 'Could not send.'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button onClick={() => onOpenChange(false)}>Close</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}