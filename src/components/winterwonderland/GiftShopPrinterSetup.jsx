import { Button } from '@/components/ui/button';
import { Check, Loader2, Printer } from 'lucide-react';
import useDymoConnection from '@/lib/useDymoConnection';
import GiftShopPrinterWindowHelp from '@/components/winterwonderland/GiftShopPrinterWindowHelp';
import GiftShopPrinterConnectionError from '@/components/winterwonderland/GiftShopPrinterConnectionError';
import GiftShopPrinterAccess from '@/components/winterwonderland/GiftShopPrinterAccess';

export default function GiftShopPrinterSetup({ target, onReady, deskToken }) {
  const { checking, error, reportNote, connect, watchForReturn } = useDymoConnection(onReady);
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
      <GiftShopPrinterWindowHelp deskToken={deskToken} />
      <GiftShopPrinterAccess onOpen={watchForReturn} />
      <p className="text-xs leading-relaxed text-muted-foreground">
        <span className="font-semibold text-foreground">Step 2: Connect printer.</span> Choose Allow if this site asks to access apps on this computer. Opening the service page alone does not confirm a connection.
      </p>
      <Button size="sm" onClick={connect} disabled={checking}>
        {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        {checking ? 'Checking connection…' : '2. Connect printer'}
      </Button>
      {!checking && <GiftShopPrinterConnectionError />}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {reportNote && <p role="status" className="text-xs text-muted-foreground">{reportNote}</p>}
    </div>
  );
}