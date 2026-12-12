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

export async function getDymoPermissionState() {
  if (!navigator.permissions?.query) return '';
  for (const name of PERMISSION_NAMES) {
    try {
      return (await navigator.permissions.query({ name })).state;
    } catch {
      // Older browsers do not recognize every permission name.
    }
  }
  return '';
}

export default async function dymoBrowserAccess() {
  const site = window.location.hostname;
  if (policyBlocks()) {
    return isFramed()
      ? 'This window’s browser policy blocks access to apps on this computer. Open the printer desk in its own tab using the button below, then connect there.'
      : `The browser policy for ${site} blocks access to apps on this computer. A site-permission change alone cannot override a browser policy.`;
  }
  const state = await getDymoPermissionState();
  if (state === 'denied') {
    return `Browser access to apps on this computer is denied for ${site}. Open the controls beside this page’s address → Site settings → Apps on this device (or Local network access) → Allow, then reload. Permission granted to the editor does not grant it to this site.`;
  }
  if (state === 'prompt') {
    return `Click Connect printer to request access for ${site}, then choose Allow in the browser prompt. Permission granted to the editor does not grant it to this site.`;
  }
  return '';
}