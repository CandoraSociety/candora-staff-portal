import { useCallback, useEffect, useRef, useState } from 'react';
import { connectDymoPrinter, getDymoPrinterTarget } from '@/lib/dymoService';
import watchDymoPermission from '@/lib/watchDymoPermission';
import { loadDymoFramework } from '@/lib/dymoFramework';

// One button, one check: ask DYMO on this computer for its printer list.
export default function useDymoConnection(onReady) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const retryAfterPermission = useRef(false);
  const readyCallback = useRef(onReady);
  readyCallback.current = onReady;
  const connect = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    setError('');
    try {
      let target;
      do {
        retryAfterPermission.current = false;
        target = await connectDymoPrinter();
      } while (!target && retryAfterPermission.current);
      if (target) readyCallback.current?.(target);
    } catch (failure) {
      setError(`The connection check failed: ${failure.message}`);
    } finally {
      busy.current = false;
      setChecking(false);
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
  return { checking, error, connect };
}