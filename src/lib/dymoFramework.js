// Official DYMO Connect SDK, pinned to the vendor's published revision.
// Loading the SDK does not start discovery or ask for device permission.
const SDK_URL = 'https://cdn.jsdelivr.net/gh/dymosoftware/dymo-connect-framework@4d3220a1a7287317cc77bb67a30b8367bd3ee516/dymo.connect.framework.js';
let loading = null;
let initializing = null;
let ready = null;

export function loadDymoFramework() {
  if (window.dymo?.label?.framework) return Promise.resolve(window.dymo.label.framework);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => {
      const sdk = window.dymo?.label?.framework;
      if (sdk?.init) resolve(sdk);
      else { script.remove(); loading = null; reject(new Error('The printer connection library did not load correctly. Press Connect printer again.')); }
    };
    script.onerror = () => {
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

export function initializeDymoFramework(interactive = false) {
  if (initializing) return initializing;
  if (ready && !interactive) return Promise.resolve(ready);
  ready = null;
  initializing = loadDymoFramework().then(sdk => new Promise((resolve, reject) => {
    // A failed SDK init caches a faulty instance. Reset that instance before a
    // deliberate retry, never while another discovery or print is running.
    window._createFramework?.resetFramework?.();
    // The vendor default is three seconds, shorter than a first permission
    // decision. Only a user-initiated connection gets the longer handshake.
    window.WS_CHECK_TIMEOUT = interactive ? 30000 : 3000;
    window.WS_COMMAND_TIMEOUT = 30000;
    sdk.init(result => {
      if (!result?.isWebServicePresent) {
        reject(new Error('The page could not complete the DYMO Connect handshake. No labels were sent.'));
        return;
      }
      ready = sdk;
      resolve(sdk);
    });
  })).finally(() => { initializing = null; });
  return initializing;
}