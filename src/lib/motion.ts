import type { Transition } from 'motion/react';

export const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;
export const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export const SPRING_NAV_INDICATOR: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.7,
};

export const SPRING_SHARED_COVER: Transition = {
  type: 'spring',
  stiffness: 350,
  damping: 34,
  mass: 0.78,
  restDelta: 0.5,
  restSpeed: 1,
};

export const SPRING_CARD_TILT: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 26,
  mass: 0.65,
};

export const SPRING_MODAL: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.75,
};

export const SPRING_FAVORITE: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 18,
  mass: 0.6,
};

export const SPRING_SCROLL_BAR: Transition = {
  stiffness: 220,
  damping: 32,
  restDelta: 0.001,
};

export const PAGE_TRANSITION: Transition = {
  duration: 0.24,
  ease: EASE_SMOOTH,
};

export const PAGE_EXIT_TRANSITION: Transition = {
  duration: 0.14,
  ease: [0.4, 0, 1, 1],
};

export const INTRO_SESSION_KEY = 'leveled_intro_seen_v1';

export type CoverSource = 'card' | 'featured' | 'shelf' | 'recent' | 'spotlight';

export function computeStaggerDelay(
  index: number,
  perItem = 0.045,
  maxDelay = 0.28
): number {
  if (!Number.isFinite(index) || index <= 0) return 0;
  return Number(Math.min(index * perItem, maxDelay).toFixed(3));
}

export function shouldShowIntro(
  sessionFlag: string | null,
  search: string,
  navigationType?: string
): boolean {
  const params = new URLSearchParams(search);
  if (params.get('replayIntro') === '1') return true;
  if (params.get('autostart') === '1' || params.get('skipIntro') === '1') {
    return false;
  }
  if (navigationType === 'reload') return true;
  return sessionFlag !== 'true';
}

export function getCoverLayoutId(
  gameId: string,
  source: CoverSource = 'card',
  enabled = true
): string | undefined {
  if (!enabled || !gameId) return undefined;
  switch (source) {
    case 'featured':
      return `featured-cover-${gameId}`;
    case 'shelf':
      return `shelf-cover-${gameId}`;
    case 'recent':
      return `recent-cover-${gameId}`;
    case 'spotlight':
      return `spotlight-cover-${gameId}`;
    case 'card':
    default:
      return `game-cover-${gameId}`;
  }
}
