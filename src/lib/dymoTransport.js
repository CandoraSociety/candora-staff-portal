// All printer requests stay on this computer. Explicitly declare loopback so
// Chrome/Edge apply the device permission, including on the published domain.
const PRINT_PATH = '/DYMO/DLS/Printing';

export default async function callService(base, path, init = {}, timeout = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${base}${PRINT_PATH}${path}`, {
      ...init,
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      targetAddressSpace: 'loopback',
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
  }
}