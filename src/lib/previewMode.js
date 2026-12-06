// True while the app is being looked at inside the builder preview, and false
// on the published site. Staff-only test helpers use it so they never appear
// to the public.
export const isPreviewMode = () => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch (error) {
    return false;
  }
};