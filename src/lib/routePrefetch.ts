import type { ComponentType } from 'react';

type LazyModule<T extends ComponentType<unknown> = ComponentType<any>> = Promise<{
  default: T;
}>;

const routeLoaders = {
  '/compare': () =>
    import('../pages/ComparePage').then((m) => ({ default: m.ComparePage })),
  '/stats': () =>
    import('../pages/StatsPage').then((m) => ({ default: m.StatsPage })),
} as const;

export type PrefetchableRoute = keyof typeof routeLoaders;

const prefetched = new Set<string>();

export const loadComparePage = (): LazyModule => routeLoaders['/compare']();
export const loadStatsPage = (): LazyModule => routeLoaders['/stats']();

/**
 * Warms lazy chart-heavy route chunks once so tab transitions stay instant and smooth.
 */
export function prefetchRoute(pathname: string): void {
  const key = pathname as PrefetchableRoute;
  if (!(key in routeLoaders) || prefetched.has(key)) return;
  prefetched.add(key);

  void routeLoaders[key]().catch(() => {
    prefetched.delete(key);
  });
}

/**
 * Preloads the remaining chart-backed tabs shortly after first paint so switching tabs
 * never flashes a loading skeleton.
 */
export function prefetchPrimaryRoutesOnIdle(): () => void {
  if (typeof window === 'undefined') return () => {};

  const secondaryPaths: PrefetchableRoute[] = ['/compare', '/stats'];
  let cancelled = false;

  const timer = window.setTimeout(() => {
    if (cancelled) return;
    secondaryPaths.forEach((path, index) => {
      window.setTimeout(() => {
        if (!cancelled) prefetchRoute(path);
      }, index * 120);
    });
  }, 250);

  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}
