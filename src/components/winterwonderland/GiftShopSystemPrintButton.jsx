import { useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import giftShopSystemLabels from '@/lib/giftShopSystemLabels';
import giftShopSystemPrintWindow from '@/lib/giftShopSystemPrintWindow';

export default function GiftShopSystemPrintButton({ records, families, qrLink, disabled = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const print = async () => {
    if (busy) return;
    setBusy(true); setError('');
    let printWindow;
    try {
      printWindow = giftShopSystemPrintWindow();
      const labels = await giftShopSystemLabels({ records, families, qrLink });
      await printWindow.show(labels);
    } catch (failure) {
      printWindow?.close(); setError(failure.message);
    } finally { setBusy(false); }
  };
  return (
    <div className="no-print space-y-1">
      <Button size="sm" variant="outline" onClick={print} disabled={disabled || busy}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        {busy ? 'Preparing printer chooser…' : 'Print with system dialog'}
      </Button>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}