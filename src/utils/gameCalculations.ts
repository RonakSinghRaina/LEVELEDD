import {
  BLUEPRINT_LIMITS,
  GAME_PLATFORMS,
  GAME_STATUSES,
  REPLAY_VALUES,
  type CollectionStats,
  type GameEntry,
  type GameFilterState,
  type GameFormValues,
  type GamePlatform,
  type GameStatus,
  type ImportAnalysis,
  type ImportConflict,
  type NamedMetric,
  type RankedGame,
  type RatingBucket,
  type ReplayValue,
  type YearMetric,
} from '../types/game';
import { normalizeCategoryRatingsMap, normalizeSpoilersMap } from './firestorePayloads';

export function getDisplayPlatform(game: Pick<GameEntry, 'platform' | 'customPlatform'>): string {
  if (game.platform === 'Custom' && game.customPlatform.trim()) {
    return game.customPlatform.trim();
  }
  return game.platform;
}

export function slugifyTitle(title: string, existingSlugs: string[] = []): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100) || 'untitled-game';

  const taken = new Set(existingSlugs.map((s) => s.toLowerCase()));
  if (!taken.has(base)) return base;

  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`.slice(0, BLUEPRINT_LIMITS.slugMaxLength);
}

export function generateGameId(slug: string): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'game';
  return `${safeSlug}-${suffix}`.slice(0, BLUEPRINT_LIMITS.idMaxLength);
}

export function formatDateReadable(isoDate: string): string {
  if (!isoDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRating(rating: number | null | undefined): string {
  if (rating === null || rating === undefined) return 'Unrated';
  return Number.isInteger(rating) ? `${rating}.0` : rating.toFixed(1);
}

export function isValidImageUrl(url: string): boolean {
  if (!url.trim()) return true;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateGameForm(values: GameFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!values.title.trim()) {
    errors.title = 'Game title is required.';
  } else if (values.title.trim().length > BLUEPRINT_LIMITS.titleMaxLength) {
    errors.title = `Title must be under ${BLUEPRINT_LIMITS.titleMaxLength} characters.`;
  }

  if (values.coverUrl.trim() && !isValidImageUrl(values.coverUrl.trim())) {
    errors.coverUrl = 'Enter a valid http(s) image URL or leave blank for fallback artwork.';
  } else if (values.coverUrl.trim().length > BLUEPRINT_LIMITS.urlMaxLength) {
    errors.coverUrl = `Cover URL must be under ${BLUEPRINT_LIMITS.urlMaxLength} characters.`;
  }

  if (values.bannerUrl.trim() && !isValidImageUrl(values.bannerUrl.trim())) {
    errors.bannerUrl = 'Enter a valid http(s) banner image URL.';
  } else if (values.bannerUrl.trim().length > BLUEPRINT_LIMITS.urlMaxLength) {
    errors.bannerUrl = `Banner URL must be under ${BLUEPRINT_LIMITS.urlMaxLength} characters.`;
  }

  if (values.platform === 'Custom' && !values.customPlatform.trim()) {
    errors.customPlatform = 'Please enter the custom platform name.';
  } else if (values.customPlatform.trim().length > BLUEPRINT_LIMITS.customPlatformMaxLength) {
    errors.customPlatform = `Custom platform must be under ${BLUEPRINT_LIMITS.customPlatformMaxLength} characters.`;
  }

  if (
    !Number.isFinite(values.releaseYear) ||
    values.releaseYear < BLUEPRINT_LIMITS.minYear ||
    values.releaseYear > BLUEPRINT_LIMITS.maxYear
  ) {
    errors.releaseYear = `Release year must be between ${BLUEPRINT_LIMITS.minYear} and ${BLUEPRINT_LIMITS.maxYear}.`;
  }

  if (values.rating !== null) {
    if (values.rating < 0 || values.rating > 10 || (values.rating * 2) % 1 !== 0) {
      errors.rating = 'Overall rating must be between 0 and 10 in 0.5 increments.';
    }
  }

  if (
    values.hoursPlayed !== null &&
    (!Number.isFinite(values.hoursPlayed) ||
      values.hoursPlayed < 0 ||
      values.hoursPlayed > BLUEPRINT_LIMITS.maxHours)
  ) {
    errors.hoursPlayed = `Hours played must be between 0 and ${BLUEPRINT_LIMITS.maxHours.toLocaleString()}.`;
  }

  if (
    values.playthroughs !== null &&
    (!Number.isFinite(values.playthroughs) ||
      values.playthroughs < 0 ||
      values.playthroughs > BLUEPRINT_LIMITS.maxPlaythroughs)
  ) {
    errors.playthroughs = `Playthroughs must be between 0 and ${BLUEPRINT_LIMITS.maxPlaythroughs}.`;
  }

  if (values.genres.length > BLUEPRINT_LIMITS.maxGenres) {
    errors.genres = `Maximum ${BLUEPRINT_LIMITS.maxGenres} genres allowed.`;
  } else if (values.genres.some((g) => g.trim().length > BLUEPRINT_LIMITS.bulletMaxLength)) {
    errors.genres = `Each genre must be under ${BLUEPRINT_LIMITS.bulletMaxLength} characters.`;
  }

  if (values.overallThoughts.length > BLUEPRINT_LIMITS.overallThoughtsMaxLength) {
    errors.overallThoughts = `Overall thoughts must be under ${BLUEPRINT_LIMITS.overallThoughtsMaxLength} characters.`;
  }

  if (values.favoriteMoment.length > BLUEPRINT_LIMITS.favoriteMomentMaxLength) {
    errors.favoriteMoment = `Favourite moment must be under ${BLUEPRINT_LIMITS.favoriteMomentMaxLength} characters.`;
  }

  if (values.developer.trim().length > BLUEPRINT_LIMITS.developerMaxLength) {
    errors.developer = `Developer name must be under ${BLUEPRINT_LIMITS.developerMaxLength} characters.`;
  }

  if (values.franchise.trim().length > BLUEPRINT_LIMITS.franchiseMaxLength) {
    errors.franchise = `Franchise name must be under ${BLUEPRINT_LIMITS.franchiseMaxLength} characters.`;
  }

  if (values.screenshots.length > BLUEPRINT_LIMITS.maxScreenshots) {
    errors.screenshots = `Maximum ${BLUEPRINT_LIMITS.maxScreenshots} screenshots allowed.`;
  } else if (values.screenshots.some((u) => u.trim() && !isValidImageUrl(u.trim()))) {
    errors.screenshots = 'One or more screenshot URLs are invalid.';
  } else if (values.screenshots.some((u) => u.trim().length > BLUEPRINT_LIMITS.urlMaxLength)) {
    errors.screenshots = `Each screenshot URL must be under ${BLUEPRINT_LIMITS.urlMaxLength} characters.`;
  }

  return errors;
}

export function filterAndSortGames(games: GameEntry[], filters: GameFilterState): GameEntry[] {
  const searchLower = filters.search.trim().toLowerCase();
  const authorLower =
    filters.author && filters.author !== 'All' ? filters.author.trim().toLowerCase() : '';

  const filtered = games.filter((game) => {
    if (searchLower) {
      const hay = [
        game.title,
        game.developer,
        game.franchise,
        game.authorDisplayName || 'Ronak',
        ...game.genres,
        ...game.personalTags,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }

    if (filters.platform && filters.platform !== 'All') {
      const displayPlat = getDisplayPlatform(game);
      if (game.platform !== filters.platform && displayPlat !== filters.platform) {
        return false;
      }
    }

    if (filters.genre && filters.genre !== 'All') {
      if (!game.genres.some((g) => g.toLowerCase() === filters.genre.toLowerCase())) {
        return false;
      }
    }

    if (filters.status && filters.status !== 'All') {
      if (game.status !== filters.status) return false;
    }

    if (authorLower) {
      const label = (game.authorDisplayName || 'Ronak').trim().toLowerCase();
      if (label !== authorLower) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'rating-desc': {
        if (a.rating === null && b.rating === null) return a.title.localeCompare(b.title);
        if (a.rating === null) return 1;
        if (b.rating === null) return -1;
        if (b.rating !== a.rating) return b.rating - a.rating;
        return a.title.localeCompare(b.title);
      }
      case 'rating-asc': {
        if (a.rating === null && b.rating === null) return a.title.localeCompare(b.title);
        if (a.rating === null) return 1;
        if (b.rating === null) return -1;
        if (a.rating !== b.rating) return a.rating - b.rating;
        return a.title.localeCompare(b.title);
      }
      case 'finished-desc': {
        const da = a.dateFinished || '';
        const db = b.dateFinished || '';
        if (!da && !db) return b.createdAt.localeCompare(a.createdAt);
        if (!da) return 1;
        if (!db) return -1;
        return db.localeCompare(da);
      }
      case 'finished-asc': {
        const da = a.dateFinished || '';
        const db = b.dateFinished || '';
        if (!da && !db) return a.createdAt.localeCompare(b.createdAt);
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db);
      }
      case 'title-desc':
        return b.title.localeCompare(a.title);
      case 'title-asc':
      default:
        return a.title.localeCompare(b.title);
    }
  });

  return sorted;
}

/**
 * Standard competition ranking (1, 2, 2, 4):
 * - Excludes unrated games completely.
 * - Identical overall ratings receive the exact same rank number and isTied = true.
 */
export function computeRankings(games: GameEntry[]): RankedGame[] {
  const rated = games
    .filter((g) => g.rating !== null && Number.isFinite(g.rating))
    .sort((a, b) => {
      const diff = (b.rating as number) - (a.rating as number);
      if (diff !== 0) return diff;
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.title.localeCompare(b.title);
    });

  const countByScore = new Map<number, number>();
  for (const g of rated) {
    const score = g.rating as number;
    countByScore.set(score, (countByScore.get(score) || 0) + 1);
  }

  const ranked: RankedGame[] = [];
  let currentRank = 1;
  for (let i = 0; i < rated.length; i++) {
    const score = rated[i].rating as number;
    if (i > 0 && score < (rated[i - 1].rating as number)) {
      currentRank = i + 1;
    }
    ranked.push({
      game: rated[i],
      rank: currentRank,
      isTied: (countByScore.get(score) || 0) > 1,
    });
  }

  return ranked;
}

export function computeCollectionStats(games: GameEntry[]): CollectionStats {
  const totalGames = games.length;
  const ratedGames = games.filter((g) => g.rating !== null);
  const ratedCount = ratedGames.length;
  const unratedCount = totalGames - ratedCount;

  const averageRating =
    ratedCount > 0
      ? Number(
          (
            ratedGames.reduce((sum, g) => sum + (g.rating as number), 0) / ratedCount
          ).toFixed(2)
        )
      : null;

  const totalHoursPlayed = Number(
    games
      .reduce((sum, g) => sum + (typeof g.hoursPlayed === 'number' ? g.hoursPlayed : 0), 0)
      .toFixed(1)
  );

  const completedCount = games.filter((g) => g.status === 'Completed').length;
  const playingCount = games.filter((g) => g.status === 'Playing').length;
  const droppedCount = games.filter((g) => g.status === 'Dropped').length;
  const replayingCount = games.filter((g) => g.status === 'Replaying').length;

  let highestScore = -1;
  for (const g of ratedGames) {
    if ((g.rating as number) > highestScore) highestScore = g.rating as number;
  }
  const highestRatedGames =
    highestScore >= 0
      ? ratedGames.filter((g) => g.rating === highestScore)
      : [];

  // Rating distribution in 1-point editorial buckets (0-10) or exact 0.5 steps present
  const bucketMap = new Map<number, number>();
  for (let s = 1; s <= 10; s += 1) {
    bucketMap.set(s, 0);
  }
  for (const g of ratedGames) {
    const rounded = Math.max(1, Math.min(10, Math.round(g.rating as number)));
    bucketMap.set(rounded, (bucketMap.get(rounded) || 0) + 1);
  }
  const ratingDistribution: RatingBucket[] = Array.from(bucketMap.entries()).map(
    ([score, count]) => ({
      label: `${score}`,
      score,
      count,
    })
  );

  // Genre metrics
  const genreAcc = new Map<string, { count: number; ratingSum: number; ratedNum: number }>();
  for (const g of games) {
    for (const genre of g.genres) {
      const key = genre.trim();
      if (!key) continue;
      const cur = genreAcc.get(key) || { count: 0, ratingSum: 0, ratedNum: 0 };
      cur.count += 1;
      if (g.rating !== null) {
        cur.ratingSum += g.rating;
        cur.ratedNum += 1;
      }
      genreAcc.set(key, cur);
    }
  }
  const genreMetrics: NamedMetric[] = Array.from(genreAcc.entries())
    .map(([name, d]) => ({
      name,
      count: d.count,
      averageRating: d.ratedNum > 0 ? Number((d.ratingSum / d.ratedNum).toFixed(2)) : null,
    }))
    .sort((a, b) => b.count - a.count || (b.averageRating ?? 0) - (a.averageRating ?? 0));

  // Platform metrics
  const platAcc = new Map<string, { count: number; ratingSum: number; ratedNum: number }>();
  for (const g of games) {
    const key = getDisplayPlatform(g);
    const cur = platAcc.get(key) || { count: 0, ratingSum: 0, ratedNum: 0 };
    cur.count += 1;
    if (g.rating !== null) {
      cur.ratingSum += g.rating;
      cur.ratedNum += 1;
    }
    platAcc.set(key, cur);
  }
  const platformMetrics: NamedMetric[] = Array.from(platAcc.entries())
    .map(([name, d]) => ({
      name,
      count: d.count,
      averageRating: d.ratedNum > 0 ? Number((d.ratingSum / d.ratedNum).toFixed(2)) : null,
    }))
    .sort((a, b) => b.count - a.count || (b.averageRating ?? 0) - (a.averageRating ?? 0));

  // Games completed per year (using dateFinished year)
  const yearAcc = new Map<string, number>();
  for (const g of games) {
    if (g.dateFinished && /^\d{4}/.test(g.dateFinished)) {
      const yr = g.dateFinished.slice(0, 4);
      yearAcc.set(yr, (yearAcc.get(yr) || 0) + 1);
    }
  }
  const completedPerYear: YearMetric[] = Array.from(yearAcc.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year.localeCompare(b.year));

  return {
    totalGames,
    ratedCount,
    unratedCount,
    averageRating,
    totalHoursPlayed,
    completedCount,
    playingCount,
    droppedCount,
    replayingCount,
    highestRatedGames,
    mostPlayedPlatform: platformMetrics[0] || null,
    mostCommonGenre: genreMetrics[0] || null,
    ratingDistribution,
    genreMetrics,
    platformMetrics,
    completedPerYear,
  };
}

export function analyzeImportJson(rawText: string, existingGames: GameEntry[]): ImportAnalysis {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  const list = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { games?: unknown }).games)
      ? (parsed as { games: unknown[] }).games
      : null;

  if (!list) {
    throw new Error('JSON must contain an array of games or an object with a "games" array.');
  }

  const byId = new Map(existingGames.map((g) => [g.id, g]));
  const bySlug = new Map(existingGames.map((g) => [g.slug.toLowerCase(), g]));
  const byTitle = new Map(existingGames.map((g) => [g.title.toLowerCase(), g]));

  const validGames: GameEntry[] = [];
  const invalidEntries: { index: number; reason: string }[] = [];
  const conflicts: ImportConflict[] = [];
  const newGames: GameEntry[] = [];

  const seenImportIds = new Set<string>();

  list.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') {
      invalidEntries.push({ index, reason: 'Entry is not an object.' });
      return;
    }

    const r = raw as Record<string, unknown>;
    const title = typeof r.title === 'string' ? r.title.trim() : '';
    if (!title) {
      invalidEntries.push({ index, reason: 'Missing required "title".' });
      return;
    }

    const platform: GamePlatform = GAME_PLATFORMS.includes(r.platform as GamePlatform)
      ? (r.platform as GamePlatform)
      : 'PC';
    const status: GameStatus = GAME_STATUSES.includes(r.status as GameStatus)
      ? (r.status as GameStatus)
      : 'Completed';
    const replayValue: ReplayValue | '' = REPLAY_VALUES.includes(r.replayValue as ReplayValue)
      ? (r.replayValue as ReplayValue)
      : '';

    const rawRating = r.rating === null || r.rating === undefined || r.rating === '' ? null : Number(r.rating);
    if (rawRating !== null && (!Number.isFinite(rawRating) || rawRating < 0 || rawRating > 10)) {
      invalidEntries.push({ index, reason: `"${title}" has an invalid rating value.` });
      return;
    }

    const slugCandidate =
      typeof r.slug === 'string' && BLUEPRINT_LIMITS.slugPattern.test(r.slug.trim())
        ? r.slug.trim()
        : slugifyTitle(title);

    const trimmedId = typeof r.id === 'string' ? r.id.trim() : '';
    const idCandidate =
      trimmedId.length >= 1 &&
      trimmedId.length <= BLUEPRINT_LIMITS.idMaxLength &&
      BLUEPRINT_LIMITS.idPattern.test(trimmedId)
        ? trimmedId
        : generateGameId(slugCandidate);

    if (seenImportIds.has(idCandidate)) {
      invalidEntries.push({ index, reason: `Duplicate ID "${idCandidate}" inside import file.` });
      return;
    }
    seenImportIds.add(idCandidate);

    const entry: GameEntry = {
      id: idCandidate,
      slug: slugCandidate,
      title: title.slice(0, BLUEPRINT_LIMITS.titleMaxLength),
      coverUrl: typeof r.coverUrl === 'string' ? r.coverUrl.trim().slice(0, BLUEPRINT_LIMITS.urlMaxLength) : '',
      bannerUrl: typeof r.bannerUrl === 'string' ? r.bannerUrl.trim().slice(0, BLUEPRINT_LIMITS.urlMaxLength) : '',
      platform,
      customPlatform:
        typeof r.customPlatform === 'string'
          ? r.customPlatform.trim().slice(0, BLUEPRINT_LIMITS.customPlatformMaxLength)
          : '',
      genres: Array.isArray(r.genres)
        ? r.genres.filter((x): x is string => typeof x === 'string').slice(0, BLUEPRINT_LIMITS.maxGenres)
        : [],
      releaseYear:
        typeof r.releaseYear === 'number' &&
        r.releaseYear >= BLUEPRINT_LIMITS.minYear &&
        r.releaseYear <= BLUEPRINT_LIMITS.maxYear
          ? Math.round(r.releaseYear)
          : new Date().getFullYear(),
      status,
      rating: rawRating === null ? null : Math.round(rawRating * 2) / 2,
      hoursPlayed:
        typeof r.hoursPlayed === 'number' && Number.isFinite(r.hoursPlayed) && r.hoursPlayed >= 0
          ? r.hoursPlayed
          : null,
      dateStarted: typeof r.dateStarted === 'string' ? r.dateStarted.slice(0, 20) : '',
      dateFinished: typeof r.dateFinished === 'string' ? r.dateFinished.slice(0, 20) : '',
      liked: Array.isArray(r.liked)
        ? r.liked.filter((x): x is string => typeof x === 'string').slice(0, BLUEPRINT_LIMITS.maxLiked)
        : [],
      disliked: Array.isArray(r.disliked)
        ? r.disliked.filter((x): x is string => typeof x === 'string').slice(0, BLUEPRINT_LIMITS.maxDisliked)
        : [],
      overallThoughts:
        typeof r.overallThoughts === 'string'
          ? r.overallThoughts.slice(0, BLUEPRINT_LIMITS.overallThoughtsMaxLength)
          : '',
      isFavorite: Boolean(r.isFavorite),
      developer:
        typeof r.developer === 'string' ? r.developer.slice(0, BLUEPRINT_LIMITS.developerMaxLength) : '',
      franchise:
        typeof r.franchise === 'string' ? r.franchise.slice(0, BLUEPRINT_LIMITS.franchiseMaxLength) : '',
      playthroughs:
        typeof r.playthroughs === 'number' && Number.isFinite(r.playthroughs) && r.playthroughs >= 0
          ? Math.round(r.playthroughs)
          : null,
      favoriteMoment:
        typeof r.favoriteMoment === 'string'
          ? r.favoriteMoment.slice(0, BLUEPRINT_LIMITS.favoriteMomentMaxLength)
          : '',
      personalTags: Array.isArray(r.personalTags)
        ? r.personalTags.filter((x): x is string => typeof x === 'string').slice(0, BLUEPRINT_LIMITS.maxPersonalTags)
        : [],
      replayValue,
      screenshots: Array.isArray(r.screenshots)
        ? r.screenshots.filter((x): x is string => typeof x === 'string').slice(0, BLUEPRINT_LIMITS.maxScreenshots)
        : [],
      categoryRatings: normalizeCategoryRatingsMap(r.categoryRatings),
      spoilers: normalizeSpoilersMap(r.spoilers),
      isSample: Boolean(r.isSample),
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
    };

    validGames.push(entry);

    const conflictById = byId.get(entry.id);
    const conflictBySlug = bySlug.get(entry.slug.toLowerCase());
    const conflictByTitle = byTitle.get(entry.title.toLowerCase());

    if (conflictById) {
      conflicts.push({ incoming: entry, existing: conflictById, reason: 'id' });
    } else if (conflictBySlug) {
      conflicts.push({ incoming: entry, existing: conflictBySlug, reason: 'slug' });
    } else if (conflictByTitle) {
      conflicts.push({ incoming: entry, existing: conflictByTitle, reason: 'title' });
    } else {
      newGames.push(entry);
    }
  });

  return { validGames, invalidEntries, conflicts, newGames };
}

export interface AmbientColors {
  primary: string;
  secondary: string;
}

const DEFAULT_AMBIENT: AmbientColors = {
  primary: 'rgba(184, 134, 68, 0.16)',
  secondary: 'rgba(90, 108, 128, 0.12)',
};

/**
 * Gently extracts warm/atmospheric dominant color accents from a cover image
 * using an offscreen 24x24 canvas. Falls back gracefully if an external host blocks CORS.
 */
export async function extractAmbientPalette(imageUrl: string): Promise<AmbientColors> {
  if (!imageUrl || typeof window === 'undefined') return DEFAULT_AMBIENT;

  // Only attempt offscreen canvas sampling for same-origin or inline artwork to avoid
  // noisy CORS errors from third-party image CDNs (e.g. RAWG) that omit ACAO headers.
  try {
    const parsed = new URL(imageUrl, window.location.origin);
    const isSafeCanvasSource =
      parsed.protocol === 'data:' ||
      parsed.protocol === 'blob:' ||
      parsed.origin === window.location.origin;
    if (!isSafeCanvasSource) {
      return DEFAULT_AMBIENT;
    }
  } catch {
    return DEFAULT_AMBIENT;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(DEFAULT_AMBIENT);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let r1 = 0;
        let g1 = 0;
        let b1 = 0;
        let w1 = 0;

        let r2 = 0;
        let g2 = 0;
        let b2 = 0;
        let w2 = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = (r + g + b) / 3;

          if (lum > 35 && lum < 235) {
            const weight = 0.2 + sat * 2;
            // Avoid neon purple-blue bias; weight vibrant tones gently
            if (i < data.length / 2) {
              r1 += r * weight;
              g1 += g * weight;
              b1 += b * weight;
              w1 += weight;
            } else {
              r2 += r * weight;
              g2 += g * weight;
              b2 += b * weight;
              w2 += weight;
            }
          }
        }

        if (w1 > 0 && w2 > 0) {
          resolve({
            primary: `rgba(${Math.round(r1 / w1)}, ${Math.round(g1 / w1)}, ${Math.round(b1 / w1)}, 0.18)`,
            secondary: `rgba(${Math.round(r2 / w2)}, ${Math.round(g2 / w2)}, ${Math.round(b2 / w2)}, 0.13)`,
          });
          return;
        }
        resolve(DEFAULT_AMBIENT);
      } catch {
        resolve(DEFAULT_AMBIENT);
      }
    };

    img.onerror = () => resolve(DEFAULT_AMBIENT);
    img.src = imageUrl;
  });
}
