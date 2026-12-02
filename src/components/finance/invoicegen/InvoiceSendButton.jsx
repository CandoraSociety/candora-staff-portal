import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Mail, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { buildInvoiceDocumentHtml } from './invoiceDocumentHtml';

// Emails an invoice to the customer from the list, whatever month it belongs
// to, and marks it sent so a past invoice is never left waiting unnoticed.
export default function InvoiceSendButton({ invoice, onSent }) {
  const [open, setOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const start = () => {
    setRecipient(invoice.counterparty_email || '');
    setError('');
    setOpen(true);
  };

  const send = async () => {
    const to = recipient.trim();
    if (!to) { setError('Enter an email address.'); return; }
    setSending(true);
    setError('');
    try {
      await base44.integrations.Core.SendEmail({
        to,
        subject: `Invoice ${invoice.invoice_number || ''} — Candora`,
        html: buildInvoiceDocumentHtml({ invoice }),
      });
      if (invoice.status === 'draft' || invoice.status === 'to_be_sent') {
        await base44.entities.FinanceInvoice.update(invoice.id, { status: 'issued' });
      }
      setOpen(false);
      onSent?.();
    } catch {
      setError('Could not send the email. Check the address and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-7 px-2 gap-1.5"
        onClick={start}
        title="Email this invoice to the customer"
      >
        <Mail className="w-4 h-4" />Email
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-4 h-4" />Email Invoice {invoice.invoice_number || ''}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {invoice.counterparty_name} · {invoice.reference || 'Invoice'} · ${Number(invoice.total || 0).toFixed(2)}
            </p>
            <div>
              <Label className="text-xs">Send to (email)</Label>
              <Input
                value={recipient}
                onChange={e => { setRecipient(e.target.value); setError(''); }}
                placeholder="name@example.com"
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button className="gap-2" disabled={sending} onClick={send}>
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}Send invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}