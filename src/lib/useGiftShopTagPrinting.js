import { useEffect, useMemo, useRef, useState } from 'react';
import printDymoTags, { findDymoPrinter } from '@/lib/dymoPrint';
import { connectDymoPrinter } from '@/lib/dymoService';
import prepareGiftShopTags from '@/lib/prepareGiftShopTags';
import useDymoPrinter from '@/lib/useDymoPrinter';
import { giftShopGuardianName, groupGiftShopFamilies } from '@/lib/giftShopFamilies';

const EMPTY = [];

// Both a new sign-in and an explicit Reprint submit directly, once the saved
// QR codes and local printer are ready. A missing connection never opens Print.
export default function useGiftShopTagPrinting(tags = EMPTY, family) {
  const key = tags.map(tag => `${tag.id}:${tag.checked_in_at || ''}:${tag.check_in_sequence || ''}`).join('|');
  const [prepared, setPrepared] = useState({ key: '', tags: EMPTY });
  const [dymo, setDymo] = useDymoPrinter();
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState('');
  const [sentKey, setSentKey] = useState('');
  const autoKey = useRef('');
  const busy = useRef(false);
  const ready = prepared.key === key ? prepared.tags : EMPTY;
  const families = useMemo(() => {
    if (!ready.length) return EMPTY;
    if (!family) return groupGiftShopFamilies(ready);
    const latest = new Map(ready.map(tag => [tag.id, tag]));
    return [{ ...family, guardian_name: giftShopGuardianName(ready[0]) || family.guardian_name,
      children: (family.children || ready).map(child => latest.get(child.id) || child) }];
  }, [ready, family]);

  useEffect(() => {
    if (!tags.length) {
      autoKey.current = '';
      setSentKey('');
      setPrepared({ key: '', tags: EMPTY });
      return undefined;
    }
    let alive = true;
    setPrintError('');
    Promise.all([prepareGiftShopTags(tags), findDymoPrinter()]).then(([rows, target]) => {
      if (!alive) return;
      setPrepared({ key, tags: rows });
      setDymo(target);
    }).catch(error => { if (alive) setPrintError(`Could not prepare the name tags: ${error.message}`); });
    return () => { alive = false; };
  }, [tags, key]);

  const print = async () => {
    if (busy.current || !ready.length) return;
    busy.current = true;
    autoKey.current = key;
    setPrinting(true);
    setPrintError('');
    try {
      const target = dymo || await connectDymoPrinter();
      if (!target) throw new Error('Automatic printing could not connect to DYMO. Use Print with system dialog to choose the installed printer instead; the sign-in remains saved.');
      setDymo(target);
      await printDymoTags(ready, target, families);
      setSentKey(key);
    } catch (error) {
      setPrintError(`Name tags were not confirmed by the printer: ${error.message}`);
    } finally {
      busy.current = false;
      setPrinting(false);
    }
  };

  useEffect(() => {
    if (key && ready.length && dymo && !printing && !busy.current && autoKey.current !== key) print();
  }, [key, ready, dymo, printing]);

  return { ready, families, dymo, setDymo, printing, printError, print,
    preparing: !!key && prepared.key !== key, printed: !!key && sentKey === key };
}