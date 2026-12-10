import React, { useCallback, useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, Gift, Link2, MessageSquare, Trash2, UserPen } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import moment from 'moment';
import GiftShopTextThreadDialog from '@/components/winterwonderland/GiftShopTextThreadDialog';
import GiftShopWaitlistOfferDialog from '@/components/winterwonderland/GiftShopWaitlistOfferDialog';
import GiftShopWaitlistEditDialog from '@/components/winterwonderland/GiftShopWaitlistEditDialog';
import { useGiftShopTexts } from '@/lib/useGiftShopTexts';
import { unreadReplies } from '@/lib/giftShopTexts';
import { downloadWaitlist } from '@/lib/giftShopExport';
import { waitlistOfferLink } from '@/lib/giftShopInvites';
import { planWaitlistFamilyMerges, sortByWaitlistPlace, waitlistJoinedAt } from '@/lib/giftShopWaitlistFamilies';

// Families waiting for a place once every shopping time is full, in the order
// they registered — the order they are contacted in when a place opens up. A
// family that has been offered a place stays in the line until it registers or
// asks to come off it.
export default function GiftShopWaitlistCard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [threadRow, setThreadRow] = useState(null);
  const [offerRow, setOfferRow] = useState(null);
  const [editRow, setEditRow] = useState(null);
  const { toast } = useToast();
  const { texts, refresh: refreshTexts } = useGiftShopTexts();

  const load = useCallback(async () => {
    const page = await base44.entities.GiftShopWaitlist.filter(
      { status: { $in: ['waiting', 'contacted'] } },
      { sort: 'created_date', limit: 200 },
    );
    const items = sortByWaitlistPlace(page.items || []);
    // Two parents who each joined the line are one household: they become one
    // entry, named for both of them, at whichever registration came first.
    const merges = planWaitlistFamilyMerges(items);
    if (!merges.length) {
      setRows(items);
      setLoading(false);
      return;
    }
    const removed = new Set();
    const patched = new Map();
    try {
      for (const merge of merges) {
        await base44.entities.GiftShopWaitlist.update(merge.primary.id, merge.patch);
        patched.set(merge.primary.id, { ...merge.primary, ...merge.patch });
        for (const id of merge.removeIds) {
          await base44.entities.GiftShopWaitlist.delete(id);
          removed.add(id);
        }
      }
    } catch {
      // Nothing is lost if the merge cannot be saved — the records stay as they are.
    }
    setRows(items.filter(row => !removed.has(row.id)).map(row => patched.get(row.id) || row));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // The line is edited from more than one place (an offer, a family joining on
  // their own), so the card follows the records instead of showing the order it
  // was opened with.
  useEffect(() => base44.entities.GiftShopWaitlist.subscribe(() => { load(); }), [load]);

  const remove = async (row) => {
    setDeletingId(row.id);
    try {
      await base44.entities.GiftShopWaitlist.delete(row.id);
      setRows(current => current.filter(item => item.id !== row.id));
      toast({ title: 'Removed from waitlist', description: `${row.guardian_name} is no longer waiting.` });
    } catch (error) {
      toast({ title: 'Could not remove', description: error.message, variant: 'destructive' });
    } finally {
      setDeletingId(null);
    }
  };

  // The family's own offer link, copied in one click so it can be pasted into a
  // message, an email, or read out over the phone.
  const copyOfferLink = async (row) => {
    const link = waitlistOfferLink(row.offer_token);
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: 'Offer link copied', description: `${row.guardian_name}'s link is ready to paste.` });
    } catch {
      window.prompt('Copy the offer link', link);
    }
  };

  if (loading) return null;

  const waitingCount = rows.filter(row => row.status === 'waiting').length;
  const offeredRows = rows.filter(row => row.status === 'contacted');
  const offeredCount = offeredRows.length;
  const offeredKidCount = offeredRows.reduce((sum, row) => sum + (row.children || []).length, 0);

  // The deadline staff set when the offer was texted, and whether it has passed.
  const offerFor = (row) => {
    if (!row.offer_expires_at) return null;
    const label = moment(row.offer_expires_at).format('MMM D, h:mm a');
    return { label, expired: new Date(row.offer_expires_at).getTime() < Date.now() };
  };

  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">Waitlist</p>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {waitingCount} waiting{offeredCount ? ` · ${offeredCount} offered · ${offeredKidCount} kids` : ''}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1 px-2 text-[11px]"
              onClick={() => downloadWaitlist(rows)}
              disabled={!rows.length}
            >
              <Download className="h-3 w-3" /> Download list
            </Button>
          </div>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {rows.length
            ? 'Contact these families in this order when a place opens up. Offer a place to text them a link with a deadline — choosing a time registers the children listed here.'
            : 'Nobody is waiting. Families join this list on their own once every shopping time is full.'}
        </p>
        <div className={`mt-3 divide-y ${rows.length ? '' : 'hidden'}`}>
          {rows.map((row, index) => {
            const offer = offerFor(row);
            return (
              <div key={row.id} className="flex items-start gap-3 py-2">
                <span className="w-5 text-xs font-bold text-accent">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    {row.guardian_name}
                    {row.notes === 'Preview test waitlist entry' && (
                      <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                        Test
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {(row.children || []).map(child => child.child_name).filter(Boolean).join(', ') || 'No children listed'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {[row.guardian_phone, row.guardian_email].filter(Boolean).join(' · ')}
                  </p>
                  {offer && (
                    <p className={`text-[11px] font-medium ${offer.expired ? 'text-destructive' : 'text-highlight'}`}>
                      {offer.expired ? `Offer expired ${offer.label}` : `Offer sent · register by ${offer.label}`}
                    </p>
                  )}
                </div>
                <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                  {waitlistJoinedAt(row) ? moment(waitlistJoinedAt(row)).format('MMM D, h:mm a') : ''}
                </span>
                {row.guardian_phone && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 px-2 text-[11px]"
                      onClick={() => setOfferRow(row)}
                      title={`Offer a place to ${row.guardian_name}`}
                    >
                      <Gift className="h-3 w-3" /> {offer ? 'Offer again' : 'Offer'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className={`relative h-7 gap-1 px-2 text-[11px] ${
                        unreadReplies(texts, row.guardian_phone).length > 0 ? 'border-red-600/40 bg-red-50 text-red-700 hover:bg-red-100' : ''
                      }`}
                      onClick={() => setThreadRow(row)}
                      title={`Text ${row.guardian_name}`}
                    >
                      <MessageSquare className="h-3 w-3" /> Text
                      {unreadReplies(texts, row.guardian_phone).length > 0 && (
                        <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-600" />
                      )}
                    </Button>
                  </>
                )}
                {row.offer_token && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-[11px]"
                    onClick={() => copyOfferLink(row)}
                    title={`Copy ${row.guardian_name}'s offer link`}
                  >
                    <Link2 className="h-3 w-3" /> Copy link
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-muted-foreground"
                  onClick={() => setEditRow(row)}
                  title={`Edit ${row.guardian_name}'s details`}
                >
                  <UserPen className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  disabled={deletingId === row.id}
                  onClick={() => remove(row)}
                  title="Remove from waitlist"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>

      <GiftShopTextThreadDialog
        open={!!threadRow}
        onOpenChange={(open) => { if (!open) setThreadRow(null); }}
        family={threadRow}
        texts={texts}
        onRead={refreshTexts}
      />

      <GiftShopWaitlistOfferDialog
        row={offerRow}
        open={!!offerRow}
        onOpenChange={(open) => { if (!open) setOfferRow(null); }}
        onSent={load}
      />

      <GiftShopWaitlistEditDialog
        row={editRow}
        open={!!editRow}
        onOpenChange={(open) => { if (!open) setEditRow(null); }}
        onSaved={load}
      />
    </Card>
  );
}