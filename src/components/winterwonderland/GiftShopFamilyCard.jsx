import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCheck, CheckCircle2, Clock, Gift, Loader2, MessageSquare, Pencil, ShoppingBag, Trash2, Undo2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';
import moment from 'moment';
import GiftShopTextThreadDialog from '@/components/winterwonderland/GiftShopTextThreadDialog';
import { lastComeUpSent, lastReply, normalizeSmsPhone, unreadReplies } from '@/lib/giftShopTexts';
import { contactCardMediaUrl } from '@/lib/giftShopContactCard';
import { giftShopChildFirstName, giftShopChildFullName, giftShopFamilyCompleted, giftShopFamilyShopping, giftShopIsCompleted, giftShopIsShopping, giftShopElfName, giftShopSlotLabel, giftShopTagGifts } from '@/lib/giftShopFamilies';

const statusPill = (status) => {
  if (['approved', 'enrolled'].includes(status)) return { label: 'Confirmed', className: 'bg-green-100 text-green-700' };
  if (status === 'waitlisted') return { label: 'Waitlist', className: 'bg-amber-100 text-amber-700' };
  return { label: status, className: 'bg-muted text-muted-foreground' };
};

// One registration card per family: the children's names lead, the guardian sits
// underneath. Clicking it opens sign-in and editing for that family.
export default function GiftShopFamilyCard({ family, onClick, texts = [], onTextsChanged, onEdit, onDelete, onUndo, showRegisteredAt = false }) {
  const { toast } = useToast();
  // When the family registered — the earliest of its children's rows.
  const registeredAt = showRegisteredAt
    ? family.children.map(c => c.created_date).filter(Boolean).sort()[0] || ''
    : '';
  const [sending, setSending] = useState(false);
  const [threadOpen, setThreadOpen] = useState(false);
  const waitlisted = family.children.some(c => c.status === 'waitlisted');
  // The family's latest reply stays on the card after it is opened, and reads as
  // a new message only while the desk has not opened it yet.
  const reply = lastReply(texts, family.guardian_phone);
  const unread = unreadReplies(texts, family.guardian_phone).length > 0;
  // "Sent" only means something once the family is checked in.
  const textedAt = family.children.every(c => c.checked_in)
    ? lastComeUpSent(texts, family.guardian_phone)?.sent_at
    : null;
  // An elf closed the children out from the tag form: they finished shopping and
  // went back to their parent or guardian.
  const done = giftShopFamilyCompleted(family);
  // An elf pressed Begin shopping on the tag form, so the children are out on the
  // floor with them.
  const shopping = !done && giftShopFamilyShopping(family);
  const elfName = family.children.map(giftShopElfName).find(Boolean) || '';
  const pill = done
    ? { label: 'Completed', className: 'bg-accent/10 text-accent' }
    : shopping
      ? { label: 'Shopping', className: 'bg-highlight/15 text-highlight' }
      : statusPill(waitlisted ? 'waitlisted' : family.children[0].status);
  const allSignedIn = family.children.every(c => c.checked_in);
  // A family only reads as completed once every child is back, so show how many
  // are already returned while one is still shopping.
  const returnedCount = family.children.filter(giftShopIsCompleted).length;
  // The come-to-the-desk text belongs to the checked-in phase only — it is not
  // shown while the children are out shopping or once they are returned.
  const canText = !!family.guardian_phone && allSignedIn && !shopping && !done;

  const textFamily = async (event) => {
    event.stopPropagation();
    setSending(true);
    try {
      const names = family.children.map(giftShopChildFirstName);
      const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
      const first = (family.guardian_name || '').trim().split(/\s+/)[0];
      const body = `Hi ${first || 'there'}, Candora Kids Gift Shop here. Please bring ${list} to the check-in desk now. Your turn to shop is coming up.`;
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
      onTextsChanged?.();
      toast({ title: 'Text sent', description: `${family.guardian_name} was asked to come to the desk.` });
    } catch (err) {
      toast({ title: 'Could not send the text', description: err.message, variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } }}
      className={`cursor-pointer border-l-4 transition-all hover:shadow-md ${
        done
          ? 'border-l-accent border-accent/25 bg-gradient-to-br from-accent/10 via-card to-card hover:border-accent/50'
          : allSignedIn
          ? 'border-l-highlight border-highlight/25 bg-gradient-to-br from-highlight/10 via-card to-card hover:border-highlight/50'
          : waitlisted
            ? 'border-l-muted-foreground/40 border-border bg-gradient-to-br from-muted/60 via-card to-card hover:border-muted-foreground/40'
            : 'border-l-primary border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card hover:border-primary/60'
      }`}
    >
      <CardContent className="pt-4 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            {family.children.map(child => (
              <div key={child.id}>
                <p className="font-display font-bold text-base leading-tight flex items-center gap-2">
                  <span className="truncate">{giftShopChildFullName(child)}</span>
                  {child.checked_in && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-green-600 text-white flex-shrink-0">
                      #{child.check_in_sequence}
                    </span>
                  )}
                  {giftShopIsShopping(child) && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-highlight/15 text-highlight flex-shrink-0">
                      Shopping
                    </span>
                  )}
                  {giftShopIsCompleted(child) && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-accent/15 text-accent flex-shrink-0">
                      Returned
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Age {child.child_age_band || '—'} • {giftShopTagGifts(child)}
                </p>
                {/* Stepping a mis-tapped stage back, straight from the check-in list. */}
                {onUndo && (child.checked_in || child.shopping_started_at || child.completed) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mt-1 h-6 gap-1 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                    onClick={(e) => { e.stopPropagation(); onUndo(child); }}
                  >
                    <Undo2 className="h-3 w-3" /> Move back
                  </Button>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${pill.className}`}>{pill.label}</span>
            {(onEdit || onDelete) && (
              <span className="flex items-center gap-1">
                {onEdit && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 px-2 text-[11px]"
                    onClick={(e) => { e.stopPropagation(); onEdit(family); }}
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </Button>
                )}
                {onDelete && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={(e) => { e.stopPropagation(); onDelete(family); }}
                    title="Delete this registration"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </span>
            )}
          </div>
        </div>
        <div className="border-t pt-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground truncate">
              {giftShopSlotLabel(family.time_slot)} • {family.guardian_name}
              {family.guardian_phone ? ` • ${family.guardian_phone}` : ''}
            </p>
            {registeredAt && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" /> Registered {moment(registeredAt).format('MMM D, YYYY · h:mm A')}
              </p>
            )}
          </div>
          <span className="flex flex-shrink-0 items-center gap-2">
            {done ? (
              <span className="text-[10px] font-semibold text-accent flex items-center gap-1">
                <Gift className="h-3 w-3" /> Returned{elfName ? ` · ${elfName}` : ''}
              </span>
            ) : returnedCount > 0 ? (
              <span className="text-[10px] font-semibold text-accent flex items-center gap-1">
                <Gift className="h-3 w-3" /> {returnedCount} of {family.children.length} returned
              </span>
            ) : shopping ? (
              <span className="text-[10px] font-semibold text-highlight flex items-center gap-1">
                <ShoppingBag className="h-3 w-3" /> Out shopping{elfName ? ` · ${elfName}` : ''}
              </span>
            ) : allSignedIn ? (
              <span className="text-[10px] font-semibold text-green-700 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> Checked In
              </span>
            ) : (
              <span className="text-[10px] text-muted-foreground">Tap to sign in</span>
            )}
            {family.guardian_phone && (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => { e.stopPropagation(); setThreadOpen(true); }}
                className="h-7 gap-1 px-2 text-[11px]"
              >
                <MessageSquare className="h-3 w-3" /> Text
              </Button>
            )}
            {canText && (
              <Button
                size="sm"
                onClick={textFamily}
                disabled={sending}
                className={`h-7 gap-1 bg-green-600 px-2 text-[11px] text-white hover:bg-green-700 ${
                  textedAt ? 'border border-green-300 shadow-[0_0_10px_2px_rgba(34,197,94,0.6)]' : ''
                }`}
              >
                {sending
                  ? <Loader2 className="h-3 w-3 animate-spin" />
                  : textedAt
                    ? <CheckCheck className="h-3 w-3" />
                    : <MessageSquare className="h-3 w-3" />}
                {sending ? 'Sending…' : textedAt ? 'Sent' : 'Text to come up'}
              </Button>
            )}
          </span>
        </div>

        {reply && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setThreadOpen(true); }}
            className={`mt-2 flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
              unread
                ? 'border-red-600/40 bg-red-50 hover:bg-red-100'
                : 'border-border bg-muted/50 hover:bg-muted'
            }`}
          >
            <span className={`h-2 w-2 flex-shrink-0 rounded-full ${unread ? 'bg-red-600' : 'bg-muted-foreground/40'}`} />
            <span className={`flex-shrink-0 text-[11px] font-bold ${unread ? 'text-red-700' : 'text-muted-foreground'}`}>
              {unread ? 'New message' : 'Reply'}
            </span>
            <span className={`truncate text-[11px] ${unread ? 'text-red-700/70' : 'text-muted-foreground'}`}>{reply.body}</span>
          </button>
        )}
      </CardContent>

      {/* The card itself opens sign-in on click, so the dialog stops its own clicks
          and keystrokes — otherwise typing a space in the reply box would open the family. */}
      <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        <GiftShopTextThreadDialog
          open={threadOpen}
          onOpenChange={setThreadOpen}
          family={family}
          texts={texts}
          onRead={onTextsChanged}
        />
      </div>
    </Card>
  );
}