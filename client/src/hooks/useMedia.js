import { useCallback, useSyncExternalStore } from 'react';

// The same conditions as in walk.css. LOW is a phone held sideways, unless it
// is UPRIGHT as well.
export const UPRIGHT = '(max-aspect-ratio: 9/10)';
export const LOW = '(max-height: 560px)';
export const PHONE = `(max-width: 760px), ${LOW}`;

export default function useMedia(query) {
  const subscribe = useCallback((notify) => {
    const list = window.matchMedia(query);
    list.addEventListener('change', notify);
    return () => list.removeEventListener('change', notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
