import { useCallback, useRef, useState } from 'react';
import { connectDymoPrinter } from '@/lib/dymoService';

// One button, one check: ask DYMO on this computer for its printer list.
export default function useDymoConnection(onReady) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const connect = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    setError('');
    try {
      const target = await connectDymoPrinter();
      if (target) onReady?.(target);
    } catch (failure) {
      setError(`The connection check failed: ${failure.message}`);
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, [onReady]);
  return { checking, error, connect };
}