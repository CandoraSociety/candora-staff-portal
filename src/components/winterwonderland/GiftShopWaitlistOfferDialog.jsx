import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Loader2, MessageSquare } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { newInviteToken, waitlistOfferLink } from '@/lib/giftShopInvites';
import { defaultOfferExpiry, offerExpiryLabel, waitlistOfferMessage, waitlistOfferText } from '@/lib/giftShopWaitlistOffer';
import { useGiftShopTexts } from '@/lib/useGiftShopTexts';
import { contactCardMediaUrl } from '@/lib/giftShopContactCard';
import { normalizeSmsPhone } from '@/lib/giftShopTexts';

// Offers one waiting family the places that have opened up: the message is
// written for them, staff set the deadline, and the link registers the children
// already on the waitlist when they pick a shopping time.
export default function GiftShopWaitlistOfferDialog({ row, open, onOpenChange, onSent }) {
  const { toast } = useToast();
  const { texts, refresh } = useGiftShopTexts();
  const [expiresAt, setExpiresAt] = useState('');
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [edited, setEdited] = useState(false);
  const [sending, setSending] = useState(false);

  // Each time it opens, the offer starts from a fresh deadline and the standard
  // message for this family.
  useEffect(() => {
    if (!open || !row) return;
    setExpiresAt(defaultOfferExpiry());
    setPhone(row.guardian_phone || '');
    setEdited(false);
  }, [open, row]);

  // The deadline in the wording follows the deadline staff pick, until they
  // write their own message.
  useEffect(() => {
    if (!open || !row || edited || !expiresAt) return;
    setMessage(waitlistOfferMessage({
      guardian_name: row.guardian_name,
      expires_at: new Date(expiresAt).toISOString(),
    }));
  }, [open, row, expiresAt, edited]);

  const send = async (event) => {
    event.preventDefault();
    if (!phone.trim() || !expiresAt || !message.trim()) return;
    // A family offered a place before keeps its link, so an old text still
    // opens the same offer rather than a second one.
    const token = row.offer_token || newInviteToken();
    const body = waitlistOfferText({ body: message, link: waitlistOfferLink(token) });
    const expiresIso = new Date(expiresAt).toISOString();
    setSending(true);
    try {
      // The first text to a family carries the CANDORA contact card.
      const mediaUrl = contactCardMediaUrl(texts, phone);
      const res = await base44.functions.invoke('sendSms', { to: phone, body, mediaUrl });
      if (res.data?.error) throw new Error(res.data.error);
      await base44.entities.GiftShopText.create({
        phone: normalizeSmsPhone(phone),
        direction: 'out',
        body,
        guardian_name: row.guardian_name,
        sent_at: new Date().toISOString(),
        staff_name: res.data?.sent_by || '',
        twilio_sid: res.data?.sid || '',
        contact_card_sent: !!mediaUrl,
      });
      await base44.entities.GiftShopWaitlist.update(row.id, {
        // A number corrected here is kept on the family, so later texts reach them.
        guardian_phone: phone.trim(),
        offer_token: token,
        offer_expires_at: expiresIso,
        offer_sent_at: new Date().toISOString(),
        status: 'contacted',
      });
      refresh();
      onSent?.();
      toast({
        title: 'Offer sent',
        description: `${row.guardian_name} has until ${offerExpiryLabel(expiresIso)} to register.`,
      });
      onOpenChange(false);
    } catch (err) {
      // Show what actually went wrong (a number missing a digit, for example)
      // rather than the bare status code.
      const reason = err?.response?.data?.error || err?.data?.error || err.message;
      toast({ title: 'Could not send the offer', description: reason, variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  const children = (row?.children || []).map(child => child.child_name).filter(Boolean).join(', ');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-4 w-4" /> Offer a place · {row?.guardian_name || 'Family'}
          </DialogTitle>
          <DialogDescription>
            {children || 'No children listed'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={send} className="space-y-3">
          <div>
            <Label htmlFor="offer-phone" className="text-xs">Text to</Label>
            <Input
              id="offer-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(780) 555-0123"
              className="mt-1"
              required
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              A correction here is saved on the family, so later texts reach the same number.
            </p>
          </div>

          <div>
            <Label htmlFor="offer-expiry" className="text-xs">Register by</Label>
            <Input
              id="offer-expiry"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="mt-1"
              required
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              The link stops working at this time. {expiresAt ? offerExpiryLabel(new Date(expiresAt).toISOString()) : ''}
            </p>
          </div>

          <div>
            <Label htmlFor="offer-message" className="text-xs">Message</Label>
            <Textarea
              id="offer-message"
              value={message}
              onChange={(e) => { setEdited(true); setMessage(e.target.value); }}
              rows={7}
              className="mt-1 text-sm"
              required
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              The family's own link is added to the end of the text. Choosing a time on it registers the children above and sends them the usual confirmation email and text.
            </p>
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={sending}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending || !phone.trim() || !expiresAt || !message.trim()}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
              {sending ? 'Sending…' : 'Send offer'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}