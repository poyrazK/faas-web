import { useSyncExternalStore } from 'react';

const REDUCE = '(prefers-reduced-motion: reduce)';

function subscribe(notify: () => void) {
  const query = window.matchMedia(REDUCE);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

// Hydration must start with the same markup as the build, even if the
// visitor prefers the static version. React reads the live preference next.
export function useReducedMotion(prerendered = false) {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCE).matches,
    () => prerendered
  );
}
