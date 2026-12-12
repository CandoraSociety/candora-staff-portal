import { ExternalLink } from 'lucide-react';

const DYMO_PAGE = 'https://localhost:41951/DYMO/DLS/Printing/GetPrinters';

export default function GiftShopPrinterBrowserHelp({ onOpen }) {
  return (
    <details className="rounded-lg border bg-card p-2.5 text-xs">
      <summary className="cursor-pointer font-semibold">Browser connection help</summary>
      <div className="mt-2 space-y-2 leading-relaxed text-muted-foreground">
        <p>This is the same DYMO browser page used on the first computer, not a different installation or a connection fix by itself.</p>
        <a href={DYMO_PAGE} target="_blank" rel="noopener noreferrer" onClick={onOpen} className="inline-flex items-center gap-1.5 font-semibold text-foreground underline underline-offset-2">
          <ExternalLink className="h-3.5 w-3.5" /> Open DYMO browser page
        </a>
        <p>If that page shows a certificate warning for localhost, use Advanced → Proceed only if it is your installed DYMO service. Returning here runs one connection check, not a continuous wait.</p>
      </div>
    </details>
  );
}