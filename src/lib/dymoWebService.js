import { noteDymoStep } from '@/lib/dymoConnectionReport';

// Preserve the local HTTP compatibility of the original working printer path.
// Only a real StatusConnected response authorizes either protocol; browser
// permission, CORS and certificate checks remain enforced.
const HOSTS = ['localhost', '127.0.0.1'];
const PORTS = Array.from({ length: 10 }, (_, index) => 41951 + index);
let confirmed = null;
let pending = null;
let pendingInteractive = false;

export function getSavedDymoService() {
  const host = localStorage.getItem('ServiceHost');
  const port = Number(localStorage.getItem('ServicePort'));
  const protocol = localStorage.getItem('candora-dymo-protocol') === 'http:' ? 'http:' : 'https:';
  return HOSTS.includes(host) && PORTS.includes(port) ? { host, port, protocol } : null;
}

export function clearDymoWebService() { confirmed = null; }

async function checkStatus(endpoint, signal) {
  const base = `${endpoint.protocol}//${endpoint.host}:${endpoint.port}`;
  noteDymoStep('local-service', 'requesting', base);
  try {
    const response = await fetch(`${base}/DYMO/DLS/Printing/StatusConnected`, {
      mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
      targetAddressSpace: 'loopback',
    });
    const text = (await response.text()).trim();
    if (!response.ok || !/^(true|"true")$/i.test(text)) {
      const error = new Error(response.ok
        ? `DYMO at ${base} returned an unexpected status: ${text.slice(0, 160) || '(empty response)'}.`
        : `DYMO's browser service at ${base} returned HTTP ${response.status}.`);
      error.answered = true;
      throw error;
    }
    noteDymoStep('local-service', 'confirmed', base);
    return endpoint;
  } catch (error) {
    noteDymoStep('local-service', error.name === 'AbortError' ? 'cancelled-or-timed-out' : 'failed',
      `${base}: ${error.name}: ${error.message}`);
    throw error;
  }
}

export function connectDymoWebService(interactive = false) {
  if (confirmed) return Promise.resolve(confirmed);
  if (pending && (!interactive || pendingInteractive)) return pending;
  const saved = getSavedDymoService();
  // These exact loopback hosts/ports were supported before the SDK migration.
  // Try both protocols in the user's click: a failed TLS handshake must not
  // veto an HTTP-only installation, or consume the whole permission timeout.
  const endpoints = ['https:', 'http:'].flatMap(protocol =>
    HOSTS.flatMap(host => PORTS.map(port => ({ host, port, protocol }))));
  if (saved) endpoints.unshift(saved);
  const controller = new AbortController();
  // Native requests begin immediately, in the click handler, BEFORE loading
  // scripts or awaiting another check. The browser can finish its permission
  // prompt without the legacy SDK cancelling it after a few seconds.
  const timer = setTimeout(() => controller.abort(), interactive ? 90000 : 6000);
  const request = Promise.any(endpoints.map(endpoint => checkStatus(endpoint, controller.signal)))
    .then(endpoint => {
      confirmed = endpoint;
      localStorage.setItem('candora-dymo-protocol', endpoint.protocol);
      return endpoint;
    })
    .catch(failure => {
      const detail = failure.errors?.find(error => error.answered);
      if (detail) throw detail;
      const causes = [...new Set((failure.errors || [failure])
        .filter(error => error.name !== 'AbortError')
        .map(error => `${error.name}: ${error.message}`))].slice(0, 2).join('; ');
      throw new Error(`Neither the HTTPS nor HTTP connection to DYMO on this computer answered. ${causes || 'The local-service requests timed out.'} The browser has not exposed whether the cause is the local service, its certificate, or a security restriction. No labels were sent.`);
    })
    .finally(() => {
      clearTimeout(timer);
      controller.abort();
      if (pending === request) { pending = null; pendingInteractive = false; }
    });
  pending = request;
  pendingInteractive = interactive;
  return request;
}