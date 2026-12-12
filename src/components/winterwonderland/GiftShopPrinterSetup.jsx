import { Button } from '@/components/ui/button';
import { Check, Loader2, Printer } from 'lucide-react';
import useDymoConnection from '@/lib/useDymoConnection';
import GiftShopPrinterWindowHelp from '@/components/winterwonderland/GiftShopPrinterWindowHelp';
import GiftShopPrinterConnectionError from '@/components/winterwonderland/GiftShopPrinterConnectionError';

export default function GiftShopPrinterSetup({ target, onReady, deskToken }) {
  const { checking, error, reportNote, connect } = useDymoConnection(onReady);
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
        Press Connect printer to check automatic printing on this computer. A failed connection does not necessarily mean the printer software is missing. Connection details are saved privately to help identify the failing step.
      </p>
      <GiftShopPrinterWindowHelp deskToken={deskToken} />
      <Button size="sm" onClick={connect} disabled={checking}>
        {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        {checking ? 'Checking connection…' : 'Connect printer'}
      </Button>
      {!checking && <GiftShopPrinterConnectionError />}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {reportNote && <p role="status" className="text-xs text-muted-foreground">{reportNote}</p>}
    </div>
  );
}