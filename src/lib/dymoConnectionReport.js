import { base44 } from '@/api/base44Client';
import { getDymoPermissionState } from '@/lib/dymoBrowserAccess';

let active = null;

export function noteDymoStep(stage, result, detail = '') {
  if (!active || active.steps.length >= 100) return;
  active.steps.push({ stage, result, detail: String(detail).slice(0, 600), elapsed_ms: Date.now() - active.started });
}

export function startDymoReport() {
  const report = { started: Date.now(), started_at: new Date().toISOString(),
    site_origin: window.location.origin, browser: navigator.userAgent.slice(0, 300),
    embedded: window.self !== window.top, steps: [] };
  active = report;
  // This does not delay the first device request or use up the button click.
  getDymoPermissionState().then(state => {
    if (active === report) noteDymoStep('browser-permission', state || 'not-exposed');
  });
}

export async function saveDymoReport(outcome, error = '') {
  const report = active;
  active = null;
  if (!report) return null;
  const { started, ...data } = report;
  // No family data, label artwork, desk tokens or full page addresses are saved.
  return base44.entities.DymoConnectionReport.create({ ...data, outcome,
    error: String(error).slice(0, 1200), elapsed_ms: Date.now() - started });
}