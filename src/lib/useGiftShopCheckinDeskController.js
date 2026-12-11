import { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import printDymoTags, { findDymoPrinter } from '@/lib/dymoPrint';
import { newInviteToken } from '@/lib/giftShopInvites';

const TOKEN_KEY = 'kgs_checkin_desk_token';

// Lives above the portal tabs, not inside the QR dialog. A saved desk resumes
// when this computer opens the staff app, including any unprinted arrival.
export default function useGiftShopCheckinDeskController() {
  const [session, setSession] = useState(null);
  const [dymo, setDymo] = useState(null);
  const [arrival, setArrival] = useState(null);
  const [printState, setPrintState] = useState('idle');
  const [error, setError] = useState('');
  const sessionRef = useRef(null);
  const printerRef = useRef(null);
  const pendingRef = useRef(null);
  const attemptedRef = useRef('');
  const sentRef = useRef(new Set());
  const busyRef = useRef(false);
  const stateRef = useRef('idle');
  const handlerRef = useRef(null);
  const restoreRef = useRef(null);
  const openingRef = useRef(null);

  const changeState = (value) => {
    stateRef.current = value;
    setPrintState(value);
  };

  const handlePrinterReady = (target) => {
    printerRef.current = target;
    setDymo(target);
    if (target && pendingRef.current && stateRef.current === 'needs_print') {
      handlerRef.current?.(pendingRef.current, true);
    }
  };

  const handleArrival = async (record, force = false) => {
    if (!record?.arrival_at) return;
    const key = `${record.id}:${record.arrival_at}`;
    if (record.printed_at) {
      sentRef.current.add(key);
      if (force || pendingRef.current?.arrival_at === record.arrival_at) changeState('printed');
      return;
    }
    pendingRef.current = record;
    if (busyRef.current || (!force && attemptedRef.current === key)) return;
    busyRef.current = true;
    attemptedRef.current = key;
    setError('');
    changeState('printing');
    try {
      const ids = record.arrival_registration_ids || [];
      const { items: rows } = await base44.entities.ProgramRegistration.filter(
        { id: { $in: ids } }, { limit: Math.max(ids.length, 1) },
      );
      if (!rows.length) throw new Error('The checked-in family could not be loaded. Their check-in is still saved.');
      const family = {
        guardian_name: record.arrival_guardian_name || '',
        time_slot: rows[0].time_slot || '',
        children: rows,
      };
      setArrival(family);
      const target = printerRef.current || await findDymoPrinter();
      if (!target) {
        changeState('needs_print');
        setError('Check-in saved, but this computer cannot reach a connected DYMO printer. Connect it below, then the waiting name tags will be sent automatically.');
        return;
      }
      printerRef.current = target;
      setDymo(target);
      const send = async () => {
        const latest = await base44.entities.GiftShopDeskSession.get(record.id);
        if (latest.arrival_at === record.arrival_at && latest.printed_at) {
          sentRef.current.add(key);
          changeState('printed');
          return;
        }
        if (!sentRef.current.has(key)) {
          await printDymoTags(rows, target, [family]);
          // An acknowledgement failure must not send the labels a second time.
          sentRef.current.add(key);
        }
        // A newer family may have arrived while these labels were printing.
        // Only acknowledge the exact arrival actually submitted to DYMO.
        await base44.entities.GiftShopDeskSession.updateMany(
          { id: record.id, arrival_at: record.arrival_at, printed_at: null },
          { $set: { printed_at: new Date().toISOString(), printer_name: target.printer } },
        );
        changeState('printed');
      };
      // The portal and its separate sign-in window can both be open. Only one
      // window on this computer may submit this arrival to the printer.
      if (navigator.locks?.request) {
        await navigator.locks.request(`kgs-print-${record.id}`, send);
      } else {
        await send();
      }
    } catch (err) {
      changeState('error');
      setError(`Name tags were not confirmed by the printer: ${err.message}`);
    } finally {
      busyRef.current = false;
      if (pendingRef.current && pendingRef.current.arrival_at !== record.arrival_at) {
        handlerRef.current?.(pendingRef.current);
      }
    }
  };
  handlerRef.current = handleArrival;

  useEffect(() => {
    let alive = true;
    restoreRef.current = (async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return;
      const { items } = await base44.entities.GiftShopDeskSession.filter({ token }, { limit: 1 });
      const record = items[0];
      if (!alive || record?.status !== 'active') return;
      sessionRef.current = record;
      setSession(record);
    })().catch(err => { if (alive) setError(`Could not reconnect the check-in desk: ${err.message}`); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!session?.id) return undefined;
    let alive = true;
    let reading = false;
    const refresh = async () => {
      if (!alive || reading) return;
      reading = true;
      try {
        const record = await base44.entities.GiftShopDeskSession.get(session.id);
        if (!alive || record.status !== 'active') return;
        if (stateRef.current === 'needs_print' && !busyRef.current) {
          const target = await findDymoPrinter();
          if (!alive) return;
          if (target) handlePrinterReady(target);
        }
        await handlerRef.current?.(record);
      } catch (err) {
        if (alive) setError(`Could not receive check-ins at this desk: ${err.message}`);
      } finally {
        reading = false;
      }
    };
    const unsubscribe = base44.entities.GiftShopDeskSession.subscribe(event => {
      if (event?.id === session.id || event?.data?.id === session.id) refresh();
    });
    refresh();
    const timer = setInterval(refresh, 10000);
    const onVisible = () => { if (!document.hidden) refresh(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      unsubscribe?.();
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [session?.id]);

  const openDesk = async () => {
    await restoreRef.current;
    if (openingRef.current) return openingRef.current;
    openingRef.current = (async () => {
      try {
        const target = await findDymoPrinter();
        handlePrinterReady(target);
        if (sessionRef.current) return;
        const record = await base44.entities.GiftShopDeskSession.create({
          token: newInviteToken(), desk_name: 'Kids Gift Shop check-in',
          printer_name: target?.printer || '', status: 'active',
          last_seen_at: new Date().toISOString(),
        });
        localStorage.setItem(TOKEN_KEY, record.token);
        sessionRef.current = record;
        setSession(record);
      } catch (err) {
        setError(`Could not open the check-in desk: ${err.message}`);
      }
    })().finally(() => { openingRef.current = null; });
    return openingRef.current;
  };

  const retryPrint = async () => {
    setError('');
    changeState('printing');
    try {
      const target = await findDymoPrinter();
      printerRef.current = target;
      setDymo(target);
      const record = await base44.entities.GiftShopDeskSession.get(sessionRef.current.id);
      await handlerRef.current?.(record, true);
    } catch (err) {
      changeState('error');
      setError(`Could not send the waiting name tags: ${err.message}`);
    }
  };

  return { session, dymo, arrival, printState, error, setError, openDesk, retryPrint, handlePrinterReady };
}