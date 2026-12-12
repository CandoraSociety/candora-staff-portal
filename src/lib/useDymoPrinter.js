import { useSyncExternalStore } from 'react';
import { getDymoPrinterTarget, rememberDymoPrinter, subscribeDymoPrinter } from '@/lib/dymoService';

// Manual labels and the QR desk use the same confirmed, in-page connection.
// Never restore a database printer name as proof of local printer access.
export default function useDymoPrinter() {
  const target = useSyncExternalStore(subscribeDymoPrinter, getDymoPrinterTarget, () => null);
  return [target, rememberDymoPrinter];
}