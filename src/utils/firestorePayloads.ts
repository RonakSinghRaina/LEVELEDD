import {
  BLUEPRINT_LIMITS,
  GAME_PLATFORMS,
  GAME_STATUSES,
  REPLAY_VALUES,
  type CategoryRatings,
  type GameEntry,
  type GameFormValues,
  type ReplayValue,
  type SpoilerSettings,
  type UserRole,
} from '../types/game';
import {
  WISHLIST_LIMITS,
  WISHLIST_PRIORITIES,
  type WishlistFormValues,
} from '../types/wishlist';
import {
  DEFAULT_OWNER_DISPLAY_NAME,
  sanitizePublicDisplayName,
  sanitizeSlugForRules,
} from './contributorHelpers';

function clampString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function normalizeHalfStepValue(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.min(10, Math.max(0, Math.round(num * 2) / 2));
}

function normalizeStringList(value: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const cleaned = clampString(item, maxItemLen);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeBulletList(value: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => clampString(item, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function normalizeCategoryRatingsMap(raw: unknown): CategoryRatings {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    story: normalizeHalfStepValue(obj.story),
    gameplay: normalizeHalfStepValue(obj.gameplay),
    graphics: normalizeHalfStepValue(obj.graphics),
    soundtrack: normalizeHalfStepValue(obj.soundtrack),
    worldBuilding: normalizeHalfStepValue(obj.worldBuilding),
  };
}

export function normalizeSpoilersMap(raw: unknown): SpoilerSettings {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    wholeReview: Boolean(obj.wholeReview),
    overallThoughts: Boolean(obj.overallThoughts),
    liked: Boolean(obj.liked),
    disliked: Boolean(obj.disliked),
    favoriteMoment: Boolean(obj.favoriteMoment),
  };
}

export interface BuildGamePayloadOptions {
  authorDisplayName?: string;
  role?: UserRole;
  existingGame?: GameEntry;
  actorUid: string;
  serverTimestampValue: unknown;
}

/**
 * Pure payload sanitizer for `/games/{gameId}` strictly obeying `firebase-blueprint.json` & `firestore.rules`.
 */
export function buildGameFirestorePayload(
  id: string,
  slug: string,
  values: GameFormValues,
  isCreate: boolean,
  options: BuildGamePayloadOptions
): Record<string, unknown> {
  const yearNum = Math.min(
    BLUEPRINT_LIMITS.maxYear,
    Math.max(BLUEPRINT_LIMITS.minYear, Math.round(Number(values.releaseYear) || new Date().getFullYear()))
  );

  const hoursNum =
    values.hoursPlayed === null ||
    values.hoursPlayed === undefined ||
    !Number.isFinite(Number(values.hoursPlayed))
      ? null
      : Math.min(BLUEPRINT_LIMITS.maxHours, Math.max(0, Number(values.hoursPlayed)));

  const playthroughsNum =
    values.playthroughs === null ||
    values.playthroughs === undefined ||
    !Number.isFinite(Number(values.playthroughs))
      ? null
      : Math.min(BLUEPRINT_LIMITS.maxPlaythroughs, Math.max(0, Math.round(Number(values.playthroughs))));

  const safePlatform = GAME_PLATFORMS.includes(values.platform) ? values.platform : 'PC';

  const payload: Record<string, unknown> = {
    slug: sanitizeSlugForRules(slug, values.title),
    title: clampString(values.title, BLUEPRINT_LIMITS.titleMaxLength) || 'Untitled Game',
    coverUrl: clampString(values.coverUrl, BLUEPRINT_LIMITS.urlMaxLength),
    bannerUrl: clampString(values.bannerUrl, BLUEPRINT_LIMITS.urlMaxLength),
    platform: safePlatform,
    customPlatform:
      safePlatform === 'Custom'
        ? clampString(values.customPlatform, BLUEPRINT_LIMITS.customPlatformMaxLength)
        : clampString(values.customPlatform, BLUEPRINT_LIMITS.customPlatformMaxLength),
    genres: normalizeStringList(values.genres, BLUEPRINT_LIMITS.maxGenres, BLUEPRINT_LIMITS.bulletMaxLength),
    releaseYear: yearNum,
    status: GAME_STATUSES.includes(values.status) ? values.status : 'Completed',
    rating: normalizeHalfStepValue(values.rating),
    hoursPlayed: hoursNum,
    dateStarted: clampString(values.dateStarted, BLUEPRINT_LIMITS.dateMaxLength),
    dateFinished: clampString(values.dateFinished, BLUEPRINT_LIMITS.dateMaxLength),
    liked: normalizeBulletList(values.liked, BLUEPRINT_LIMITS.maxLiked, BLUEPRINT_LIMITS.bulletMaxLength),
    disliked: normalizeBulletList(values.disliked, BLUEPRINT_LIMITS.maxDisliked, BLUEPRINT_LIMITS.bulletMaxLength),
    overallThoughts: clampString(values.overallThoughts, BLUEPRINT_LIMITS.overallThoughtsMaxLength),
    isFavorite: Boolean(values.isFavorite),
    developer: clampString(values.developer, BLUEPRINT_LIMITS.developerMaxLength),
    franchise: clampString(values.franchise, BLUEPRINT_LIMITS.franchiseMaxLength),
    playthroughs: playthroughsNum,
    favoriteMoment: clampString(values.favoriteMoment, BLUEPRINT_LIMITS.favoriteMomentMaxLength),
    personalTags: normalizeStringList(
      values.personalTags,
      BLUEPRINT_LIMITS.maxPersonalTags,
      BLUEPRINT_LIMITS.bulletMaxLength
    ),
    replayValue: REPLAY_VALUES.includes(values.replayValue as ReplayValue) ? values.replayValue : '',
    screenshots: normalizeBulletList(
      values.screenshots,
      BLUEPRINT_LIMITS.maxScreenshots,
      BLUEPRINT_LIMITS.urlMaxLength
    ),
    categoryRatings: normalizeCategoryRatingsMap(values.categoryRatings),
    spoilers: normalizeSpoilersMap(values.spoilers),
    updatedAt: options.serverTimestampValue,
  };

  if (isCreate) {
    if (!options.actorUid) {
      throw new Error('You must be signed in with a verified account to save games.');
    }
    const safeAuthor = sanitizePublicDisplayName(
      options.authorDisplayName,
      DEFAULT_OWNER_DISPLAY_NAME
    ).slice(0, BLUEPRINT_LIMITS.authorDisplayNameMaxLength);

    payload.id = id;
    payload.ownerId = options.actorUid;
    payload.createdByUid = options.actorUid;
    payload.authorDisplayName = safeAuthor;
    payload.isSample = options.role === 'owner' ? Boolean(values.isSample) : false;
    payload.createdAt = options.serverTimestampValue;
  } else {
    if (
      options.actorUid &&
      options.existingGame &&
      !options.existingGame.createdByUid &&
      options.existingGame.ownerId === options.actorUid
    ) {
      payload.createdByUid = options.actorUid;
    }
    if (options.role === 'owner') {
      payload.isSample = Boolean(values.isSample);
      if (options.existingGame && !options.existingGame.authorDisplayName) {
        payload.authorDisplayName = DEFAULT_OWNER_DISPLAY_NAME;
      }
      if (options.existingGame && !options.existingGame.createdByUid && options.existingGame.ownerId) {
        payload.createdByUid = options.existingGame.ownerId;
      }
    }
  }

  return payload;
}

/**
 * Pure payload sanitizer for `/wishlist/{itemId}` strictly obeying `firebase-blueprint.json` & `firestore.rules`.
 */
export function buildWishlistFirestorePayload(
  id: string,
  values: WishlistFormValues,
  order: number,
  isCreate: boolean,
  options: { actorUid: string; serverTimestampValue: unknown }
): Record<string, unknown> {
  const yearVal =
    values.releaseYear === null ||
    values.releaseYear === undefined ||
    !Number.isFinite(Number(values.releaseYear))
      ? null
      : Math.min(
          WISHLIST_LIMITS.maxYear,
          Math.max(WISHLIST_LIMITS.minYear, Math.round(Number(values.releaseYear)))
        );

  const safeOrder = Math.min(
    WISHLIST_LIMITS.maxOrder,
    Math.max(0, Math.round(Number.isFinite(order) ? order : 0))
  );

  const safePlatform =
    values.platform && GAME_PLATFORMS.includes(values.platform)
      ? values.platform
      : '';

  const payload: Record<string, unknown> = {
    title: clampString(values.title, WISHLIST_LIMITS.titleMaxLength) || 'Untitled Game',
    coverUrl: clampString(values.coverUrl, WISHLIST_LIMITS.urlMaxLength),
    developer: clampString(values.developer, WISHLIST_LIMITS.developerMaxLength),
    genres: normalizeStringList(values.genres, WISHLIST_LIMITS.maxGenres, WISHLIST_LIMITS.genreMaxLength),
    releaseYear: yearVal,
    expectedReleaseDate: clampString(
      values.expectedReleaseDate,
      WISHLIST_LIMITS.expectedReleaseDateMaxLength
    ),
    platform: safePlatform,
    customPlatform:
      safePlatform === 'Custom'
        ? clampString(values.customPlatform, WISHLIST_LIMITS.customPlatformMaxLength)
        : '',
    priority: WISHLIST_PRIORITIES.includes(values.priority) ? values.priority : 'Medium',
    note: clampString(values.note, WISHLIST_LIMITS.noteMaxLength),
    dateAdded:
      clampString(values.dateAdded, WISHLIST_LIMITS.dateMaxLength) ||
      new Date().toISOString().slice(0, 10),
    order: safeOrder,
    updatedAt: options.serverTimestampValue,
  };

  if (isCreate) {
    if (!options.actorUid) {
      throw new Error('You must be signed in with a verified account to modify Want to Play.');
    }
    payload.id = id;
    payload.ownerId = options.actorUid;
    payload.createdAt = options.serverTimestampValue;
  }

  return payload;
}
