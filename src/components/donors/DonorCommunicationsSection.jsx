import React, { useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, MessageSquare, Plus, Settings2, Link2, Loader2 } from 'lucide-react';
import DonorCommunicationDialog from '@/components/donors/DonorCommunicationDialog';
import DonorLogCommunicationDialog from '@/components/donors/DonorLogCommunicationDialog';
import DonorConsentDialog from '@/components/donors/DonorConsentDialog';
import { useToast } from '@/components/ui/use-toast';

const STATUS_CLASS = {
  logged: 'bg-muted text-muted-foreground',
  queued: 'bg-amber-100 text-amber-800',
  submitted: 'bg-amber-100 text-amber-800',
  sent: 'bg-blue-100 text-blue-700',
  delivered: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-rose-100 text-rose-700',
  undelivered: 'bg-rose-100 text-rose-700',
  opted_out: 'bg-muted text-muted-foreground',
  invalid: 'bg-muted text-muted-foreground',
};
const CONSENT_CLASS = {
  express: 'bg-emerald-100 text-emerald-700',
  implied: 'bg-blue-100 text-blue-700',
  withdrawn: 'bg-rose-100 text-rose-700',
  unknown: 'bg-muted text-muted-foreground',
  transactional_exemption: 'bg-amber-100 text-amber-800',
  charitable_fundraising_exemption: 'bg-amber-100 text-amber-800',
  non_commercial_stewardship: 'bg-emerald-100 text-emerald-700',
};
const PURPOSE_LABELS = {
  transactional: 'Transactional',
  relationship_stewardship: 'Relationship & stewardship',
  charitable_fundraising: 'Charitable fundraising',
  fundraising_promotional: 'Promotional',
  other: 'Other',
};
const TYPE_LABELS = {
  individual: 'Individual',
  bulk: 'Bulk',
  donation_acknowledgment: 'Donation acknowledgment',
  donation_thank_you: 'Donation thank-you',
  annual_receipt: 'Annual receipt',
  manual_log: 'Logged communication',
  other: 'Other',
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

function ConsentCard({ label, consent, donor, requiresExpress = false }) {
  const status = donor?.do_not_contact ? 'withdrawn' : (consent?.status || 'unknown');
  const blocked = donor?.do_not_contact || status === 'withdrawn' || (requiresExpress && status !== 'express');
  const blockNote = donor?.do_not_contact || status === 'withdrawn'
    ? 'Not eligible for this communication.'
    : (requiresExpress && status !== 'express' ? 'Not eligible — express consent is required for this communication.' : '');
  return (
    <div className="rounded-md border p-3 text-sm space-y-1">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <Badge className={CONSENT_CLASS[status] || CONSENT_CLASS.unknown}>{status.replace(/_/g, ' ')}</Badge>
      {consent?.source && <div className="text-xs text-muted-foreground">Source: {consent.source}</div>}
      {consent?.recorded_at && <div className="text-xs text-muted-foreground">{moment(consent.recorded_at).format('MMM D, YYYY')}</div>}
      {blocked && <div className="text-xs text-rose-700">{blockNote}</div>}
    </div>
  );
}

export default function DonorCommunicationsSection({ donor }) {
  const { toast } = useToast();
  const [sendChannel, setSendChannel] = useState(null);
  const [logOpen, setLogOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [copying, setCopying] = useState(false);

  const { data: consents = [] } = useQuery({
    queryKey: ['donor', 'consents', donor?.id],
    queryFn: () => base44.entities.DonorConsent.filter({ donor_id: donor.id }, { sort: '-recorded_at', limit: 200 }),
    enabled: !!donor?.id,
  });

  const commQuery = useInfiniteQuery({
    queryKey: ['donor', 'communications', donor?.id],
    queryFn: ({ pageParam }) => base44.entities.DonorCommunication.filter(
      { donor_id: donor.id },
      { sort: '-sent_at', limit: 50, ...(pageParam ? { cursor: pageParam } : {}) }
    ),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last?.has_more && last?.next_cursor ? last.next_cursor : undefined),
    enabled: !!donor?.id,
  });
  const communications = useMemo(
    () => (commQuery.data?.pages || []).flatMap((p) => (Array.isArray(p) ? p : (p.items || []))),
    [commQuery.data]
  );

  const emailRelationship = latestConsent(consents, 'email', 'relationship_stewardship');
  const emailFundraising = latestConsent(consents, 'email', 'fundraising_promotional');
  const smsRelationship = latestConsent(consents, 'sms', 'relationship_stewardship');
  const smsFundraising = latestConsent(consents, 'sms', 'fundraising_promotional');

  const copyPreferenceLink = async () => {
    setCopying(true);
    try {
      const res = await base44.functions.invoke('donorCommunication', { action: 'preferenceLink', donor_id: donor.id });
      const url = res?.data?.url;
      if (!url) throw new Error('Could not create a preference link.');
      await navigator.clipboard.writeText(url);
      toast({ title: 'Preference link copied', description: 'Send this link to the donor to manage their own communication preferences.' });
    } catch (err) {
      toast({ title: 'Could not copy preference link', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setSendChannel('email')}><Mail className="w-4 h-4 mr-2" /> Send email</Button>
        <Button variant="outline" onClick={() => setSendChannel('sms')}><MessageSquare className="w-4 h-4 mr-2" /> Send text</Button>
        <Button variant="outline" onClick={() => setLogOpen(true)}><Plus className="w-4 h-4 mr-2" /> Log communication</Button>
        <Button variant="outline" onClick={() => setConsentOpen(true)}><Settings2 className="w-4 h-4 mr-2" /> Manage preferences</Button>
        <Button variant="ghost" onClick={copyPreferenceLink} disabled={copying}>
          {copying ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />} Copy preference link
        </Button>
      </div>

      {donor?.do_not_contact && (
        <div className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          General do-not-contact is set. Individual and bulk communications are blocked until it is cleared by an authorized staff member. Official tax receipts are still issued and retained, with blocked electronic delivery flagged for alternative handling.
        </div>
      )}

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="text-sm font-semibold">Communication eligibility</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <ConsentCard label="Email — relationship" consent={emailRelationship} donor={donor} />
            <ConsentCard label="Email — fundraising" consent={emailFundraising} donor={donor} />
            <ConsentCard label="Text — relationship" consent={smsRelationship} donor={donor} />
            <ConsentCard label="Text — fundraising" consent={smsFundraising} donor={donor} requiresExpress />
          </div>
          <p className="text-xs text-muted-foreground">
            Official tax receipts are always issued and retained. Electronic delivery respects do-not-contact, explicit channel restrictions and receipt preferences; blocked receipts are flagged for alternative delivery or authorized staff handling. Charitable fundraising email may rely on the registered charity fundraising exemption unless the donor has opted out; promotional email requires valid consent, and all fundraising or promotional texts require express consent.
          </p>
        </CardContent>
      </Card>

      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold">Communication history</h3>
          <span className="text-xs text-muted-foreground">{communications.length} recorded</span>
        </div>
        {commQuery.isLoading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">Loading communication history…</div>
        ) : communications.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No donor communication history recorded yet. Messages sent from Candora 360 and donation acknowledgments will appear here automatically.
          </div>
        ) : (
          <div className="space-y-2">
            {communications.map((c) => {
              const isSms = c.channel === 'sms';
              const Icon = isSms ? MessageSquare : Mail;
              return (
                <div key={c.id} className="rounded-lg border p-3 space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <div className="mt-0.5 rounded-full border p-1.5"><Icon className="w-3.5 h-3.5 text-muted-foreground" /></div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium break-words">{c.subject || (isSms ? 'Text message' : 'Email')}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.sent_at ? moment(c.sent_at).format('MMM D, YYYY h:mm A') : '—'}
                          {c.recipient ? ` · ${c.recipient}` : ''}
                          {c.staff_name ? ` · ${c.staff_name}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className={STATUS_CLASS[c.status] || STATUS_CLASS.submitted}>{String(c.status || '').replace(/_/g, ' ')}</Badge>
                      <Badge className="bg-muted text-muted-foreground">{TYPE_LABELS[c.message_type] || c.message_type}</Badge>
                      <Badge className="bg-secondary text-secondary-foreground">{PURPOSE_LABELS[c.purpose] || c.purpose}</Badge>
                    </div>
                  </div>
                  {c.body_preview && <p className="text-sm text-muted-foreground whitespace-pre-line line-clamp-3">{c.body_preview}</p>}
                  {c.failure_reason && <p className="text-xs text-rose-700">Failure: {c.failure_reason}</p>}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    {c.bulk_id && <span>Bulk communication</span>}
                    {c.template_key && <span>Template: {c.template_key.replace(/_/g, ' ')}</span>}
                    {c.consent_status && <span>Eligibility: {c.consent_status.replace(/_/g, ' ')}</span>}
                    {c.task_id && <span>Linked to task</span>}
                    {c.recommendation_id && <span>Linked to recommendation</span>}
                    {c.provider_message_id && <span>Provider ID: {c.provider_message_id}</span>}
                  </div>
                </div>
              );
            })}
            {commQuery.hasNextPage && (
              <div className="flex justify-center pt-2">
                <Button variant="outline" size="sm" onClick={() => commQuery.fetchNextPage()} disabled={commQuery.isFetchingNextPage}>
                  {commQuery.isFetchingNextPage ? 'Loading…' : 'Load more history'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <DonorCommunicationDialog
        open={!!sendChannel}
        onOpenChange={(open) => { if (!open) setSendChannel(null); }}
        donor={donor}
        defaultChannel={sendChannel || 'email'}
      />
      <DonorLogCommunicationDialog open={logOpen} onOpenChange={setLogOpen} donor={donor} />
      <DonorConsentDialog open={consentOpen} onOpenChange={setConsentOpen} donor={donor} />
    </div>
  );
}