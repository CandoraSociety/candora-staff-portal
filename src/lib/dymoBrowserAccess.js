// Report only restrictions the browser actually confirms. A network error
// alone cannot distinguish a stopped service from TLS, CORS or device access.
export default async function dymoBrowserAccess() {
  const policy = document.permissionsPolicy || document.featurePolicy;
  const supported = policy?.features?.() || [];
  const feature = ['loopback-network', 'local-network-access'].find(name => supported.includes(name));
  if (feature && !policy.allowsFeature(feature)) {
    return window.self !== window.top
      ? 'This embedded window is not permitted to access apps on this computer. Open the printer desk in its own window below, then connect there.'
      : 'The browser’s permissions policy blocks access to apps on this computer. Changing the printer or its cable will not remove this restriction.';
  }
  if (!navigator.permissions?.query) return '';
  for (const name of ['loopback-network', 'local-network-access']) {
    try {
      const permission = await navigator.permissions.query({ name });
      if (permission.state === 'denied') {
        return 'Browser permission to access DYMO on this computer is denied. In the controls beside this page’s address, allow “Apps on this device” (called “Local network access” in older browsers), then reload this page.';
      }
      return '';
    } catch {
      // Unsupported permission names throw; try the older browser name.
    }
  }
  return '';
}