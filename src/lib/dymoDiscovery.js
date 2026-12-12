import callService from '@/lib/dymoTransport';

const hosts = ['localhost', '127.0.0.1'];
const addresses = port => ['https', 'http'].flatMap(protocol => hosts.map(host => `${protocol}://${host}:${port}`));
const common = addresses(41951);
const alternatives = Array.from({ length: 9 }, (_, index) => addresses(41952 + index)).flat();

async function probe(base, timeout, signal) {
  try {
    const xml = await callService(base, '/GetPrinters', { signal }, timeout);
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror') || !doc.getElementsByTagName('Printers').length) {
      return { target: null, answered: true, base,
        error: `DYMO at ${base} replied, but its response was not a valid printer list.` };
    }
    const printers = Array.from(doc.getElementsByTagName('LabelWriterPrinter')).map(printer => ({
      name: printer.getElementsByTagName('Name')[0]?.textContent?.trim(),
      connected: printer.getElementsByTagName('IsConnected')[0]?.textContent?.trim().toLowerCase() === 'true',
    })).filter(printer => printer.name);
    const selected = printers.find(printer => printer.connected && /550/i.test(printer.name))
      || printers.find(printer => printer.connected)
      || printers.find(printer => /550/i.test(printer.name)) || printers[0];
    return { target: selected ? { base, printer: selected.name } : null, answered: true, base,
      error: selected ? '' : `DYMO answered at ${base}, but its printer list contains no LabelWriter.` };
  } catch (error) {
    return { target: null, answered: !!error.status, base,
      error: error.name === 'AbortError'
        ? `The browser's connection check at ${base} timed out.`
        : error.status ? error.message : `The browser could not read DYMO at ${base}: ${error.message}. This does not mean the printer itself is offline.` };
  }
}

// Check both original localhost protocols and the IPv4 address immediately.
// Previously the first HTTPS request could hold every other address for a minute.
// Abort losing requests, and never leave a repeating discovery loop running.
export default async function discoverDymoPrinter(preferred, interactive = false) {
  const controller = new AbortController();
  const attempts = [];
  const first = [...new Set([preferred, ...common].filter(Boolean))];
  const batch = (bases, timeout) => Promise.any(bases.map(async base => {
    const result = await probe(base, timeout, controller.signal);
    attempts.push(result);
    if (result.target) return result;
    throw result;
  })).catch(() => null);
  try {
    const usual = await batch(first, interactive ? 20000 : 3000);
    if (usual) return usual;
    const other = await batch(alternatives.filter(base => !first.includes(base)), 3000);
    return other || attempts.find(result => result.answered) || attempts[0];
  } finally {
    controller.abort();
  }
}