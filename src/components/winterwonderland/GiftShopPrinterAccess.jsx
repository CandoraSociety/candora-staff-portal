import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getSavedDymoService } from '@/lib/dymoWebService';

export default function GiftShopPrinterAccess({ onOpen }) {
  // Use the endpoint this computer actually connected to, not always port 41951.
  // Until discovery succeeds, the standard address is only a diagnostic link.
  const service = getSavedDymoService() || { protocol: 'https:', host: 'localhost', port: 41951 };
  const servicePage = `${service.protocol}//${service.host}:${service.port}/DYMO/DLS/Printing/GetPrinters`;
  return (
    <div className="space-y-2 rounded-lg border bg-card p-3 text-xs">
      <p className="font-semibold">Step 1: Check DYMO on this computer</p>
      <p className="leading-relaxed text-muted-foreground">
        This opens the DYMO background service on this computer, not an online page or permission screen.
        A working service shows printer text. Browser permission for Candora 360 is requested separately in Step 2.
      </p>
      <Button asChild size="sm" variant="outline">
        <a href={servicePage} target="_blank" rel="noopener noreferrer" onClick={onOpen}>
          <ExternalLink className="h-3.5 w-3.5" /> 1. Open DYMO service page
        </a>
      </Button>
      <div className="space-y-2 rounded-md border border-warning/40 bg-warning/10 p-2.5 leading-relaxed">
        <p className="font-semibold">If the page says “can’t connect”</p>
        <p>Close that tab. On Windows, click the hidden-icons arrow beside the clock, right-click the DYMO Web Service icon, choose <strong>Diagnose…</strong>, then <strong>Yes</strong>. On Mac, use the DYMO icon near Wi-Fi.</p>
        <p>DYMO’s own diagnosis checks the running service and its certificate. If it succeeds, return here and press <strong>2. Connect printer</strong>. A normal printer-window print can work even when this service does not.</p>
        <details>
          <summary className="cursor-pointer font-semibold">No DYMO icon beside the clock?</summary>
          <p className="mt-1">On Windows, open File Explorer → This PC → Local Disk (C:) → Program Files (x86) → DYMO → DYMO Connect, and open <strong>DYMO.WebApi.Win.Host</strong>. Then run Diagnose from its icon beside the clock.</p>
        </details>
        <a className="inline-block font-semibold underline underline-offset-2" href="https://help.dymo.com/s/article/How-to-troubleshoot-DYMO-Web-Service?language=en_US" target="_blank" rel="noopener noreferrer">DYMO’s official start and repair instructions</a>
      </div>
    </div>
  );
}