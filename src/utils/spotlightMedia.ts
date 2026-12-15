import type { GameEntry } from '../types/game';

export interface SpotlightImageSet {
  primary: string | null;
  left: string | null;
  right: string | null;
  allUrls: string[];
}

export interface SpotlightPreloadResult {
  loaded: string[];
  failed: string[];
  timedOut: boolean;
}

const preloadedUrlCache = new Set<string>();

/**
 * Normalizes an image URL for deduplication without mutating the playable src.
 */
export function normalizeSpotlightUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim();
}

function getCanonicalKey(url: string): string {
  return url.trim().toLowerCase();
}

/**
 * Extracts 1 to 3 strictly distinct image URLs belonging ONLY to the given featured game.
 * - Never mixes images from other games.
 * - Never duplicates a URL to fill empty slots.
 * - Prefers widescreen banner for primary, portrait cover for left accent, and distinct screenshot for right accent.
 */
export function extractUniqueSpotlightImages(
  game: Pick<GameEntry, 'bannerUrl' | 'coverUrl' | 'screenshots'> | null | undefined
): SpotlightImageSet {
  if (!game) {
    return { primary: null, left: null, right: null, allUrls: [] };
  }

  const seen = new Set<string>();
  const takeIfUnique = (raw?: string | null): string | null => {
    const clean = normalizeSpotlightUrl(raw);
    if (!clean) return null;
    const key = getCanonicalKey(clean);
    if (seen.has(key)) return null;
    seen.add(key);
    return clean;
  };

  const rawScreenshots = Array.isArray(game.screenshots) ? game.screenshots : [];

  // 1. Primary (central frame): prioritize bannerUrl, then first screenshot, then coverUrl
  let primary = takeIfUnique(game.bannerUrl);
  if (!primary) {
    for (const shot of rawScreenshots) {
      primary = takeIfUnique(shot);
      if (primary) break;
    }
  }
  if (!primary) {
    primary = takeIfUnique(game.coverUrl);
  }

  // 2. Supporting frames (left + right): prefer distinct coverUrl for vertical left slot,
  //    then remaining distinct screenshots
  const supporting: string[] = [];
  const distinctCover = takeIfUnique(game.coverUrl);
  if (distinctCover) {
    supporting.push(distinctCover);
  }

  for (const shot of rawScreenshots) {
    if (supporting.length >= 2) break;
    const candidate = takeIfUnique(shot);
    if (candidate) {
      supporting.push(candidate);
    }
  }

  const left = supporting[0] ?? null;
  const right = supporting[1] ?? null;
  const allUrls = [primary, left, right].filter((u): u is string => Boolean(u));

  return { primary, left, right, allUrls };
}

/**
 * Preloads ONLY the given featured spotlight image URLs during the opening intro.
 * Uses fetchPriority="high" for the central image, decodes asynchronously where supported,
 * and enforces a strict timeout so the intro never blocks indefinitely.
 */
export async function preloadSpotlightImages(
  urls: readonly string[],
  options: { timeoutMs?: number } = {}
): Promise<SpotlightPreloadResult> {
  const timeoutMs = options.timeoutMs ?? 1500;
  const uniqueUrls = Array.from(
    new Set(urls.map((u) => normalizeSpotlightUrl(u)).filter(Boolean))
  ).slice(0, 3);

  if (uniqueUrls.length === 0 || typeof window === 'undefined' || typeof Image === 'undefined') {
    return { loaded: [...uniqueUrls], failed: [], timedOut: false };
  }

  const loaded: string[] = [];
  const failed: string[] = [];

  const tasks = uniqueUrls.map((url, index) => {
    if (preloadedUrlCache.has(url)) {
      loaded.push(url);
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      if (index === 0 && 'fetchPriority' in img) {
        (img as HTMLImageElement & { fetchPriority: string }).fetchPriority = 'high';
      }

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (ok) {
          preloadedUrlCache.add(url);
          loaded.push(url);
        } else {
          failed.push(url);
        }
        resolve();
      };

      img.onload = () => {
        if (typeof img.decode === 'function') {
          img
            .decode()
            .then(() => finish(true))
            .catch(() => finish(true));
        } else {
          finish(true);
        }
      };

      img.onerror = () => finish(false);
      img.src = url;

      if (img.complete && img.naturalWidth > 0) {
        finish(true);
      }
    });
  });

  let timedOut = false;
  let timerId: number | undefined;

  const timeoutPromise = new Promise<void>((resolve) => {
    timerId = window.setTimeout(() => {
      timedOut = true;
      resolve();
    }, timeoutMs);
  });

  await Promise.race([Promise.all(tasks), timeoutPromise]);
  if (timerId !== undefined) {
    window.clearTimeout(timerId);
  }

  return { loaded, failed, timedOut };
}

export function isSpotlightUrlPreloaded(url?: string | null): boolean {
  const clean = normalizeSpotlightUrl(url);
  return clean ? preloadedUrlCache.has(clean) : false;
}
