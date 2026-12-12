import { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { connectDymoPrinter } from '@/lib/dymoService';
import useGiftShopPrintQueue from '@/lib/useGiftShopPrintQueue';
import useDymoPrinter from '@/lib/useDymoPrinter';
import { newInviteToken } from '@/lib/giftShopInvites';

const TOKEN_KEY = 'kgs_checkin_desk_token';

// Lives above the portal tabs, not inside the QR dialog. A saved desk resumes
// when this computer opens the staff app, including any unprinted arrival.
export default function useGiftShopCheckinDeskController() {
  const [session, setSession] = useState(null);
  const [dymo, setDymo] = useDymoPrinter();
  const sessionRef = useRef(null);
  const restoreRef = useRef(null);
  const openingRef = useRef(null);
  const handlePrinterReady = (target) => setDymo(target);
  const queue = useGiftShopPrintQueue(session, dymo, handlePrinterReady);

  useEffect(() => {
    let alive = true;
    restoreRef.current = (async () => {
      // Carry the exact QR desk into a top-level printer window, even when
      // embedded-preview storage is partitioned from top-level storage.
      const params = new URLSearchParams(window.location.search);
      const linkedToken = window.location.pathname.endsWith('/kids-gift-shop/sign-in')
        ? params.get('checkin_desk') : '';
      const token = linkedToken || localStorage.getItem(TOKEN_KEY);
      if (!token) return;
      const { items } = await base44.entities.GiftShopDeskSession.filter({ token }, { limit: 1 });
      const record = items[0];
      if (!alive || record?.status !== 'active') return;
      localStorage.setItem(TOKEN_KEY, token);
      sessionRef.current = record;
      setSession(record);
    })().catch(err => { if (alive) queue.setError(`Could not reconnect the check-in desk: ${err.message}`); });
    return () => { alive = false; };
  }, []);

  const openDesk = async () => {
    await restoreRef.current;
    if (openingRef.current) return openingRef.current;
    openingRef.current = (async () => {
      try {
        if (!sessionRef.current) {
          const record = await base44.entities.GiftShopDeskSession.create({
            token: newInviteToken(), desk_name: 'Kids Gift Shop check-in',
            printer_name: '', status: 'active', last_seen_at: new Date().toISOString(),
          });
          localStorage.setItem(TOKEN_KEY, record.token);
          sessionRef.current = record;
          setSession(record);
        }
        // The browser only allows this computer's printer service to be reached
        // from a real click, so the connection is made here, while the staff
        // member's click still counts, and every later check-in reuses it.
        handlePrinterReady(await connectDymoPrinter());
      } catch (err) {
        queue.setError(`Could not open the check-in desk: ${err.message}`);
      }
    })().finally(() => { openingRef.current = null; });
    return openingRef.current;
  };

  // Called straight from a click, with nothing awaited before it, so the
  // browser still treats the printer request as coming from that click.
  const connectPrinter = () => {
    connectDymoPrinter()
      .then(target => { if (target) handlePrinterReady(target); })
      .catch(() => {});
  };

  // At the event the desk is often opened and left alone. A tap anywhere in
  // that window is the click the browser needs, so it tries the printer then,
  // and keeps trying on later taps until it is connected. Duplicate attempts
  // are merged, so tapping quickly never stacks up requests.
  useEffect(() => {
    if (dymo) return undefined;
    const tap = () => connectPrinter();
    window.addEventListener('pointerdown', tap, true);
    return () => window.removeEventListener('pointerdown', tap, true);
  }, [dymo]);

  return { session, dymo, ...queue, openDesk, connectPrinter, handlePrinterReady };
}