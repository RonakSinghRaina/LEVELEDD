import { useSyncExternalStore } from 'react';

export interface MotionPreferencesSnapshot {
  prefersReducedMotion: boolean;
  isTouchDevice: boolean;
  allowTilt: boolean;
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const TOUCH_QUERY = '(hover: none), (pointer: coarse)';

let listenersAttached = false;
const subscribers = new Set<() => void>();

function readMatch(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

let cachedSnapshot: MotionPreferencesSnapshot = (() => {
  const prefersReducedMotion = readMatch(REDUCED_QUERY);
  const isTouchDevice = readMatch(TOUCH_QUERY);
  return {
    prefersReducedMotion,
    isTouchDevice,
    allowTilt: !prefersReducedMotion && !isTouchDevice,
  };
})();

const SERVER_SNAPSHOT: MotionPreferencesSnapshot = {
  prefersReducedMotion: false,
  isTouchDevice: false,
  allowTilt: true,
};

function updateSnapshot() {
  const prefersReducedMotion = readMatch(REDUCED_QUERY);
  const isTouchDevice = readMatch(TOUCH_QUERY);
  if (
    cachedSnapshot.prefersReducedMotion === prefersReducedMotion &&
    cachedSnapshot.isTouchDevice === isTouchDevice
  ) {
    return;
  }
  cachedSnapshot = {
    prefersReducedMotion,
    isTouchDevice,
    allowTilt: !prefersReducedMotion && !isTouchDevice,
  };
  subscribers.forEach((cb) => cb());
}

function ensureGlobalListeners() {
  if (listenersAttached || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return;
  }
  listenersAttached = true;
  const motionQuery = window.matchMedia(REDUCED_QUERY);
  const pointerQuery = window.matchMedia(TOUCH_QUERY);
  motionQuery.addEventListener('change', updateSnapshot);
  pointerQuery.addEventListener('change', updateSnapshot);
  updateSnapshot();
}

function subscribe(callback: () => void): () => void {
  ensureGlobalListeners();
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
  };
}

function getSnapshot(): MotionPreferencesSnapshot {
  ensureGlobalListeners();
  return cachedSnapshot;
}

function getServerSnapshot(): MotionPreferencesSnapshot {
  return SERVER_SNAPSHOT;
}

export function useMotionPreferences(): MotionPreferencesSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
