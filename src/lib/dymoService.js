import dymoBrowserAccess from '@/lib/dymoBrowserAccess';

const PRINT_PATH = '/DYMO/DLS/Printing';
const ports = Array.from({ length: 10 }, (_, index) => 41951 + index);
// Start with the same localhost URL as the original working print requests
// and the permission link. Alternative addresses are discovery, not proof of access.
const bases = ['https', 'http'].flatMap(protocol =>
  ['localhost', '127.0.0.1'].flatMap(host => ports.map(port => `${protocol}://${host}:${port}`)));
let workingBase = null;
let discovery = null;
let lastResult = null;
let connectionError = '';
const connectionListeners = new Set();
export const getDymoConnectionError = () => connectionError;
export const subscribeDymoConnection = listener => {
  connectionListeners.add(listener);
  return () => connectionListeners.delete(listener);
};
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
      ...init, signal: controller.signal,
    });
    const answer = await response.text();
    if (!response.ok) {
      const detail = new DOMParser().parseFromString(answer, 'text/html').body.textContent
        ?.replace(/\s+/g, ' ').trim().slice(0, 500);
      const error = new Error(`DYMO at ${base} answered ${response.status}${detail ? `: ${detail}` : ''}`);
      error.status = response.status;
      throw error;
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
    const xml = await callService(base, '/GetPrinters', {}, 8000);
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror') || !doc.getElementsByTagName('Printers').length) {
      return { target: null, answered: true, base,
        error: `DYMO at ${base} responded, but did not return a valid printer list.` };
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
  } catch (error) {
    return { target: null, answered: !!error.status, base,
      error: error.name === 'AbortError' ? `DYMO did not respond at ${base} before the connection check timed out.`
        : error.status ? error.message
          : `The browser could not contact DYMO at ${base}. It did not expose whether the cause is the service, its certificate, or browser access restrictions (${error.message}).` };
  }
}

async function discover() {
  const preferred = workingBase || bases[0];
  const first = await probe(preferred);
  if (first.target) return first;
  const attempts = [first];
  // Resolve as soon as a real printer answers. Promise.all previously held a
  // successful connection hostage to every unreachable address timing out.
  return Promise.any(bases.filter(base => base !== preferred).map(async base => {
    const result = await probe(base);
    attempts.push(result);
    if (result.target) return result;
    throw result;
  })).catch(() => attempts.find(result => result.answered) || first);
}

async function probeService() {
  if (!discovery) {
    discovery = discover().then(async result => {
      if (result.target) rememberDymoPrinter(result.target);
      result.reason = result.target ? '' : await dymoBrowserAccess()
        || result.error || 'DYMO answered, but did not list a LabelWriter printer. Check its printer list in DYMO Connect.';
      lastResult = result;
      connectionError = result.reason;
      connectionListeners.forEach(listener => listener());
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
  const result = lastResult || await probeService();
  return result.target ? `DYMO lists ${result.target.printer} now — try printing again.` : result.reason;
}