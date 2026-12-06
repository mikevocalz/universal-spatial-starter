import { useSyncExternalStore } from 'react';

function subscribe(notify: () => void) {
  window.addEventListener('popstate', notify);
  return () => window.removeEventListener('popstate', notify);
}
function readFinish() {
  const params = new URLSearchParams(window.location.search);
  return params.get('variant') ?? params.get('material') ?? undefined;
}
const serverFinish = () => undefined;

/** Static product pages hydrate before reading a shareable finish from the URL. */
export function useRouteFinish(requested?: string) {
  const fromUrl = useSyncExternalStore(subscribe, readFinish, serverFinish);
  return requested ?? fromUrl;
}
