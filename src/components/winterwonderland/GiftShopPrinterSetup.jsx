import { Button } from '@/components/ui/button';
import { Check, Loader2, Printer } from 'lucide-react';
import useDymoConnection from '@/lib/useDymoConnection';
import GiftShopPrinterWindowHelp from '@/components/winterwonderland/GiftShopPrinterWindowHelp';
import GiftShopPrinterConnectionError from '@/components/winterwonderland/GiftShopPrinterConnectionError';
import GiftShopPrinterBrowserHelp from '@/components/winterwonderland/GiftShopPrinterBrowserHelp';

export default function GiftShopPrinterSetup({ target, onReady, deskToken }) {
  const { checking, error, connect, watchForReturn } = useDymoConnection(onReady);
  if (target) return (
    <div className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/5 p-3">
      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
      <p className="text-xs leading-relaxed">
        <span className="font-semibold">Printer found.</span> Labels are sent straight to {target.printer} at
        their saved size, without a print window. Keep Candora 360 open on this computer for QR check-ins.
      </p>
    </div>
  );
  return (
    <div className="space-y-2.5 rounded-xl border bg-muted/30 p-3">
      <div className="flex items-center gap-2">
        <Printer className="h-4 w-4 text-accent" />
        <p className="text-xs font-semibold">Connect label printing</p>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        This checks the browser’s connection to DYMO using the same method on either computer. It does not
        change the printer installation.
      </p>
      <GiftShopPrinterWindowHelp deskToken={deskToken} />
      <Button size="sm" onClick={connect} disabled={checking}>
        {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        {checking ? 'Checking connection…' : 'Connect printer'}
      </Button>
      {checking && <p role="status" className="text-xs text-muted-foreground">
        Checking for up to 25 seconds. Choose Allow if the browser asks for access to apps on this computer.
      </p>}
      {!checking && <GiftShopPrinterConnectionError />}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <GiftShopPrinterBrowserHelp onOpen={watchForReturn} />
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Check-ins stay saved while the browser connection is unavailable. Connecting sends waiting name tags automatically.
      </p>
    </div>
  );
}