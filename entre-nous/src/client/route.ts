import { useSyncExternalStore } from 'react';
const subs = new Set<() => void>();
addEventListener('popstate', () => subs.forEach((f) => f()));
export function aller(path: string, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', path);
  scrollTo(0, 0);
  subs.forEach((f) => f());
}
export const usePath = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => location.pathname);
