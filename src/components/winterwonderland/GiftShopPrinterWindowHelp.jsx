import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GiftShopPrinterWindowHelp({ deskToken }) {
  if (window.self === window.top) return null;
  const path = '/winter-wonderland/kids-gift-shop/sign-in'
    + (deskToken ? `?checkin_desk=${encodeURIComponent(deskToken)}` : '');
  return (
    <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
      <p>An embedded window needs separate browser permission to reach DYMO. Open the sign-in desk in its own window to connect directly on the printer computer.</p>
      <Button size="sm" variant="outline" asChild>
        <a href={path} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="h-3.5 w-3.5" /> Open printer desk window
        </a>
      </Button>
    </div>
  );
}