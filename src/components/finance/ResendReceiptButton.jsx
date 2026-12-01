import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Mail, Loader2 } from 'lucide-react';

// One click resends a donor the thank-you email with their tax receipt attached.
// The receipt number already issued for the gift is reused, so the same gift is
// never receipted twice.
export default function ResendReceiptButton({ gift, onSent }) {
  const { toast } = useToast();
  const [sending, setSending] = useState(false);

  const resend = async (event) => {
    event.stopPropagation();
    setSending(true);
    try {
      const response = await base44.functions.invoke('resendDonationThankYou', {
        donation_id: gift.id,
      });
      const data = response.data || {};
      if (data.ok === false) throw new Error(data.reason || 'The email could not be sent.');

      toast({
        title: 'Receipt and email resent',
        description: data.receipt_number
          ? `${data.sent_to} · tax receipt ${data.receipt_number} attached.`
          : `Sent to ${data.sent_to}.`,
      });
      onSent?.();
    } catch (err) {
      toast({
        title: 'Could not resend',
        description:
          err?.response?.data?.reason
          || err?.response?.data?.error
          || err?.message
          || 'The email could not be sent.',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      className="h-7 gap-1 px-2 text-xs"
      onClick={resend}
      disabled={sending}
      title={`Resend the receipt and email to ${gift.donor_email}`}
    >
      {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
      <span className="hidden sm:inline">{sending ? 'Sending…' : 'Resend receipt'}</span>
    </Button>
  );
}