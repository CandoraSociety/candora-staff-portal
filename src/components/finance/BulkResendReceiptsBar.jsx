import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Mail, Loader2, X } from 'lucide-react';

// Resends the thank-you and tax receipt for a whole selection of gifts in one go.
// Each gift keeps the receipt number it already has, so nobody is receipted twice.
export default function BulkResendReceiptsBar({ gifts, onDone, onClear }) {
  const { toast } = useToast();
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    try {
      const response = await base44.functions.invoke('resendDonationThankYou', {
        donation_ids: gifts.map((gift) => gift.id),
      });
      const data = response.data || {};
      if (!Array.isArray(data.results)) {
        throw new Error(data.reason || data.error || 'The receipts could not be resent.');
      }

      const failed = data.results.filter((r) => !r.ok);
      if (failed.length === 0) {
        toast({
          title: `${data.sent} receipt${data.sent === 1 ? '' : 's'} resent`,
          description: gifts.length === 1
            ? `Sent to ${data.results[0]?.sent_to || 'the donor'}.`
            : `Emailed to ${data.sent} donors with their tax receipts attached.`,
        });
      } else {
        toast({
          title: `${data.sent} sent · ${failed.length} could not be sent`,
          description: failed
            .slice(0, 3)
            .map((r) => `${r.sent_to || r.donation_id}: ${r.reason}`)
            .join(' · '),
          variant: 'destructive',
        });
      }

      onDone?.();
      onClear?.();
    } catch (err) {
      toast({
        title: 'Could not resend the receipts',
        description:
          err?.response?.data?.reason
          || err?.response?.data?.error
          || err?.message
          || 'The receipts could not be resent.',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 px-3 py-2 mb-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="font-medium">{gifts.length} selected</span>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          onClick={onClear}
          disabled={sending}
        >
          <X className="h-3 w-3" /> Clear
        </button>
      </div>
      <Button size="sm" className="h-8 gap-1.5" onClick={send} disabled={sending}>
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
        {sending
          ? `Sending ${gifts.length}…`
          : `Resend ${gifts.length} receipt${gifts.length === 1 ? '' : 's'}`}
      </Button>
    </div>
  );
}