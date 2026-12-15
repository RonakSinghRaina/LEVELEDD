import type { GameEntry, GameFormValues, GamePlatform, GameStatus } from '../types/game';
import type { WishlistItem, WishlistPriority } from '../types/wishlist';

const PRIORITY_WEIGHT: Record<WishlistPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export type WishlistSortMode = 'manual' | 'priority' | 'date-desc' | 'title-asc';

export function sortWishlistItems(
  items: WishlistItem[],
  sortBy: WishlistSortMode = 'manual'
): WishlistItem[] {
  const list = [...items];
  switch (sortBy) {
    case 'priority':
      return list.sort(
        (a, b) =>
          PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority] ||
          a.order - b.order ||
          a.title.localeCompare(b.title)
      );
    case 'date-desc':
      return list.sort(
        (a, b) =>
          b.dateAdded.localeCompare(a.dateAdded) ||
          b.createdAt.localeCompare(a.createdAt)
      );
    case 'title-asc':
      return list.sort((a, b) => a.title.localeCompare(b.title));
    case 'manual':
    default:
      return list.sort(
        (a, b) => a.order - b.order || b.createdAt.localeCompare(a.createdAt)
      );
  }
}

export function filterWishlistItems(
  items: WishlistItem[],
  search: string,
  priority: 'All' | WishlistPriority,
  sortBy: WishlistSortMode = 'manual'
): WishlistItem[] {
  const q = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (priority !== 'All' && item.priority !== priority) return false;
    if (q) {
      const haystack = [
        item.title,
        item.developer,
        item.note,
        item.platform,
        item.customPlatform,
        ...item.genres,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  return sortWishlistItems(filtered, sortBy);
}

export function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Checks whether a wishlist title already exists in the played game collection
 * to prevent duplicate entries during transfer.
 */
export function findDuplicateInCollection(
  item: Pick<WishlistItem, 'title'>,
  collectionGames: GameEntry[]
): GameEntry | null {
  const target = normalizeTitleKey(item.title);
  if (!target) return null;
  return (
    collectionGames.find((g) => normalizeTitleKey(g.title) === target) ?? null
  );
}

export function getDisplayWishlistPlatform(item: Pick<WishlistItem, 'platform' | 'customPlatform'>): string {
  if (item.platform === 'Custom' && item.customPlatform.trim()) {
    return item.customPlatform.trim();
  }
  return item.platform || '';
}

/**
 * Converts a WishlistItem into a complete GameFormValues payload when transferring
 * into the played collection, preserving title, cover artwork, developer, platform,
 * genres, release year, and interest note.
 */
export function buildGameValuesFromWishlistItem(
  item: WishlistItem,
  status: GameStatus,
  todayIso: string
): GameFormValues {
  const resolvedPlatform: GamePlatform = item.platform || 'PC';

  return {
    title: item.title.trim(),
    coverUrl: item.coverUrl.trim(),
    bannerUrl: '',
    platform: resolvedPlatform,
    customPlatform: resolvedPlatform === 'Custom' ? item.customPlatform.trim() : '',
    genres: [...item.genres],
    releaseYear: item.releaseYear ?? new Date().getFullYear(),
    status,
    rating: null,
    hoursPlayed: null,
    dateStarted: status === 'Playing' || status === 'Completed' ? todayIso : '',
    dateFinished: status === 'Completed' ? todayIso : '',
    liked: [],
    disliked: [],
    overallThoughts: item.note.trim(),
    isFavorite: false,
    developer: item.developer.trim(),
    franchise: '',
    playthroughs: status === 'Completed' ? 1 : null,
    favoriteMoment: '',
    personalTags: [],
    replayValue: '',
    screenshots: [],
    categoryRatings: {
      story: null,
      gameplay: null,
      graphics: null,
      soundtrack: null,
      worldBuilding: null,
    },
    spoilers: {
      wholeReview: false,
      overallThoughts: false,
      liked: false,
      disliked: false,
      favoriteMoment: false,
    },
    isSample: false,
  };
}
