import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { HandCoins, StickyNote, ListTodo, Users, Link2, Heart, History, UserPlus, Mail, MessageSquare } from 'lucide-react';
import { formatMoneyExact } from '@/lib/donorConstants';

const OVERLAP_LABELS = {
  unknown: 'overlap not yet determined',
  none: 'separate period',
  full: 'already among recorded gifts',
  partial: 'partly separate',
};

const ICONS = {
  gift: HandCoins,
  note: StickyNote,
  task_created: ListTodo,
  task_completed: ListTodo,
  contact: Users,
  relationship: Link2,
  interest: Heart,
  reconciliation: History,
  donor_created: UserPlus,
  email: Mail,
  sms: MessageSquare,
};

export default function DonorActivityTimeline({ donor, communications = [] }) {
  const { data: events = [], isLoading } = useQuery({
    queryKey: ['donor', 'activity', donor?.id],
    enabled: !!donor?.id,
    queryFn: async () => {
      const [donations, notes, tasks, contacts, relationships, interests, communications, consents, archiveLogs] = await Promise.all([
        base44.entities.Donation.filter({ donor_id: donor.id }, { sort: '-donation_date', limit: 100 }),
        base44.entities.DonorNote.filter({ donor_id: donor.id }, { sort: '-created_date', limit: 100 }),
        base44.entities.DonorTask.filter({ donor_id: donor.id }, { sort: '-created_date', limit: 100 }),
        base44.entities.DonorContact.filter({ donor_id: donor.id }, { sort: '-created_date', limit: 100 }),
        base44.entities.DonorRelationship.filter({ donor_id: donor.id }, { sort: '-created_date', limit: 100 }),
        base44.entities.DonorInterest.filter({ donor_id: donor.id }, { sort: '-created_date', limit: 100 }),
        base44.entities.DonorCommunication.filter({ donor_id: donor.id }, { sort: '-sent_at', limit: 100 }),
        base44.entities.DonorConsent.filter({ donor_id: donor.id }, { sort: '-recorded_at', limit: 100 }),
        base44.entities.DonorArchiveLog.filter({ donor_id: donor.id }, { sort: '-performed_at', limit: 100 }),
      ]);

      const out = [];
      if (donor.created_date) {
        out.push({ type: 'donor_created', at: donor.created_date, title: 'Donor record created' });
      }
      donations.forEach((gift) => {
        out.push({
          type: 'gift',
          at: gift.donation_date || gift.created_date,
          title: `Gift recorded: ${formatMoneyExact(gift.amount)}`,
          detail: [gift.campaign_name || 'General giving', (gift.donation_type || '').replace(/_/g, ' '), gift.status && gift.status !== 'received' ? gift.status : ''].filter(Boolean).join(' · '),
        });
      });
      notes.forEach((note) => {
        out.push({
          type: 'note',
          at: note.occurred_at || note.created_date,
          title: note.subject ? `${note.note_type?.replace(/_/g, ' ')}: ${note.subject}` : `${note.note_type?.replace(/_/g, ' ')} note`,
          detail: note.body,
        });
      });
      tasks.forEach((task) => {
        out.push({ type: 'task_created', at: task.created_date, title: `Task created: ${task.title}`, detail: task.assigned_to_name ? `Assigned to ${task.assigned_to_name}` : '' });
        if (task.status === 'completed' && task.completed_at) {
          out.push({ type: 'task_completed', at: task.completed_at, title: `Task completed: ${task.title}`, detail: task.completed_by_name ? `Completed by ${task.completed_by_name}` : '' });
        }
      });
      contacts.forEach((contact) => {
        out.push({ type: 'contact', at: contact.created_date, title: `Contact added: ${contact.full_name}`, detail: contact.organization || contact.position || '' });
      });
      relationships.forEach((rel) => {
        out.push({ type: 'relationship', at: rel.created_date, title: `Relationship added: ${rel.related_name}`, detail: rel.relationship_type?.replace(/_/g, ' ') || '' });
      });
      interests.forEach((interest) => {
        out.push({ type: 'interest', at: interest.created_date, title: `Interest recorded: ${interest.name}`, detail: interest.interest_type?.replace(/_/g, ' ') || '' });
      });
      communications.forEach((comm) => {
        const isSms = comm.channel === 'sms';
        out.push({
          type: isSms ? 'sms' : 'email',
          at: comm.sent_at || comm.created_date,
          title: comm.subject || (comm.message_type === 'donation_acknowledgment' ? 'Donation acknowledgment' : isSms ? 'Text message' : 'Email'),
          detail: [comm.body_preview, comm.recipient ? `To ${comm.recipient}` : '', comm.staff_name || ''].filter(Boolean).join(' · '),
          badge: String(comm.status || '').replace(/_/g, ' '),
        });
      });
      consents.forEach((consent) => {
        out.push({
          type: 'consent',
          at: consent.recorded_at || consent.created_date,
          title: `Communication preference: ${String(consent.status || 'unknown').replace(/_/g, ' ')}`,
          detail: [`${consent.channel === 'all' ? 'All channels' : consent.channel}`, consent.purpose === 'all' ? 'all purposes' : String(consent.purpose || '').replace(/_/g, ' '), consent.source || '', consent.evidence || ''].filter(Boolean).join(' · '),
          badge: 'Consent',
        });
      });
      archiveLogs.forEach((log) => {
        out.push({
          type: 'archive',
          at: log.performed_at || log.created_date,
          title: log.action === 'restored' ? 'Donor restored from archive' : 'Donor archived',
          detail: [log.reason || '', log.performed_by_name || ''].filter(Boolean).join(' · '),
          badge: 'Administration',
        });
      });
      if (donor.merged_at) {
        out.push({
          type: 'archive',
          at: donor.merged_at,
          title: `Donor record merged into ${donor.merged_into_name || 'another donor record'}`,
          detail: 'The original identity is preserved and its related records were reassigned to the surviving donor.',
          badge: 'Administration',
        });
      }
      (donor.historical_reconciliation_history || []).forEach((h) => {
        out.push({
          type: 'reconciliation',
          at: h.at,
          title: `Historical giving reconciliation: ${OVERLAP_LABELS[h.overlap] || h.overlap}`,
          detail: [Number(h.confirmed_amount) > 0 ? `${formatMoneyExact(Number(h.confirmed_amount))} confirmed separate` : '', h.note].filter(Boolean).join(' — '),
        });
      });
      return out.sort((a, b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime());
    },
  });

  const allEvents = useMemo(() => {
    const extra = (Array.isArray(communications) ? communications : []).map((item) => {
      const channel = String(item.channel || item.type || '').toLowerCase();
      const isSms = channel === 'sms' || channel === 'text';
      return {
        type: isSms ? 'sms' : 'email',
        at: item.sent_at || item.created_date || item.at,
        title: item.subject || (isSms ? 'SMS sent' : 'Email sent'),
        detail: item.summary || item.body || item.detail || '',
      };
    });
    return [...events, ...extra].sort((a, b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime());
  }, [events, communications]);

  if (isLoading) {
    return <div className="py-10 text-center text-sm text-muted-foreground">Loading activity…</div>;
  }
  if (allEvents.length === 0) {
    return <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No recorded activity yet.</div>;
  }

  return (
    <div className="space-y-0">
      {allEvents.map((event, index) => {
        const Icon = ICONS[event.type] || History;
        return (
          <div key={`${event.type}-${event.at}-${index}`} className="flex gap-3 pb-4 last:pb-0">
            <div className="flex flex-col items-center">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border bg-background">
                <Icon className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              {index < allEvents.length - 1 && <div className="w-px flex-1 bg-border" />}
            </div>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{event.title}</span>
                <Badge className="bg-muted text-muted-foreground">{event.badge || 'Recorded'}</Badge>
              </div>
              {event.detail && <p className="mt-0.5 text-sm text-muted-foreground whitespace-pre-line line-clamp-3">{event.detail}</p>}
              <div className="mt-1 text-[11px] text-muted-foreground">
                {event.at ? moment(event.at).format('MMM D, YYYY') : '—'}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}