import { useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useGiftShopCheckinDesk from '@/lib/giftShopCheckinDeskContext';
import giftShopSystemLabels from '@/lib/giftShopSystemLabels';
import giftShopSystemPrintWindow from '@/lib/giftShopSystemPrintWindow';
import { prepareGiftShopSystemJob, confirmGiftShopSystemJob } from '@/lib/giftShopSystemQueue';

export default function GiftShopQueueSystemPrint() {
  const desk = useGiftShopCheckinDesk();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const print = async () => {
    if (busy || !desk?.session) return;
    setBusy(true); setError('');
    let printWindow;
    try {
      printWindow = giftShopSystemPrintWindow();
      const ticket = await prepareGiftShopSystemJob(desk.session.id);
      const labels = await giftShopSystemLabels({ ...ticket, sentLabelKeys: ticket.job.sent_label_keys || [] });
      await printWindow.show(labels, async () => {
        await confirmGiftShopSystemJob(ticket, labels.map(label => label.key));
        desk.systemPrintCompleted();
        window.base44NativeBridge?.haptics?.notification('success');
      });
    } catch (failure) {
      printWindow?.close(); setError(failure.message);
    } finally { setBusy(false); }
  };
  return (
    <div className="space-y-1.5 rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">If automatic printing cannot connect, print the next waiting family using the installed printer. Confirm the labels in the print window only after they come out.</p>
      <Button size="sm" variant="outline" onClick={print} disabled={busy} className="h-auto whitespace-normal text-left">
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        {busy ? 'Preparing waiting labels…' : 'Print waiting labels with system dialog'}
      </Button>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}