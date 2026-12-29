import { useCallback, useSyncExternalStore } from 'react';

// Same condition as the "upright" rules in walk.css.
export const UPRIGHT = '(max-aspect-ratio: 9/10)';

export default function useMedia(query) {
  const subscribe = useCallback((notify) => {
    const list = window.matchMedia(query);
    list.addEventListener('change', notify);
    return () => list.removeEventListener('change', notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
