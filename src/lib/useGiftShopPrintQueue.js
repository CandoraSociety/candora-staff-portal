import { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { findDymoPrinter } from '@/lib/dymoPrint';
import { connectDymoPrinter } from '@/lib/dymoService';
import { recoverGiftShopArrival, sendGiftShopPrintJob } from '@/lib/giftShopPrintQueue';

export default function useGiftShopPrintQueue(session, target, onPrinterReady) {
  const [arrival, setArrival] = useState(null);
  const [printState, setPrintState] = useState('idle');
  const [error, setError] = useState('');
  const printerRef = useRef(target);
  const readyRef = useRef(onPrinterReady);
  const wakeRef = useRef(null);
  printerRef.current = target;
  readyRef.current = onPrinterReady;

  useEffect(() => {
    if (!session?.id) return undefined;
    let alive = true, busy = false, requested = false, forceNext = false;
    let recovered = '', lastSeen = 0, lastProbe = 0, retryAt = 0, failures = 0;
    // The manual Print name tags button connects to DYMO directly. A waiting
    // family gets that same connection attempt, once per job, instead of the
    // quieter background check that can give up without ever reaching DYMO.
    let connectedFor = '';
    let continuation;
    const step = async (force) => {
      const desk = await base44.entities.GiftShopDeskSession.get(session.id);
      if (!alive || desk.status !== 'active') return false;
      if (desk.arrival_at && !desk.printed_at && recovered !== desk.arrival_at) {
        await recoverGiftShopArrival(desk);
        recovered = desk.arrival_at;
      }
      const { items } = await base44.entities.GiftShopPrintJob.filter(
        { desk_session_id: desk.id, status: { $in: ['pending', 'sending', 'blocked'] } },
        { sort: 'created_date', limit: 1 },
      );
      if (!alive) return false;
      const job = items[0];
      if (!job) connectedFor = '';
      if (!printerRef.current && job && (force || connectedFor !== job.id)) {
        connectedFor = job.id;
        const found = await connectDymoPrinter();
        if (!alive) return false;
        if (found) {
          printerRef.current = found;
          readyRef.current(found);
        }
      } else if (!printerRef.current && (force || Date.now() - lastProbe > 30000)) {
        lastProbe = Date.now();
        const found = await findDymoPrinter();
        if (!alive) return false;
        if (found) {
          printerRef.current = found;
          readyRef.current(found);
        }
      }
      if (Date.now() - lastSeen > 60000) {
        await base44.entities.GiftShopDeskSession.update(desk.id, {
          last_seen_at: new Date().toISOString(),
          ...(printerRef.current ? { printer_name: printerRef.current.printer } : {}),
        });
        lastSeen = Date.now();
      }
      if (!job || !alive) return false;
      setPrintState('printing');
      const result = await sendGiftShopPrintJob(job, printerRef.current, family => {
        if (alive) setArrival(family);
      }, force);
      if (!alive) return false;
      failures = 0;
      setPrintState(result.state);
      setError(result.error);
      return result.again;
    };
    const run = async (force = false) => {
      forceNext ||= force;
      if (!alive) return;
      if (busy) { requested = true; return; }
      if (!forceNext && Date.now() < retryAt) return;
      busy = true;
      try {
        const work = async () => {
          const forced = forceNext;
          forceNext = false;
          return step(forced);
        };
        const again = navigator.locks?.request
          ? await navigator.locks.request(`kgs-queue-${session.id}`, { ifAvailable: true }, lock => lock ? work() : false)
          : await work();
        if (alive && again) requested = true;
        retryAt = 0;
      } catch (err) {
        // This path only covers work that has not made an uncertain printer
        // submission. Those submissions are blocked inside sendGiftShopPrintJob.
        failures += 1;
        const limited = (err.status || err.response?.status) === 429;
        const delay = limited ? 60000 : Math.min(60000, 5000 * (2 ** Math.min(failures, 4)));
        retryAt = Date.now() + delay;
        if (alive) {
          setPrintState('needs_print');
          setError(`Name tags remain saved. Retrying automatically in ${delay / 1000} seconds: ${err.message}`);
        }
      } finally {
        busy = false;
        if (alive && requested) {
          requested = false;
          continuation = setTimeout(() => run(), Math.max(0, retryAt - Date.now()));
        }
      }
    };
    wakeRef.current = run;
    // Start the backup monitor even if the realtime connection is unavailable.
    const timer = setInterval(() => run(), 5000);
    const focus = () => { if (!document.hidden) run(); };
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    const unsubscribers = [];
    try {
      unsubscribers.push(base44.entities.GiftShopPrintJob.subscribe(event => {
        if (!event.data?.desk_session_id || event.data.desk_session_id === session.id) run();
      }));
      unsubscribers.push(base44.entities.GiftShopDeskSession.subscribe(event => {
        if (event.id === session.id) run();
      }));
    } catch (err) { console.warn('Check-in printing is using the backup monitor:', err.message); }
    run();
    return () => {
      alive = false;
      wakeRef.current = null;
      clearInterval(timer);
      clearTimeout(continuation);
      unsubscribers.forEach(unsubscribe => unsubscribe?.());
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [session?.id]);

  useEffect(() => { if (target) wakeRef.current?.(); }, [target]);
  return { arrival, printState, error, setError, retryPrint: () => wakeRef.current?.(true),
    systemPrintCompleted: () => { setPrintState('printed'); setError(''); wakeRef.current?.(); } };
}