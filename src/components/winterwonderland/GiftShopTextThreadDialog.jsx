import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, MailOpen, MessageSquare, Send, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { greetText, normalizeSmsPhone, textsForPhone, unreadReplies } from '@/lib/giftShopTexts';
import { contactCardMediaUrl } from '@/lib/giftShopContactCard';
import { giftShopSlotLabel } from '@/lib/giftShopFamilies';

const when = (value) => {
  if (!value) return '';
  return new Date(value).toLocaleString('en-CA', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

// The texts exchanged with one family — what the desk sent and what they wrote
// back. Opening it marks their replies as read.
//
// With `floating` it becomes a small window pinned to the corner instead of a
// modal, so the desk can keep the conversation open while working through the
// rest of the Kids Gift Shop page.
export default function GiftShopTextThreadDialog({ open, onOpenChange, family, texts = [], onRead, floating = false }) {
  const { toast } = useToast();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const markedFor = useRef(null);
  const messages = textsForPhone(texts, family?.guardian_phone);
  const replies = messages.filter(m => m.direction === 'in');

  // Answer the family back on the same number the conversation came in on.
  const sendReply = async (event) => {
    event.preventDefault();
    if (!draft.trim() || !family?.guardian_phone) return;
    const body = greetText(family.guardian_name, draft);
    setSending(true);
    try {
      // The first text to a family carries the CANDORA contact card, so they can
      // save the number as CANDORA.
      const mediaUrl = contactCardMediaUrl(texts, family.guardian_phone);
      const res = await base44.functions.invoke('sendSms', { to: family.guardian_phone, body, mediaUrl });
      if (res.data?.error) throw new Error(res.data.error);
      await base44.entities.GiftShopText.create({
        phone: normalizeSmsPhone(family.guardian_phone),
        direction: 'out',
        body,
        guardian_name: family.guardian_name,
        sent_at: new Date().toISOString(),
        staff_name: res.data?.sent_by || '',
        twilio_sid: res.data?.sid || '',
        contact_card_sent: !!mediaUrl,
      });
      setDraft('');
      onRead?.();
      toast({ title: 'Text sent', description: `${family.guardian_name} was sent your reply.` });
    } catch (err) {
      toast({ title: 'Could not send the text', description: err.message, variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  // Put the family's last reply back in the bell, so it is not lost once read.
  const markUnread = async () => {
    const latest = replies[replies.length - 1];
    if (!latest) return;
    try {
      await base44.entities.GiftShopText.update(latest.id, { read_at: null });
      onRead?.();
      toast({ title: 'Marked as unread', description: `${family?.guardian_name || 'The family'}'s reply is back in Texts.` });
    } catch (err) {
      toast({ title: 'Could not mark as unread', description: err.message, variant: 'destructive' });
    }
  };

  // Replies are marked read once when the conversation is opened — never again
  // while it stays open, so marking one unread afterwards sticks.
  useEffect(() => {
    if (!open || !family) {
      markedFor.current = null;
      return;
    }
    if (markedFor.current === family.guardian_phone) return;
    markedFor.current = family.guardian_phone;
    const unread = unreadReplies(texts, family.guardian_phone);
    if (!unread.length) return;
    const now = new Date().toISOString();
    Promise.all(unread.map(m => base44.entities.GiftShopText.update(m.id, { read_at: now })))
      .then(() => onRead?.());
  }, [open, family, texts, onRead]);

  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-base font-semibold">
            <MessageSquare className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">{family?.guardian_name || 'Family'}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {family?.guardian_phone || 'No number'}
            {family?.time_slot ? ` • ${giftShopSlotLabel(family.time_slot)}` : ''}
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-1">
          {replies.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-[11px]"
              onClick={markUnread}
              title="Mark this conversation as unread"
            >
              <MailOpen className="h-3.5 w-3.5" /> Unread
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onOpenChange?.(false)} title="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="max-h-[45vh] space-y-2 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages with this family yet.</p>
        ) : messages.map(message => (
          <div
            key={message.id}
            className={`flex ${message.direction === 'out' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                message.direction === 'out'
                  ? 'bg-accent text-accent-foreground'
                  : 'border border-green-600/40 bg-green-50 text-green-900'
              }`}
            >
              <p className="whitespace-pre-wrap">{message.body}</p>
              <p className="mt-1 text-[10px] opacity-70">
                {message.direction === 'out' ? 'Sent' : 'Reply'} • {when(message.sent_at)}
              </p>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={sendReply} className="flex items-center gap-2 border-t pt-3">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={family?.guardian_phone ? 'Write a reply…' : 'No number on this family'}
          disabled={!family?.guardian_phone || sending}
        />
        <Button type="submit" size="sm" disabled={sending || !draft.trim() || !family?.guardian_phone}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Send
        </Button>
      </form>
    </>
  );

  if (floating) {
    if (!open || !family) return null;
    return (
      <div className="fixed bottom-4 right-4 z-[10001] flex w-[380px] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-lg border bg-background p-4 shadow-2xl">
        {content}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="sr-only">
          <DialogTitle>{family?.guardian_name || 'Family'}</DialogTitle>
          <DialogDescription>Texts exchanged with this family</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">{content}</div>
      </DialogContent>
    </Dialog>
  );
}