import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

// This is the original DYMO service page. Visiting it directly lets the
// browser show certificate/service errors that a cross-origin fetch hides.
const SERVICE_PAGE = 'https://localhost:41951/DYMO/DLS/Printing/GetPrinters';

export default function GiftShopPrinterAccess({ onOpen }) {
  return (
    <div className="space-y-2 rounded-lg border bg-card p-3 text-xs">
      <p className="font-semibold">Step 1: Allow printing on this computer</p>
      <p className="leading-relaxed text-muted-foreground">
        Open the DYMO service page below. A page of printer text is expected, not a label preview.
        If a privacy warning appears, only continue if the address is localhost:41951 and this is
        the DYMO service installed on this computer. Then return here for Step 2.
      </p>
      <Button asChild size="sm" variant="outline">
        <a href={SERVICE_PAGE} target="_blank" rel="noopener noreferrer" onClick={onOpen}>
          <ExternalLink className="h-3.5 w-3.5" /> 1. Allow printing on this computer
        </a>
      </Button>
      <p className="leading-relaxed text-muted-foreground">
        If that page cannot open, start the DYMO Web Service from DYMO Connect on this computer,
        then open it again. Printing through the normal printer window does not confirm this service is running.
      </p>
    </div>
  );
}