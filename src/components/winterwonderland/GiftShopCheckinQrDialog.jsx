import React, { useEffect, useState } from 'react';
import useGiftShopCheckinDesk from '@/lib/giftShopCheckinDeskContext';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Check, Copy, Loader2, Printer, QrCode } from 'lucide-react';
import { printDymoCheckinQr, dymoBlockedReason } from '@/lib/dymoPrint';
import { connectDymoPrinter } from '@/lib/dymoService';
import { PUBLIC_APP_ORIGIN } from '@/lib/giftShopInvites';
import { qrImageUrl } from '@/lib/giftShopElf';
import GiftShopNameTag from '@/components/winterwonderland/GiftShopNameTag';
import GiftShopGuardianTag from '@/components/winterwonderland/GiftShopGuardianTag';
import GiftShopPrinterSetup from '@/components/winterwonderland/GiftShopPrinterSetup';
import GiftShopSystemPrintButton from '@/components/winterwonderland/GiftShopSystemPrintButton';
import GiftShopQueueSystemPrint from '@/components/winterwonderland/GiftShopQueueSystemPrint';


// The check-in QR code for this desk computer. The family scans it on their
// phone, types their six-digit code and their name; the arrival lands on this
// computer, which prints the parent or guardian name tag to the DYMO attached
// to it — no computer ever needs to be identified, because DYMO Connect only
// ever talks to the printer on the machine the page is open on.
const checkinLink = (token) => `${PUBLIC_APP_ORIGIN}/functions/giftShopCheckinForm?t=${token}`;

export default function GiftShopCheckinQrDialog({ open, onOpenChange }) {
  const { session, dymo, arrival, printState, error, setError, openDesk, retryPrint, handlePrinterReady } = useGiftShopCheckinDesk();
  const [copied, setCopied] = useState(false);
  const [qrPrint, setQrPrint] = useState('idle');

  // Opening or closing the QR window never resets a waiting print or stops
  // this computer's listener; the persistent desk owns both.
  useEffect(() => {
    if (open) openDesk();
  }, [open]);

  const link = session ? checkinLink(session.token) : '';

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Prints this desk's own QR code on a label, so a fresh sticker can be put
  // over the old one whenever the code changes.
  const printQr = async () => {
    setError('');
    setQrPrint('printing');
    try {
      const target = dymo || await connectDymoPrinter();
      if (!target) throw new Error(await dymoBlockedReason());
      handlePrinterReady(target);
      await printDymoCheckinQr(link, target);
      setQrPrint('printed');
      setTimeout(() => setQrPrint('idle'), 4000);
    } catch (err) {
      setQrPrint('idle');
      setError(`Could not print the QR code: ${err.message}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogTitle className="flex items-center gap-2 font-display text-lg">
          <QrCode className="h-4 w-4" /> Check-in desk
        </DialogTitle>

        <p className="text-sm text-muted-foreground">
          Families scan this code with their phone camera, type the six-digit code from their confirmation email and
          their own name. Their children are signed in and every name tag — one per child and one for the parent or
          guardian — prints here automatically.
        </p>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {!session ? (
          <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Opening the check-in desk…
          </p>
        ) : (
          <>
            <div className="flex flex-col items-center gap-3 rounded-xl border bg-muted/30 p-4">
              <img
                src={qrImageUrl(link, 400)}
                alt="Scan to check in at the Kids Gift Shop"
                className="h-52 w-52 rounded-lg bg-white p-2"
              />
              <div className="flex w-full items-center gap-2">
                <Input readOnly value={link} aria-label="Check-in link" className="text-xs" />
                <Button size="sm" variant="outline" onClick={copy} className="flex-shrink-0">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
              </div>
              <Button size="sm" onClick={printQr} disabled={qrPrint === 'printing'} className="w-full">
                {qrPrint === 'printing'
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : qrPrint === 'printed'
                    ? <Check className="h-3.5 w-3.5" />
                    : <Printer className="h-3.5 w-3.5" />}
                {qrPrint === 'printing' ? 'Printing…' : qrPrint === 'printed' ? 'QR code printed' : 'Print QR Code'}
              </Button>
              <GiftShopSystemPrintButton qrLink={link} disabled={qrPrint === 'printing'} />
            </div>

            <GiftShopPrinterSetup target={dymo} onReady={handlePrinterReady} deskToken={session.token} />
            {(printState === 'needs_print' || printState === 'error' || !dymo) && <GiftShopQueueSystemPrint />}

            {arrival ? (
              <div className="space-y-3 rounded-xl border p-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Just checked in</p>
                  <p className="font-display text-lg font-bold leading-tight">{arrival.guardian_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(arrival.children || []).map((child) => child.child_name || child.participant_name).join(', ')}
                  </p>
                </div>

                {printState === 'printing' && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Printing the name tags…
                  </p>
                )}
                {printState === 'printed' && (
                  <p className="flex items-center gap-2 text-sm font-semibold text-success">
                    <Check className="h-4 w-4" /> Name tags sent to the printer
                  </p>
                )}
                {['needs_print', 'error'].includes(printState) && (
                  <Button size="sm" onClick={retryPrint}>
                    <Printer className="h-3.5 w-3.5" /> Retry sending name tags
                  </Button>
                )}

                <div className="flex flex-col items-center gap-2 rounded-lg bg-card p-2">
                  {(arrival.children || []).map(child => (
                    <GiftShopNameTag key={child.id} tag={child} />
                  ))}
                  <GiftShopGuardianTag family={arrival} />
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                Waiting for the first family to check in.
              </p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}