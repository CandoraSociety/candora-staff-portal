export const clean = (v: any, max = 2000) => String(v ?? '').trim().slice(0, max);
export const validId = (v: any) => typeof v === 'string' && /^[a-zA-Z0-9_-]{6,80}$/.test(v.trim());
export const pageItems = (res: any) => Array.isArray(res) ? res : (res?.items || []);

export function chunkArray(items: any[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

export function orgTodayString(d = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch (_e) {
    return d.toISOString().slice(0, 10);
  }
}