import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, ExternalLink, Loader2, Printer } from "lucide-react";
import { findDymoPrinter, connectDymoPrinter } from "@/lib/dymoService";
import GiftShopPrinterWindowHelp from '@/components/winterwonderland/GiftShopPrinterWindowHelp';
import GiftShopPrinterConnectionError from '@/components/winterwonderland/GiftShopPrinterConnectionError';

// DYMO Connect is a small service running on the computer itself, behind a
// self-signed certificate, so a browser refuses to talk to it until that
// computer has been allowed once. This panel is that one step: a single button
// opens the printer page, then the panel waits and switches itself on the
// moment the printer answers. Browser local-network permission is separate:
// no webpage can grant that permission on the user's behalf.
// Use the host DYMO's own page reports, so the certificate the person accepted
// in that tab is the same origin the app then talks to.
const TRUST_URL = 'https://localhost:41951/DYMO/DLS/Printing/GetPrinters';

export default function GiftShopPrinterSetup({ target, onReady, deskToken }) {
  const [waiting, setWaiting] = useState(false);
  const [checking, setChecking] = useState(false);
  const foundRef = useRef(false);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  // Keeps looking while the person is on the warning page and after they come
  // back, so nothing has to be clicked a second time.
  useEffect(() => {
    if (!waiting || target) return undefined;
    let alive = true;
    let tries = 0;

    const tick = async () => {
      tries += 1;
      const found = await findDymoPrinter().catch(() => null);
      if (!alive) return;
      if (found) {
        foundRef.current = true;
        setWaiting(false);
        readyRef.current?.(found);
      } else if (tries >= 120) {
        setWaiting(false);
      }
    };

    tick();
    const timer = setInterval(tick, 2500);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [waiting, target]);

  // Coming back to the app is the usual moment the printer starts answering.
  useEffect(() => {
    if (target) return undefined;
    const look = () => {
      if (foundRef.current) return;
      findDymoPrinter().then((found) => {
        if (found) {
          foundRef.current = true;
          readyRef.current?.(found);
        }
      }).catch(() => {});
    };
    window.addEventListener('focus', look);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.removeEventListener('focus', look);
      document.removeEventListener('visibilitychange', look);
    };
  }, [target]);

  if (target) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/5 p-3">
        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
        <p className="text-xs leading-relaxed">
          <span className="font-semibold">Printer found.</span> Labels are sent straight to {target.printer} at
          their saved size, without a print window. Keep Candora 360 open on this computer for QR check-ins.
        </p>
      </div>
    );
  }

  const checkAgain = async () => {
    setChecking(true);
    setWaiting(false);
    // Start a fresh request from this click, even if a background check exists.
    const found = await connectDymoPrinter().catch(() => null);
    setChecking(false);
    if (found) {
      foundRef.current = true;
      readyRef.current?.(found);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border bg-muted/30 p-3">
      <div className="flex items-center gap-2">
        <Printer className="h-4 w-4 text-accent" />
        <p className="text-xs font-semibold">Printer connection not yet confirmed</p>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        This page has not reached DYMO Connect yet; that does not mean the printer itself is disconnected.
        Try Connect printer first. Use the steps below only if this browser needs permission.
      </p>
      <GiftShopPrinterConnectionError />
      <GiftShopPrinterWindowHelp deskToken={deskToken} />
      <ol className="ml-4 list-decimal space-y-1 text-xs text-muted-foreground">
        <li>In Chrome or Edge, open the site controls beside this page’s address → Site settings → Apps on this device (or Local network access) → Allow, then reload this page.</li>
        <li>Open <span className="font-semibold text-foreground">DYMO Connect</span> and leave its Web Service running. A successful Windows test print checks the driver, not this web connection.</li>
        <li>
          Click the button below, then choose <span className="font-semibold text-foreground">Advanced → Proceed</span>{' '}
          on the warning page, and close that tab.
        </li>
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => {
            setWaiting(true);
            window.open(TRUST_URL, '_blank', 'noopener');
          }}
        >
          <ExternalLink className="h-3.5 w-3.5" /> Allow printing on this computer
        </Button>
        <Button size="sm" variant="outline" onClick={checkAgain} disabled={checking}>
          {checking && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {checking ? 'Connecting…' : 'Connect printer'}
        </Button>
      </div>
      {checking && (
        <p role="status" className="text-xs leading-relaxed text-muted-foreground">
          Choose Allow if the browser asks to access apps on this computer. Leave this page open while the connection check finishes.
        </p>
      )}
      {waiting && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for the printer to answer…
        </p>
      )}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        QR check-ins wait here until a DYMO is connected. Connecting it sends the waiting name tags automatically.
      </p>
    </div>
  );
}