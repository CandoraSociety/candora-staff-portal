import { clearDymoWebService, connectDymoWebService, getSavedDymoService } from '@/lib/dymoWebService';
import { noteDymoStep } from '@/lib/dymoConnectionReport';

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
  noteDymoStep('connection-library', 'loading');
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
      if (sdk?.init) { noteDymoStep('connection-library', 'loaded', sdk.VERSION || 'version not provided'); resolve(sdk); }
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
  return !!getSavedDymoService();
}

export function invalidateDymoFramework() {
  ready = null;
  clearDymoWebService();
}

export function initializeDymoFramework(interactive = false) {
  if (initializing) return initializing;
  if (ready) return Promise.resolve(ready);
  const service = connectDymoWebService(interactive);
  const request = Promise.all([service, loadDymoFramework()]).then(([endpoint, sdk]) => {
    noteDymoStep('library-initialization', 'starting', `${endpoint.protocol}//${endpoint.host}:${endpoint.port}`);
    // The SDK defaults to HTTPS even when discovery found an HTTP service.
    // Enumeration AND every PrintLabel must use the verified protocol/host/port.
    window.WS_PROTOCOL = `${endpoint.protocol}//`;
    window.setCachedService(endpoint.port, endpoint.host);
    window._createFramework?.resetFramework?.();
    window.WS_COMMAND_TIMEOUT = 30000;
    const originalCheck = sdk.checkEnvironment;
    const environment = { isBrowserSupported: true, isFrameworkInstalled: true,
      isWebServicePresent: true, errorDetails: '' };
    sdk.checkEnvironment = callback => {
      callback?.(environment);
      return environment;
    };
    try {
      // init creates the vendor's normal DlsWebService implementation, so
      // enumeration and printing still use its supported commands and parser.
      sdk.init();
      noteDymoStep('library-initialization', 'completed');
      ready = sdk;
      return sdk;
    } finally {
      sdk.checkEnvironment = originalCheck;
    }
  }).finally(() => { if (initializing === request) initializing = null; });
  initializing = request;
  return request;
}