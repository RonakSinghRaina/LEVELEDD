import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  GAME_PLATFORMS,
  GAME_STATUSES,
  REPLAY_VALUES,
  type CategoryRatings,
  type GameEntry,
  type GameFormValues,
  type GamePlatform,
  type GameStatus,
  type ReplayValue,
  type SpoilerSettings,
  type UserRole,
} from '../types/game';
import {
  DEFAULT_OWNER_DISPLAY_NAME,
  buildRevisionSnapshot,
  generateRevisionId,
  sanitizePublicDisplayName,
  sanitizeSlugForRules,
} from '../utils/contributorHelpers';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { SAMPLE_GAMES } from './sampleGames';

const GAMES_COLLECTION = 'games';
const REVISIONS_COLLECTION = 'gameRevisions';
const SETTINGS_COLLECTION = 'settings';
const FEATURED_DOC_ID = 'featured';

function normalizeTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clampString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function normalizeHalfStep(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const clamped = Math.min(10, Math.max(0, Math.round(num * 2) / 2));
  return clamped;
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

export function normalizeCategoryRatings(raw: unknown): CategoryRatings {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    story: normalizeHalfStep(obj.story),
    gameplay: normalizeHalfStep(obj.gameplay),
    graphics: normalizeHalfStep(obj.graphics),
    soundtrack: normalizeHalfStep(obj.soundtrack),
    worldBuilding: normalizeHalfStep(obj.worldBuilding),
  };
}

export function normalizeSpoilers(raw: unknown): SpoilerSettings {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    wholeReview: Boolean(obj.wholeReview),
    overallThoughts: Boolean(obj.overallThoughts),
    liked: Boolean(obj.liked),
    disliked: Boolean(obj.disliked),
    favoriteMoment: Boolean(obj.favoriteMoment),
  };
}

export function deserializeGame(docId: string, data: DocumentData): GameEntry {
  const platform: GamePlatform = GAME_PLATFORMS.includes(data.platform)
    ? data.platform
    : 'PC';
  const status: GameStatus = GAME_STATUSES.includes(data.status)
    ? data.status
    : 'Completed';
  const replayValue: ReplayValue | '' = REPLAY_VALUES.includes(data.replayValue)
    ? data.replayValue
    : '';

  const ownerId = typeof data.ownerId === 'string' && data.ownerId ? data.ownerId : undefined;
  const createdByUid =
    typeof data.createdByUid === 'string' && data.createdByUid ? data.createdByUid : ownerId;
  const authorDisplayName =
    typeof data.authorDisplayName === 'string' && data.authorDisplayName.trim()
      ? sanitizePublicDisplayName(data.authorDisplayName, DEFAULT_OWNER_DISPLAY_NAME)
      : undefined;

  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    ownerId,
    createdByUid,
    authorDisplayName,
    slug: typeof data.slug === 'string' && data.slug ? data.slug : docId,
    title: typeof data.title === 'string' ? data.title : 'Untitled Game',
    coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl : '',
    bannerUrl: typeof data.bannerUrl === 'string' ? data.bannerUrl : '',
    platform,
    customPlatform: typeof data.customPlatform === 'string' ? data.customPlatform : '',
    genres: Array.isArray(data.genres) ? data.genres.filter((g): g is string => typeof g === 'string') : [],
    releaseYear:
      typeof data.releaseYear === 'number' && Number.isFinite(data.releaseYear)
        ? data.releaseYear
        : new Date().getFullYear(),
    status,
    rating: normalizeHalfStep(data.rating),
    hoursPlayed:
      typeof data.hoursPlayed === 'number' && Number.isFinite(data.hoursPlayed)
        ? data.hoursPlayed
        : null,
    dateStarted: typeof data.dateStarted === 'string' ? data.dateStarted : '',
    dateFinished: typeof data.dateFinished === 'string' ? data.dateFinished : '',
    liked: Array.isArray(data.liked) ? data.liked.filter((s): s is string => typeof s === 'string') : [],
    disliked: Array.isArray(data.disliked) ? data.disliked.filter((s): s is string => typeof s === 'string') : [],
    overallThoughts: typeof data.overallThoughts === 'string' ? data.overallThoughts : '',
    isFavorite: Boolean(data.isFavorite),
    developer: typeof data.developer === 'string' ? data.developer : '',
    franchise: typeof data.franchise === 'string' ? data.franchise : '',
    playthroughs:
      typeof data.playthroughs === 'number' && Number.isFinite(data.playthroughs)
        ? data.playthroughs
        : null,
    favoriteMoment: typeof data.favoriteMoment === 'string' ? data.favoriteMoment : '',
    personalTags: Array.isArray(data.personalTags)
      ? data.personalTags.filter((s): s is string => typeof s === 'string')
      : [],
    replayValue,
    screenshots: Array.isArray(data.screenshots)
      ? data.screenshots.filter((s): s is string => typeof s === 'string')
      : [],
    categoryRatings: normalizeCategoryRatings(data.categoryRatings),
    spoilers: normalizeSpoilers(data.spoilers),
    isSample: Boolean(data.isSample),
    createdAt: normalizeTimestamp(data.createdAt),
    updatedAt: normalizeTimestamp(data.updatedAt),
  };
}

interface PayloadOptions {
  authorDisplayName?: string;
  role?: UserRole;
  existingGame?: GameEntry;
}

/**
 * Sanitizes outgoing Firestore payload so it strictly obeys firebase-blueprint.json & firestore.rules.
 */
function buildFirestorePayload(
  id: string,
  slug: string,
  values: GameFormValues,
  isCreate: boolean,
  options: PayloadOptions = {}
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

  const payload: Record<string, unknown> = {
    slug: clampString(slug, BLUEPRINT_LIMITS.slugMaxLength) || 'game',
    title: clampString(values.title, BLUEPRINT_LIMITS.titleMaxLength) || 'Untitled Game',
    coverUrl: clampString(values.coverUrl, BLUEPRINT_LIMITS.urlMaxLength),
    bannerUrl: clampString(values.bannerUrl, BLUEPRINT_LIMITS.urlMaxLength),
    platform: GAME_PLATFORMS.includes(values.platform) ? values.platform : 'PC',
    customPlatform: clampString(values.customPlatform, BLUEPRINT_LIMITS.customPlatformMaxLength),
    genres: normalizeStringList(values.genres, BLUEPRINT_LIMITS.maxGenres, BLUEPRINT_LIMITS.bulletMaxLength),
    releaseYear: yearNum,
    status: GAME_STATUSES.includes(values.status) ? values.status : 'Completed',
    rating: normalizeHalfStep(values.rating),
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
    categoryRatings: normalizeCategoryRatings(values.categoryRatings),
    spoilers: normalizeSpoilers(values.spoilers),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      throw new Error('You must be signed in with a verified account to save games.');
    }
    const safeAuthor = sanitizePublicDisplayName(
      options.authorDisplayName || auth.currentUser?.displayName,
      DEFAULT_OWNER_DISPLAY_NAME
    ).slice(0, BLUEPRINT_LIMITS.authorDisplayNameMaxLength);

    payload.id = id;
    payload.ownerId = uid;
    payload.createdByUid = uid;
    payload.authorDisplayName = safeAuthor;
    payload.isSample = options.role === 'owner' ? Boolean(values.isSample) : false;
    payload.createdAt = serverTimestamp();
  } else {
    const uid = auth.currentUser?.uid;
    if (
      uid &&
      options.existingGame &&
      !options.existingGame.createdByUid &&
      options.existingGame.ownerId === uid
    ) {
      payload.createdByUid = uid;
    }
    // Only owner can change isSample or backfill legacy attribution fields on update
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

export function subscribeGames(
  onData: (games: GameEntry[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(collection(db, GAMES_COLLECTION), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => deserializeGame(d.id, d.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, GAMES_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeFeaturedSetting(
  onData: (featuredGameId: string) => void
): () => void {
  const ref = doc(db, SETTINGS_COLLECTION, FEATURED_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const val = snap.data().featuredGameId;
        onData(typeof val === 'string' ? val : '');
      } else {
        onData('');
      }
    },
    (error) => {
      console.warn('Could not read featured setting:', error.message);
      onData('');
    }
  );
}

async function commitWithTokenRetry<T>(operation: () => Promise<T>): Promise<T> {
  if (auth.currentUser) {
    await auth.currentUser.getIdToken();
  }
  try {
    return await operation();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: string }).code)
        : '';
    const msg = error instanceof Error ? error.message : String(error);
    const isPermissionDenied =
      code === 'permission-denied' ||
      msg.toLowerCase().includes('insufficient permissions') ||
      msg.includes('PERMISSION_DENIED');

    if (isPermissionDenied && auth.currentUser) {
      await auth.currentUser.getIdToken(true);
      return await operation();
    }
    throw error;
  }
}

export async function createGameDoc(
  id: string,
  slug: string,
  values: GameFormValues,
  options: { authorDisplayName: string; role: UserRole }
): Promise<void> {
  const path = `${GAMES_COLLECTION}/${id}`;
  const payload = buildFirestorePayload(id, slug, values, true, options);
  try {
    await commitWithTokenRetry(() => setDoc(doc(db, GAMES_COLLECTION, id), payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Atomically updates a game review AND records an immutable pre-edit snapshot in /gameRevisions.
 */
export async function updateGameDocWithRevision(
  existingGame: GameEntry,
  nextSlug: string,
  values: GameFormValues,
  options: { editorDisplayName: string; role: UserRole }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in with a verified account to update reviews.');
  }
  const path = `${GAMES_COLLECTION}/${existingGame.id}`;
  const updatePayload = buildFirestorePayload(existingGame.id, nextSlug, values, false, {
    role: options.role,
    existingGame,
  });
  const revisionId = generateRevisionId(existingGame.id);
  const safeEditorName = sanitizePublicDisplayName(
    options.editorDisplayName || auth.currentUser?.displayName,
    DEFAULT_OWNER_DISPLAY_NAME
  ).slice(0, BLUEPRINT_LIMITS.authorDisplayNameMaxLength);

  const safeReviewSlug = sanitizeSlugForRules(existingGame.slug, existingGame.title);
  const revisionPayload = {
    id: revisionId,
    reviewId: existingGame.id,
    reviewTitle: existingGame.title.slice(0, BLUEPRINT_LIMITS.titleMaxLength) || 'Untitled Game',
    reviewSlug: safeReviewSlug,
    action: 'update',
    editorUid: uid,
    editorDisplayName: safeEditorName,
    previousData: buildRevisionSnapshot(existingGame),
    revisedAt: serverTimestamp(),
  };

  try {
    await commitWithTokenRetry(async () => {
      const batch = writeBatch(db);
      batch.update(doc(db, GAMES_COLLECTION, existingGame.id), updatePayload);
      batch.set(doc(db, REVISIONS_COLLECTION, revisionId), revisionPayload);
      await batch.commit();
    });
  } catch (batchError) {
    // Isolate whether the failure was on /games or on /gameRevisions so edits are never blocked by audit-log issues
    try {
      await commitWithTokenRetry(() =>
        updateDoc(doc(db, GAMES_COLLECTION, existingGame.id), updatePayload)
      );
      try {
        await setDoc(doc(db, REVISIONS_COLLECTION, revisionId), revisionPayload);
      } catch (revErr) {
        console.warn('Review updated, but revision snapshot could not be recorded:', revErr);
      }
    } catch (directError) {
      handleFirestoreError(directError || batchError, OperationType.UPDATE, path);
    }
  }
}

/**
 * Atomically deletes a game review AND preserves an immutable pre-delete snapshot in /gameRevisions.
 */
export async function deleteGameDocWithRevision(
  existingGame: GameEntry,
  options: { editorDisplayName: string }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in with a verified account to delete reviews.');
  }
  const path = `${GAMES_COLLECTION}/${existingGame.id}`;
  const revisionId = generateRevisionId(existingGame.id);
  const safeEditorName = sanitizePublicDisplayName(
    options.editorDisplayName || auth.currentUser?.displayName,
    DEFAULT_OWNER_DISPLAY_NAME
  ).slice(0, BLUEPRINT_LIMITS.authorDisplayNameMaxLength);

  const safeReviewSlug = sanitizeSlugForRules(existingGame.slug, existingGame.title);
  const revisionPayload = {
    id: revisionId,
    reviewId: existingGame.id,
    reviewTitle: existingGame.title.slice(0, BLUEPRINT_LIMITS.titleMaxLength) || 'Untitled Game',
    reviewSlug: safeReviewSlug,
    action: 'delete',
    editorUid: uid,
    editorDisplayName: safeEditorName,
    previousData: buildRevisionSnapshot(existingGame),
    revisedAt: serverTimestamp(),
  };

  try {
    await commitWithTokenRetry(async () => {
      const batch = writeBatch(db);
      batch.set(doc(db, REVISIONS_COLLECTION, revisionId), revisionPayload);
      batch.delete(doc(db, GAMES_COLLECTION, existingGame.id));
      await batch.commit();
    });
  } catch (batchError) {
    try {
      await commitWithTokenRetry(() => deleteDoc(doc(db, GAMES_COLLECTION, existingGame.id)));
    } catch (directError) {
      handleFirestoreError(directError || batchError, OperationType.DELETE, path);
    }
  }
}

export async function deleteAllSampleGameDocs(sampleIds: string[]): Promise<void> {
  if (sampleIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of sampleIds) {
      batch.delete(doc(db, GAMES_COLLECTION, id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, GAMES_COLLECTION);
  }
}

export async function seedSampleGamesToFirestore(ownerDisplayName: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const sample of SAMPLE_GAMES) {
      const payload = buildFirestorePayload(sample.id, sample.slug, sample, true, {
        authorDisplayName: ownerDisplayName,
        role: 'owner',
      });
      batch.set(doc(db, GAMES_COLLECTION, sample.id), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, GAMES_COLLECTION);
  }
}

export async function saveFeaturedGameId(featuredGameId: string): Promise<void> {
  const path = `${SETTINGS_COLLECTION}/${FEATURED_DOC_ID}`;
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in with a verified account to update site settings.');
  }
  try {
    await commitWithTokenRetry(() =>
      setDoc(doc(db, SETTINGS_COLLECTION, FEATURED_DOC_ID), {
        featuredGameId: clampString(featuredGameId, BLUEPRINT_LIMITS.idMaxLength),
        ownerId: uid,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function batchImportGames(
  items: { id: string; slug: string; values: GameFormValues; mode: 'create' | 'update' }[],
  authorDisplayName: string,
  role: UserRole = 'owner'
): Promise<void> {
  if (items.length === 0) return;
  try {
    const chunkSize = 400;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      await commitWithTokenRetry(async () => {
        const batch = writeBatch(db);
        for (const item of chunk) {
          const ref = doc(db, GAMES_COLLECTION, item.id);
          if (item.mode === 'update') {
            batch.update(
              ref,
              buildFirestorePayload(item.id, item.slug, item.values, false, {
                role,
              })
            );
          } else {
            batch.set(
              ref,
              buildFirestorePayload(item.id, item.slug, item.values, true, {
                authorDisplayName,
                role,
              })
            );
          }
        }
        await batch.commit();
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, GAMES_COLLECTION);
  }
}
