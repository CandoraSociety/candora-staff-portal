import { useSyncExternalStore } from 'react';
import { getDymoConnectionError, subscribeDymoConnection } from '@/lib/dymoService';

export default function GiftShopPrinterConnectionError() {
  const error = useSyncExternalStore(subscribeDymoConnection, getDymoConnectionError, () => '');
  if (!error) return null;
  return (
    <div role="alert" className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
      <p className="font-semibold text-destructive">Connection check result</p>
      <p className="break-words leading-relaxed">{error}</p>
    </div>
  );
}