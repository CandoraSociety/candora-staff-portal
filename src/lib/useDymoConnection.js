import { useCallback, useEffect, useRef, useState } from 'react';
import { connectDymoPrinter } from '@/lib/dymoService';

export default function useDymoConnection(onReady) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const returning = useRef(false);
  const mounted = useRef(true);
  const ready = useRef(onReady);
  ready.current = onReady;
  const connect = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    setError('');
    try {
      const target = await connectDymoPrinter();
      if (mounted.current && target) ready.current?.(target);
    } catch (failure) {
      if (mounted.current) setError(`The connection check failed: ${failure.message}`);
    } finally {
      busy.current = false;
      if (mounted.current) setChecking(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    const resume = () => {
      if (document.hidden || !returning.current) return;
      returning.current = false;
      connect();
    };
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      mounted.current = false;
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [connect]);
  return { checking, error, connect, watchForReturn: () => { returning.current = true; } };
}