// DYMO's web service chooses the first available port from 41951–41960.
// Remember the working address for this browser session, but rediscover it if
// Connect restarts on a different port. Never retry a submitted print job.
const PRINT_PATH = '/DYMO/DLS/Printing';
const ports = Array.from({ length: 10 }, (_, index) => 41951 + index);
// Current DYMO Connect uses the IPv4 loopback host; localhost is legacy.
const bases = ['127.0.0.1', 'localhost'].flatMap(host => ports.map(port => `https://${host}:${port}`));
let workingBase = null;
let discovery = null;
let currentTarget = null;
const printerListeners = new Set();

export const getDymoPrinterTarget = () => currentTarget;
export const subscribeDymoPrinter = (listener) => {
  printerListeners.add(listener);
  return () => printerListeners.delete(listener);
};

// A negative discovery result must not erase a connection another print
// surface has just established. A real print failure is reported separately.
export function rememberDymoPrinter(target) {
  if (!target?.base || !target?.printer) return;
  workingBase = target.base;
  if (currentTarget?.base === target.base && currentTarget?.printer === target.printer) return;
  currentTarget = target;
  printerListeners.forEach(listener => listener());
}

export async function callService(base, path, init = {}, timeout = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${base}${PRINT_PATH}${path}`, {
      ...init, cache: 'no-store', signal: controller.signal,
    });
    const answer = await response.text();
    if (!response.ok) {
      const detail = new DOMParser().parseFromString(answer, 'text/html').body.textContent
        ?.replace(/\s+/g, ' ').trim().slice(0, 500);
      throw new Error(`DYMO service answered ${response.status}${detail ? `: ${detail}` : ''}`);
    }
    // DYMO Connect returns JSON-encoded strings, including the printer XML.
    // Decode exactly as DYMO's framework does before parsing XML or results.
    // Older Label Software versions return unwrapped XML instead.
    try { return JSON.parse(answer); } catch { return answer; }
  } finally {
    clearTimeout(timer);
  }
}

async function probe(base) {
  try {
    // Restore the original discovery allowance; waking a USB printer can take
    // longer than the shortened 2.5-second check even when printing works.
    const xml = await callService(base, '/GetPrinters', {}, 8000);
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror') || !doc.getElementsByTagName('Printers').length) {
      return { target: null, answered: false };
    }
    const printers = Array.from(doc.getElementsByTagName('LabelWriterPrinter'))
      .map(printer => ({
        name: printer.getElementsByTagName('Name')[0]?.textContent?.trim(),
        connected: printer.getElementsByTagName('IsConnected')[0]?.textContent?.trim().toLowerCase() === 'true',
      }))
      .filter(printer => printer.name);
    // Prefer connected devices, but preserve the original ability to submit
    // to a listed driver. IsConnected alone is not a PrintLabel result.
    const selected = printers.find(printer => printer.connected && /550/i.test(printer.name))
      || printers.find(printer => printer.connected)
      || printers.find(printer => /550/i.test(printer.name)) || printers[0];
    return {
      target: selected ? { base, printer: selected.name } : null,
      answered: true,
      base,
    };
  } catch {
    return { target: null, answered: false };
  }
}

async function discover() {
  // Only trust addresses this page has actually reached. A DYMO page opened
  // in another origin cannot populate this site's localStorage.
  const preferred = workingBase || bases[0];
  const first = await probe(preferred);
  if (first.target) return first;
  const others = await Promise.all(bases.filter(base => base !== preferred).map(probe));
  const secure = [first, ...others];
  const found = secure.find(result => result.target);
  if (found) return found;
  // Older DYMO installations expose only HTTP on the same documented ports.
  const legacy = await Promise.all(['127.0.0.1', 'localhost'].flatMap(host => ports.map(port => probe(`http://${host}:${port}`))));
  return legacy.find(result => result.target)
    || [...secure, ...legacy].find(result => result.answered)
    || { target: null, answered: false };
}

async function probeService() {
  if (!discovery) {
    discovery = discover().then(result => {
      if (result.target) rememberDymoPrinter(result.target);
      return result;
    }).finally(() => { discovery = null; });
  }
  return discovery;
}

export async function findDymoPrinter() {
  const result = await probeService();
  return result.target || currentTarget;
}

export async function dymoServiceStatus() {
  const { target, answered } = await probeService();
  return target ? 'ok' : answered ? 'no-printers' : 'unreachable';
}

// The desk must say what to fix. "Cannot reach DYMO" hides two very different
// causes: the service is off, or this browser is not allowed to talk to it.
export async function dymoBlockedReason() {
  const { target, answered } = await probeService();
  if (target) return `DYMO lists ${target.printer} now — try printing again.`;
  if (answered) {
    return 'DYMO Connect answered, but its printer list contains no LabelWriter. Check the printer list in DYMO Connect, then click “Connect printer” here.';
  }
  return 'This page could not confirm its connection to DYMO Connect. That does not mean the printer itself is disconnected. Click “Connect printer” to check again; if browser access is blocked, use the permission steps below.';
}