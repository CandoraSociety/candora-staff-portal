import { useCallback, useEffect, useRef, useState } from 'react';
import { connectDymoPrinter, getDymoConnectionError, getDymoPrinterTarget } from '@/lib/dymoService';
import { startDymoReport, saveDymoReport } from '@/lib/dymoConnectionReport';
import watchDymoPermission from '@/lib/watchDymoPermission';
import { loadDymoFramework } from '@/lib/dymoFramework';

// The local service page handles certificate trust; Connect separately verifies
// that this app can reach DYMO and read its actual printer list.
export default function useDymoConnection(onReady) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [reportNote, setReportNote] = useState('');
  const busy = useRef(false);
  const retryAfterPermission = useRef(false);
  const returningFromService = useRef(false);
  const readyCallback = useRef(onReady);
  readyCallback.current = onReady;
  const connect = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    setError('');
    setReportNote('');
    startDymoReport();
    let target = null;
    let failureMessage = '';
    try {
      do {
        retryAfterPermission.current = false;
        target = await connectDymoPrinter();
      } while (!target && retryAfterPermission.current);
      if (target) readyCallback.current?.(target);
    } catch (failure) {
      failureMessage = failure.message;
      setError(`The connection check failed: ${failure.message}`);
    } finally {
      busy.current = false;
      setChecking(false);
      saveDymoReport(target ? 'connected' : 'failed', failureMessage || getDymoConnectionError())
        .then(report => { if (!target && report) setReportNote('Connection details saved privately for troubleshooting.'); })
        .catch(() => { if (!target) setReportNote('Connection details could not be saved; the error above is still available.'); });
    }
  }, []);
  useEffect(() => {
    let alive = true;
    loadDymoFramework().catch(failure => { if (alive) setError(failure.message); });
    const stop = watchDymoPermission(() => {
      if (getDymoPrinterTarget()) return;
      if (busy.current) retryAfterPermission.current = true;
      else connect();
    });
    return () => { alive = false; stop(); };
  }, [connect]);
  useEffect(() => {
    const resume = () => {
      if (document.hidden || !returningFromService.current) return;
      returningFromService.current = false;
      // Do not mark the printer ready just because a tab was opened. Re-run
      // discovery, and only its verified target can wake the automatic queue.
      if (busy.current) retryAfterPermission.current = true;
      else connect();
    };
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [connect]);
  return { checking, error, reportNote, connect,
    watchForReturn: () => { returningFromService.current = true; } };
}