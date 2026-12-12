import dymoDeadline from '@/lib/dymoDeadline';

// Official DYMO Connect SDK, pinned to the vendor's published revision.
// Loading the SDK does not start discovery or ask for device permission.
const SDK_URL = 'https://cdn.jsdelivr.net/gh/dymosoftware/dymo-connect-framework@4d3220a1a7287317cc77bb67a30b8367bd3ee516/dymo.connect.framework.js';
let loading = null;
let initializing = null;
let ready = null;

export function loadDymoFramework() {
  if (window.dymo?.label?.framework?.init && window.dymo.label.framework.getPrintersAsync) {
    return Promise.resolve(window.dymo.label.framework);
  }
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    const timer = setTimeout(() => {
      script.onload = script.onerror = null;
      script.remove(); loading = null;
      reject(new Error('The DYMO connection library took too long to load. Press Connect printer to retry.'));
    }, 15000);
    script.onload = () => {
      clearTimeout(timer);
      const sdk = window.dymo?.label?.framework;
      if (sdk?.init) resolve(sdk);
      else { script.remove(); loading = null; reject(new Error('The printer connection library did not load correctly. Press Connect printer again.')); }
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.remove(); loading = null;
      reject(new Error('The printer connection library could not be loaded. Press Connect printer again.'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function hasSavedDymoService() {
  return !!localStorage.getItem('ServicePort') && !!localStorage.getItem('ServiceHost');
}

export function invalidateDymoFramework() {
  ready = null;
}

export function initializeDymoFramework(interactive = false) {
  if (initializing) return initializing;
  if (ready) return Promise.resolve(ready);
  const request = loadDymoFramework().then(async sdk => {
    window._createFramework?.resetFramework?.();
    // The SDK checks the cached address, then two hostnames in sequence.
    // Thirty seconds per stage made one click wait as long as 90 seconds.
    // Permission changes are resumed by the connection control instead.
    window.WS_CHECK_TIMEOUT = interactive ? 6000 : 1500;
    window.WS_COMMAND_TIMEOUT = 30000;
    const result = await dymoDeadline(
      new Promise(resolve => sdk.init(resolve)),
      interactive ? 22000 : 7000,
      'DYMO did not finish connecting. No labels were sent; Connect printer can try again.',
    );
    if (!result?.isWebServicePresent) {
      throw new Error(result?.errorDetails || 'The page could not complete the DYMO Connect handshake. No labels were sent.');
    }
    ready = sdk;
    return sdk;
  }).finally(() => { if (initializing === request) initializing = null; });
  initializing = request;
  return request;
}