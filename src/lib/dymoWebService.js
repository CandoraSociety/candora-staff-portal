import { noteDymoStep } from '@/lib/dymoConnectionReport';

// DYMO's documented HTTPS service range. Only a real StatusConnected response
// authorizes the SDK; a desktop driver or saved printer name is not proof.
const HOSTS = ['localhost', '127.0.0.1'];
const PORTS = Array.from({ length: 10 }, (_, index) => 41951 + index);
let confirmed = null;
let pending = null;
let pendingInteractive = false;

export function getSavedDymoService() {
  const host = localStorage.getItem('ServiceHost');
  const port = Number(localStorage.getItem('ServicePort'));
  return HOSTS.includes(host) && PORTS.includes(port) ? { host, port } : null;
}

export function clearDymoWebService() { confirmed = null; }

async function checkStatus(endpoint, signal) {
  const base = `https://${endpoint.host}:${endpoint.port}`;
  noteDymoStep('local-service', 'requesting', base);
  try {
    const response = await fetch(`${base}/DYMO/DLS/Printing/StatusConnected`, {
      mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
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
  const endpoints = HOSTS.flatMap(host => PORTS.map(port => ({ host, port })));
  if (saved) endpoints.unshift(saved);
  const controller = new AbortController();
  // Native requests begin immediately, in the click handler, BEFORE loading
  // scripts or awaiting another check. The browser can finish its permission
  // prompt without the legacy SDK cancelling it after a few seconds.
  const timer = setTimeout(() => controller.abort(), interactive ? 90000 : 6000);
  const request = Promise.any(endpoints.map(endpoint => checkStatus(endpoint, controller.signal)))
    .then(endpoint => { confirmed = endpoint; return endpoint; })
    .catch(failure => {
      const detail = failure.errors?.find(error => error.answered);
      if (detail) throw detail;
      const causes = [...new Set((failure.errors || [failure])
        .filter(error => error.name !== 'AbortError')
        .map(error => `${error.name}: ${error.message}`))].slice(0, 2).join('; ');
      throw new Error(`The browser could not complete the connection to DYMO on this computer. ${causes || 'The local-service requests timed out.'} This does not prove DYMO is missing or installed incorrectly. No labels were sent.`);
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