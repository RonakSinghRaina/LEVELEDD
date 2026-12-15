import type { GameEntry } from '../types/game';

export interface RatingTier {
  label: string;
  range: string;
  description: string;
}

export const RATING_SCALE_LEGEND: RatingTier[] = [
  { label: 'Masterpiece', range: '10', description: 'Unforgettable landmark of the medium' },
  { label: 'Essential', range: '9 – 9.5', description: 'Extraordinary craft from start to finish' },
  { label: 'Remarkable', range: '8 – 8.5', description: 'Deeply memorable with minor imperfections' },
  { label: 'Worth Playing', range: '7 – 7.5', description: 'Strong experience with real highlights' },
  { label: 'Mixed', range: '5 – 6.5', description: 'Flawed yet interesting in moments' },
  { label: 'Flawed', range: '0 – 4.5', description: 'Did not come together for me' },
];

export function getRatingTier(rating: number | null | undefined): RatingTier {
  if (rating === null || rating === undefined || !Number.isFinite(rating)) {
    return {
      label: 'In Progress',
      range: 'Unrated',
      description: 'Score pending completion or further play',
    };
  }
  if (rating >= 10) return RATING_SCALE_LEGEND[0];
  if (rating >= 9) return RATING_SCALE_LEGEND[1];
  if (rating >= 8) return RATING_SCALE_LEGEND[2];
  if (rating >= 7) return RATING_SCALE_LEGEND[3];
  if (rating >= 5) return RATING_SCALE_LEGEND[4];
  return RATING_SCALE_LEGEND[5];
}

export interface CollectionProgress {
  total: number;
  completed: number;
  playing: number;
  replaying: number;
  dropped: number;
  completionRate: number;
}

export function computeCollectionProgress(games: GameEntry[]): CollectionProgress {
  const total = games.length;
  const completed = games.filter((g) => g.status === 'Completed').length;
  const playing = games.filter((g) => g.status === 'Playing').length;
  const replaying = games.filter((g) => g.status === 'Replaying').length;
  const dropped = games.filter((g) => g.status === 'Dropped').length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    playing,
    replaying,
    dropped,
    completionRate,
  };
}

export function getRecentGames(games: GameEntry[], limit = 4): GameEntry[] {
  return [...games]
    .sort((a, b) => {
      const dateA = a.dateFinished || a.createdAt || '';
      const dateB = b.dateFinished || b.createdAt || '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return a.title.localeCompare(b.title);
    })
    .slice(0, Math.max(0, limit));
}

export function getShelfGames(games: GameEntry[], limit = 10): GameEntry[] {
  return [...games]
    .sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      const ra = a.rating ?? -1;
      const rb = b.rating ?? -1;
      if (ra !== rb) return rb - ra;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, Math.max(0, limit));
}

export function getAdjacentGames(
  games: GameEntry[],
  currentId: string
): { prev: GameEntry | null; next: GameEntry | null; position: number; total: number } {
  if (games.length <= 1) {
    return { prev: null, next: null, position: games.length === 1 ? 1 : 0, total: games.length };
  }

  const rated = games
    .filter((g) => g.rating !== null && Number.isFinite(g.rating))
    .sort((a, b) => {
      const diff = (b.rating as number) - (a.rating as number);
      if (diff !== 0) return diff;
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
  const rankedIds = new Set(rated.map((g) => g.id));
  const unrated = games
    .filter((g) => !rankedIds.has(g.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const ordered = [...rated, ...unrated];
  const idx = ordered.findIndex((g) => g.id === currentId);
  if (idx === -1) {
    return { prev: null, next: null, position: 0, total: ordered.length };
  }

  const prev = ordered[(idx - 1 + ordered.length) % ordered.length];
  const next = ordered[(idx + 1) % ordered.length];

  return {
    prev: prev.id === currentId ? null : prev,
    next: next.id === currentId || (ordered.length === 2 && next.id === prev.id) ? null : next,
    position: idx + 1,
    total: ordered.length,
  };
}

export function estimateReadingMinutes(
  game: Pick<GameEntry, 'overallThoughts' | 'liked' | 'disliked' | 'favoriteMoment'>
): number {
  const combined = [
    game.overallThoughts,
    ...game.liked,
    ...game.disliked,
    game.favoriteMoment,
  ]
    .join(' ')
    .trim();
  if (!combined) return 0;
  const words = combined.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
