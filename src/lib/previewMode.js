// True while the app is being looked at in the builder preview, and false on
// the published site. Staff-only test helpers use it so they never appear to
// the public.
const PRODUCTION_HOSTS = ['candora360.ca', 'www.candora360.ca', 'candora-360.base44.app'];

export const isPreviewMode = () => {
  if (typeof window === 'undefined') return false;
  if (!PRODUCTION_HOSTS.includes(window.location.hostname)) return true;
  try {
    return window.self !== window.top;
  } catch (error) {
    // A framed window whose parent is another origin cannot be read, which
    // only ever happens in the preview.
    return true;
  }
};