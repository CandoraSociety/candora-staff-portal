import dymoBrowserAccess, { getDymoPermissionState } from '@/lib/dymoBrowserAccess';
import discoverDymoPrinter from '@/lib/dymoDiscovery';
import { hasSavedDymoService } from '@/lib/dymoFramework';
import { connectDymoWebService } from '@/lib/dymoWebService';
let discovery = null;
let interactiveDiscovery = false;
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
  if (currentTarget?.base === target.base && currentTarget?.printer === target.printer) return;
  currentTarget = target;
  printerListeners.forEach(listener => listener());
}

async function passiveDiscovery() {
  if (currentTarget) return { target: currentTarget, answered: true };
  // A new computer must be connected by its click handler, not by a queue
  // timer racing that click. Only restore a previously authorized service.
  const permission = await getDymoPermissionState();
  if (permission === 'prompt' || permission === 'denied'
    || (permission !== 'granted' && !hasSavedDymoService())) {
    return { target: null, answered: false, skipped: true };
  }
  return discoverDymoPrinter();
}

function probeService(interactive = false) {
  // A click must not be consumed by a background check with a shorter timeout.
  // Share interactive checks, but retry a failed passive check exactly once.
  if (discovery) {
    if (!interactive || interactiveDiscovery) return discovery;
    const pending = discovery;
    return pending.then(result => result.target ? result : probeService(true));
  }
  interactiveDiscovery = interactive;
  if (interactive) {
    connectionError = '';
    connectionListeners.forEach(listener => listener());
  }
  const request = (interactive ? discoverDymoPrinter(true) : passiveDiscovery()).then(async result => {
    if (result.skipped) return result;
    result.reason = result.target ? '' : (!result.answered && await dymoBrowserAccess())
      || result.error || 'DYMO connected, but did not list a LabelWriter printer.';
    if (result.target) rememberDymoPrinter(result.target);
    else if (interactive && currentTarget) {
      currentTarget = null;
      printerListeners.forEach(listener => listener());
    }
    lastResult = result;
    connectionError = result.reason;
    connectionListeners.forEach(listener => listener());
    return result;
  }).finally(() => {
    if (discovery === request) { discovery = null; interactiveDiscovery = false; }
  });
  discovery = request;
  return request;
}

export async function findDymoPrinter() {
  const result = await probeService();
  return result.target || currentTarget;
}

export async function connectDymoPrinter() {
  // Start the native browser handshake NOW, even if an older background SDK
  // check is still running. Awaiting that check first loses the user's click.
  connectionError = '';
  connectionListeners.forEach(listener => listener());
  try {
    await connectDymoWebService(true);
  } catch (error) {
    const reason = await dymoBrowserAccess() || error.message;
    lastResult = { target: null, answered: !!error.answered, reason };
    connectionError = reason;
    connectionListeners.forEach(listener => listener());
    return null;
  }
  const result = await probeService(true);
  return result.target;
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