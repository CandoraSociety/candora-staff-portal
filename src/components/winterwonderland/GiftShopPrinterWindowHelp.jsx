import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GiftShopPrinterWindowHelp({ deskToken }) {
  if (!deskToken || window.self === window.top) return null;
  const path = `/winter-wonderland/kids-gift-shop/sign-in?checkin_desk=${encodeURIComponent(deskToken)}`;
  return (
    <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
      <p>The embedded preview may block access to a printer on this computer. Open this same desk in its own window to allow the connection.</p>
      <Button size="sm" variant="outline" onClick={() => window.open(path, '_blank', 'noopener')}>
        <ExternalLink className="h-3.5 w-3.5" /> Open printer desk window
      </Button>
    </div>
  );
}