import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useGiftShopCheckinDesk from '@/lib/giftShopCheckinDeskContext';

export default function GiftShopDeskPrintStatus({ onOpen }) {
  const desk = useGiftShopCheckinDesk();
  if (!desk?.session) return null;
  const waiting = ['needs_print', 'error'].includes(desk.printState) || !desk.dymo;
  const message = desk.error || (desk.printState === 'printing' ? 'Sending name tags to the printer…'
    : !desk.dymo ? 'The printer connection has not been confirmed in this page.'
    : waiting ? 'Check-in saved; name tags are waiting to be sent.'
    : desk.printState === 'printed' ? 'Name tags sent to the printer.'
    : `Automatic QR printing ready: ${desk.dymo.printer}.`);
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2 text-xs">
      <Printer className="h-3.5 w-3.5 text-muted-foreground" />
      <span className={waiting ? 'text-destructive' : 'text-muted-foreground'}>{message}</span>
      <Button size="sm" variant="ghost" onClick={onOpen} className="ml-auto">{waiting ? 'Resolve printing' : 'View desk'}</Button>
    </div>
  );
}