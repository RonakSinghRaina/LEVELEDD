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
  let idleId: number | null = null;
  let timerId: number | null = null;

  const schedulePrefetch = () => {
    if (cancelled) return;
    secondaryPaths.forEach((path, index) => {
      window.setTimeout(() => {
        if (!cancelled) prefetchRoute(path);
      }, index * 180);
    });
  };

  timerId = window.setTimeout(() => {
    if (cancelled) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(schedulePrefetch, { timeout: 1500 });
    } else {
      schedulePrefetch();
    }
  }, 2200);

  return () => {
    cancelled = true;
    if (timerId !== null) window.clearTimeout(timerId);
    const win = window as Window & { cancelIdleCallback?: (id: number) => void };
    if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
  };
}
