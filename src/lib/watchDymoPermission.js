import { getDymoPermissionStatus } from '@/lib/dymoBrowserAccess';

// A browser permission decision can arrive after DYMO's own request timed out.
// Resume that connection, rather than requiring another Connect click/reload.
export default function watchDymoPermission(onGranted) {
  let alive = true;
  let permission = null;
  const changed = () => {
    if (alive && permission?.state === 'granted') onGranted();
  };
  getDymoPermissionStatus().then(status => {
    if (!alive || !status) return;
    permission = status;
    permission.addEventListener('change', changed);
    changed();
  });
  return () => {
    alive = false;
    permission?.removeEventListener('change', changed);
  };
}