// Use the standard request used by the original working connection. These
// localhost/127.0.0.1 URLs already identify this computer; an experimental
// targetAddressSpace hint is unnecessary and is rejected by some browsers.
const PRINT_PATH = '/DYMO/DLS/Printing';

export default async function callService(base, path, init = {}, timeout = 5000) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) abort();
  else init.signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, timeout);
  try {
    const response = await fetch(`${base}${PRINT_PATH}${path}`, {
      ...init,
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    });
    const answer = await response.text();
    if (!response.ok) {
      const detail = new DOMParser().parseFromString(answer, 'text/html').body.textContent
        ?.replace(/\s+/g, ' ').trim().slice(0, 500);
      const error = new Error(`DYMO at ${base} answered ${response.status}${detail ? `: ${detail}` : ''}`);
      error.status = response.status;
      throw error;
    }
    // DYMO Connect wraps its XML in a JSON string; older services return XML.
    try { return JSON.parse(answer); } catch { return answer; }
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', abort);
  }
}