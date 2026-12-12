// Report only what the browser actually confirms. A network error alone cannot
// distinguish a stopped service from TLS, a certificate this browser has not been
// shown, or a device-access decision.
// Chrome and Edge (143+) gate every request to software on this computer behind a
// per-site permission ("Apps on this device"). It is granted separately for each
// site the printer desk is opened on, so the preview and candora360.ca each ask once.
const LOOPBACK_FEATURES = ['private-network-access-loopback', 'loopback-network', 'local-network-access'];
const PERMISSION_NAMES = ['loopback-network', 'local-network-access', 'private-network-access-loopback'];

function isFramed() {
  try { return window.self !== window.top; } catch { return true; }
}

function policyBlocks() {
  const policy = document.permissionsPolicy || document.featurePolicy;
  if (!policy?.features) return false;
  let supported = [];
  try { supported = policy.features() || []; } catch { return false; }
  return LOOPBACK_FEATURES.some(name => {
    if (!supported.includes(name)) return false;
    try { return !policy.allowsFeature(name); } catch { return false; }
  });
}

export default async function dymoBrowserAccess() {
  if (policyBlocks()) {
    return isFramed()
      ? 'Printing cannot run inside another page. Chrome and Edge only let a page reach apps on this computer when the page is not embedded — open the printer desk in its own tab with the button below, then connect there.'
      : 'Chrome or Edge is not letting this page reach apps on this computer. Open the icon beside the address bar → Site settings → Apps on this device → Allow, then reload this page.';
  }
  if (!navigator.permissions?.query) return '';
  for (const name of PERMISSION_NAMES) {
    let state = '';
    try {
      ({ state } = await navigator.permissions.query({ name }));
    } catch {
      continue; // Unsupported permission names throw; try the next name.
    }
    if (state === 'denied') {
      return 'Chrome or Edge has denied this site access to apps on this computer. Open the icon beside the address bar → Site settings → Apps on this device → Allow, then reload this page.';
    }
    if (state === 'prompt') {
      return isFramed()
        ? 'Chrome and Edge ask for access to apps on this computer in the site’s own tab, never inside another page. Open the printer desk in its own tab with the button below, then click Connect printer there.'
        : 'Chrome or Edge has not been asked yet whether this site may reach apps on this computer. Click Connect printer and choose Allow in the browser’s prompt — it only has to be done once on this computer.';
    }
    return '';
  }
  return '';
}