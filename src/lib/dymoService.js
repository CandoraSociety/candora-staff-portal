// DYMO's web service chooses the first available port from 41951–41960.
// Remember the working address for this browser session, but rediscover it if
// Connect restarts on a different port. Never retry a submitted print job.
const PRINT_PATH = '/DYMO/DLS/Printing';
const ports = Array.from({ length: 10 }, (_, index) => 41951 + index);
// Current DYMO Connect uses the IPv4 loopback host; localhost is legacy.
const bases = ['127.0.0.1', 'localhost'].flatMap(host => ports.map(port => `https://${host}:${port}`));
let workingBase = null;
let discovery = null;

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
    const xml = await callService(base, '/GetPrinters', {}, 2500);
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror') || !doc.getElementsByTagName('Printers').length) {
      return { target: null, answered: false };
    }
    const names = Array.from(doc.getElementsByTagName('LabelWriterPrinter'))
      .filter(printer => printer.getElementsByTagName('IsConnected')[0]?.textContent?.trim().toLowerCase() !== 'false')
      .map(printer => printer.getElementsByTagName('Name')[0]?.textContent?.trim())
      .filter(Boolean);
    return {
      target: names.length ? { base, printer: names.find(name => /550/i.test(name)) || names[0] } : null,
      answered: true,
      base,
    };
  } catch {
    return { target: null, answered: false };
  }
}

// The DYMO trust page records the port its service actually uses, so read that
// first instead of guessing — the service moves ports when it restarts.
function storedBase() {
  try {
    const port = localStorage.getItem('ServicePort');
    if (!port) return null;
    return `https://${localStorage.getItem('ServiceHost') || '127.0.0.1'}:${port}`;
  } catch {
    return null;
  }
}

async function discover() {
  const preferred = workingBase || storedBase() || bases[0];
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
      workingBase = result.target?.base || result.base || null;
      return result;
    }).finally(() => { discovery = null; });
  }
  return discovery;
}

export async function findDymoPrinter() {
  return (await probeService()).target;
}

export async function dymoServiceStatus() {
  const { target, answered } = await probeService();
  return target ? 'ok' : answered ? 'no-printers' : 'unreachable';
}

// The desk must say what to fix. "Cannot reach DYMO" hides two very different
// causes: the service is off, or this browser is not allowed to talk to it.
export async function dymoBlockedReason() {
  const { target, answered } = await probeService();
  if (target) return `${target.printer} is answering now — try printing again.`;
  if (answered) {
    return 'DYMO Connect is running, but no LabelWriter is switched on. Turn the printer on, check its USB cable, then try again.';
  }
  return 'This browser is not allowed to reach DYMO Connect on this computer. Click “Allow printing on this computer”, choose Advanced → Proceed on the warning page, then allow Local network access for this site in the address bar.';
}