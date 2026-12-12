import dymoBrowserAccess, { getDymoPermissionState } from '@/lib/dymoBrowserAccess';
import discoverDymoPrinter from '@/lib/dymoDiscovery';
export { default as callService } from '@/lib/dymoTransport';
let workingBase = null;
let discovery = null;
let attemptVersion = 0;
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

async function passiveDiscovery() {
  // Do not consume a first-time permission prompt from a timer or page load.
  // Previously those probes were aborted after eight seconds and the Connect
  // button joined the same request instead of making a fresh one.
  const permission = await getDymoPermissionState();
  if (permission === 'prompt' || permission === 'denied') {
    return { target: null, answered: false, skipped: true };
  }
  return discoverDymoPrinter(workingBase);
}

function probeService(interactive = false) {
  if (discovery && !interactive) return discovery;
  const version = ++attemptVersion;
  if (interactive) {
    connectionError = '';
    connectionListeners.forEach(listener => listener());
  }
  const request = (interactive ? discoverDymoPrinter(workingBase, true) : passiveDiscovery()).then(async result => {
    // A timer that did not make a request must not invent a connection failure.
    if (result.skipped) return result;
    result.reason = result.target ? '' : (!result.answered && await dymoBrowserAccess())
      || result.error || 'DYMO answered, but did not list a LabelWriter printer.';
    // A slower background failure must not overwrite a newer explicit attempt.
    if (version === attemptVersion) {
      if (result.target) rememberDymoPrinter(result.target);
      lastResult = result;
      connectionError = result.reason;
      connectionListeners.forEach(listener => listener());
    }
    return result;
  }).finally(() => { if (discovery === request) discovery = null; });
  discovery = request;
  return request;
}

export async function findDymoPrinter() {
  const result = await probeService();
  return result.target || currentTarget;
}

export async function connectDymoPrinter() {
  const result = await probeService(true);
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
  return result.target ? `DYMO lists ${result.target.printer} now — try printing again.`
    : result.reason || await dymoBrowserAccess() || 'The browser connection has not been confirmed. Press Connect printer to check it.';
}