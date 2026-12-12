import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GiftShopPrinterWindowHelp({ deskToken }) {
  if (window.self === window.top) return null;
  // A relative link from the editor opens its preview host again. Use the
  // verified published origin to leave that frame, keeping the same saved desk.
  const deskUrl = 'https://candora360.ca/winter-wonderland/kids-gift-shop/sign-in'
    + (deskToken ? `?checkin_desk=${encodeURIComponent(deskToken)}` : '');
  return (
    <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
      <p>This desk is inside another page. The button below opens the published Candora 360 site directly, not another preview window, and keeps this desk’s saved check-ins. Open it on the computer connected to the DYMO, sign in if asked, then choose Check-in QR → Connect printer.</p>
      <Button size="sm" variant="outline" asChild>
        <a href={deskUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="h-3.5 w-3.5" /> Open live printer desk
        </a>
      </Button>
    </div>
  );
}