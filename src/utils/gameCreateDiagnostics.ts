import { BLUEPRINT_LIMITS, GAME_PLATFORMS, GAME_STATUSES, REPLAY_VALUES } from '../types/game';
import { normalizeEmail } from './contributorHelpers';

export const GAME_REQUIRED_FIELDS = [
  'id',
  'ownerId',
  'slug',
  'title',
  'coverUrl',
  'platform',
  'genres',
  'releaseYear',
  'status',
  'liked',
  'disliked',
  'overallThoughts',
  'isFavorite',
  'isSample',
  'createdAt',
  'updatedAt',
] as const;

export const GAME_ALLOWED_FIELDS = [
  'id',
  'ownerId',
  'createdByUid',
  'authorDisplayName',
  'slug',
  'title',
  'coverUrl',
  'bannerUrl',
  'platform',
  'customPlatform',
  'genres',
  'releaseYear',
  'status',
  'rating',
  'hoursPlayed',
  'dateStarted',
  'dateFinished',
  'liked',
  'disliked',
  'overallThoughts',
  'isFavorite',
  'developer',
  'franchise',
  'playthroughs',
  'favoriteMoment',
  'personalTags',
  'replayValue',
  'screenshots',
  'categoryRatings',
  'spoilers',
  'isSample',
  'createdAt',
  'updatedAt',
] as const;

const CATEGORY_RATING_KEYS = new Set([
  'story',
  'gameplay',
  'graphics',
  'soundtrack',
  'worldBuilding',
]);

const SPOILER_KEYS = new Set([
  'wholeReview',
  'overallThoughts',
  'liked',
  'disliked',
  'favoriteMoment',
]);

export interface DiagnosticCheckItem {
  condition: string;
  passed: boolean;
  details: string;
}

export interface DiagnosticAuthInput {
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  ownerEmail: string;
  contributorStatus?: 'active' | 'revoked' | 'missing' | 'unknown' | 'owner';
  contributorUid?: string | null;
}

export interface DiagnosticReport {
  valid: boolean;
  documentId: string;
  projectId: string;
  databaseId: string;
  normalizedEmail: string;
  contributorDocPath: string;
  payloadFieldNames: string[];
  requiredFieldTypes: Record<string, string>;
  checks: DiagnosticCheckItem[];
  failingConditions: DiagnosticCheckItem[];
}

export function describeValueType(val: unknown): string {
  if (val === null) return 'null';
  if (val === undefined) return 'undefined';
  if (Array.isArray(val)) return `array(${val.length})`;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (obj._methodName === 'serverTimestamp' || typeof obj.isEqual === 'function') {
      return 'firestore.FieldValue(serverTimestamp)';
    }
    return 'map/object';
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? 'number' : 'number(non-finite)';
  }
  return typeof val;
}

export function isServerTimestampLike(val: unknown): boolean {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const rec = val as Record<string, unknown>;
  // Modular Firestore FieldValue sentinel exposes _methodName === 'serverTimestamp'
  // and/or .isEqual(), while unit tests may inject a plain marker object/symbol wrapper.
  return rec._methodName === 'serverTimestamp' || typeof rec.isEqual === 'function' || rec.__serverTimestamp === true;
}

function isPlainMap(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Mirrors every condition enforced by `firestore.rules` (`isValidGame()` + `match /games/{gameId} allow create`)
 * for development-only diagnostics. Never replaces server-side Firestore rules.
 */
export function validateGameCreatePayloadAgainstRules(params: {
  gameId: string;
  payload: Record<string, unknown>;
  auth: DiagnosticAuthInput;
  projectId: string;
  databaseId: string;
}): DiagnosticReport {
  const { gameId, payload, auth, projectId, databaseId } = params;
  const checks: DiagnosticCheckItem[] = [];
  const push = (condition: string, passed: boolean, details: string) => {
    checks.push({ condition, passed, details });
  };

  const normalizedEmail = normalizeEmail(auth.email);
  const normalizedOwner = normalizeEmail(auth.ownerEmail);
  const isOwnerEmail = Boolean(normalizedEmail && normalizedEmail === normalizedOwner);
  const contributorDocPath = normalizedEmail ? `contributors/${normalizedEmail}` : 'contributors/<missing-email>';

  // Auth & contributor gate checks
  push('auth.signedIn', Boolean(auth.uid), auth.uid ? `uid=${auth.uid}` : 'No signed-in Firebase UID');
  push(
    'auth.emailVerified',
    auth.emailVerified === true,
    `email_verified=${String(auth.emailVerified)}`
  );
  push(
    'auth.emailLength',
    typeof auth.email === 'string' && auth.email.length >= 5 && auth.email.length <= 128,
    `email="${auth.email ?? ''}" (len=${auth.email?.length ?? 0})`
  );

  if (isOwnerEmail) {
    push('auth.roleLookup', true, `Verified owner email matches ${normalizedOwner}`);
  } else {
    const contribOk = auth.contributorStatus === 'active';
    push(
      'auth.contributorActive',
      contribOk,
      `path=${contributorDocPath}, status=${auth.contributorStatus ?? 'unknown'}${
        auth.contributorUid ? `, docUid=${auth.contributorUid}` : ''
      }`
    );
  }

  // Document ID validity
  const idValid =
    typeof gameId === 'string' &&
    gameId.length >= 1 &&
    gameId.length <= BLUEPRINT_LIMITS.idMaxLength &&
    BLUEPRINT_LIMITS.idPattern.test(gameId);
  push('doc.isValidId(gameId)', idValid, `gameId="${gameId}" (len=${gameId.length})`);

  // Required and allowed keys
  const keys = Object.keys(payload);
  const missingRequired = GAME_REQUIRED_FIELDS.filter((k) => !(k in payload));
  const allowedSet = new Set<string>(GAME_ALLOWED_FIELDS);
  const disallowedKeys = keys.filter((k) => !allowedSet.has(k));

  push(
    'isValidGame.requiredFields',
    missingRequired.length === 0,
    missingRequired.length === 0 ? 'All 16 required keys present' : `Missing: ${missingRequired.join(', ')}`
  );
  push(
    'isValidGame.allowedFields',
    disallowedKeys.length === 0,
    disallowedKeys.length === 0 ? 'All keys within 33 allowed fields' : `Unexpected keys: ${disallowedKeys.join(', ')}`
  );

  // Field-by-field validation matching firestore.rules `isValidGame()` + `allow create`
  push('isValidGame.idMatchesDocId', payload.id === gameId, `data.id="${String(payload.id)}"`);

  const ownerIdValid =
    typeof payload.ownerId === 'string' &&
    payload.ownerId.length >= 1 &&
    payload.ownerId.length <= 128 &&
    Boolean(auth.uid) &&
    payload.ownerId === auth.uid;
  push(
    'allowCreate.ownerIdMatchesAuthUid',
    ownerIdValid,
    `ownerId="${String(payload.ownerId)}" vs auth.uid="${String(auth.uid)}"`
  );

  const createdByValid =
    'createdByUid' in payload &&
    typeof payload.createdByUid === 'string' &&
    payload.createdByUid.length >= 1 &&
    payload.createdByUid.length <= 128 &&
    Boolean(auth.uid) &&
    payload.createdByUid === auth.uid;
  push(
    'allowCreate.createdByUidMatchesAuthUid',
    createdByValid,
    `createdByUid="${String(payload.createdByUid)}" vs auth.uid="${String(auth.uid)}"`
  );

  const authorValid =
    !('authorDisplayName' in payload) ||
    payload.authorDisplayName === null ||
    (typeof payload.authorDisplayName === 'string' &&
      payload.authorDisplayName.length <= 80 &&
      !payload.authorDisplayName.includes('@'));
  push(
    'isValidGame.authorDisplayName',
    authorValid,
    `authorDisplayName="${String(payload.authorDisplayName)}"`
  );

  const slugValid =
    typeof payload.slug === 'string' &&
    payload.slug.length >= 1 &&
    payload.slug.length <= BLUEPRINT_LIMITS.slugMaxLength &&
    BLUEPRINT_LIMITS.slugPattern.test(payload.slug);
  push('isValidGame.slug', slugValid, `slug="${String(payload.slug)}"`);

  const titleValid =
    typeof payload.title === 'string' &&
    payload.title.length >= 1 &&
    payload.title.length <= BLUEPRINT_LIMITS.titleMaxLength;
  push('isValidGame.title', titleValid, `len=${typeof payload.title === 'string' ? payload.title.length : 'non-string'}`);

  const coverValid =
    typeof payload.coverUrl === 'string' && payload.coverUrl.length <= BLUEPRINT_LIMITS.urlMaxLength;
  push('isValidGame.coverUrl', coverValid, `type=${typeof payload.coverUrl}, len=${typeof payload.coverUrl === 'string' ? payload.coverUrl.length : 'n/a'}`);

  const bannerValid =
    !('bannerUrl' in payload) ||
    payload.bannerUrl === null ||
    (typeof payload.bannerUrl === 'string' && payload.bannerUrl.length <= BLUEPRINT_LIMITS.urlMaxLength);
  push('isValidGame.bannerUrl', bannerValid, `type=${describeValueType(payload.bannerUrl)}`);

  const platformValid = GAME_PLATFORMS.includes(payload.platform as (typeof GAME_PLATFORMS)[number]);
  push('isValidGame.platform', platformValid, `platform="${String(payload.platform)}"`);

  const customPlatformValid =
    !('customPlatform' in payload) ||
    payload.customPlatform === null ||
    (typeof payload.customPlatform === 'string' && payload.customPlatform.length <= 60);
  push('isValidGame.customPlatform', customPlatformValid, `customPlatform="${String(payload.customPlatform)}"`);

  const checkStringList = (
    name: string,
    val: unknown,
    maxLen: number,
    maxItemLen: number,
    optional: boolean
  ) => {
    if (optional && (val === undefined || val === null)) {
      push(`isValidGame.${name}`, true, 'optional/null');
      return;
    }
    const ok =
      Array.isArray(val) &&
      val.length <= maxLen &&
      (val.length === 0 || (typeof val[0] === 'string' && val[0].length <= maxItemLen)) &&
      val.every((item) => typeof item === 'string' && item.length <= maxItemLen);
    push(
      `isValidGame.${name}`,
      ok,
      Array.isArray(val) ? `array(${val.length}/${maxLen})` : `invalid type=${describeValueType(val)}`
    );
  };

  checkStringList('genres', payload.genres, 10, 500, false);

  const releaseYearValid =
    typeof payload.releaseYear === 'number' &&
    Number.isFinite(payload.releaseYear) &&
    payload.releaseYear >= 1970 &&
    payload.releaseYear <= 2035;
  push('isValidGame.releaseYear', releaseYearValid, `value=${String(payload.releaseYear)} (${typeof payload.releaseYear})`);

  const statusValid = GAME_STATUSES.includes(payload.status as (typeof GAME_STATUSES)[number]);
  push('isValidGame.status', statusValid, `status="${String(payload.status)}"`);

  const ratingValid =
    !('rating' in payload) ||
    payload.rating === null ||
    (typeof payload.rating === 'number' && Number.isFinite(payload.rating) && payload.rating >= 0 && payload.rating <= 10);
  push('isValidGame.rating', ratingValid, `rating=${String(payload.rating)}`);

  const hoursValid =
    !('hoursPlayed' in payload) ||
    payload.hoursPlayed === null ||
    (typeof payload.hoursPlayed === 'number' &&
      Number.isFinite(payload.hoursPlayed) &&
      payload.hoursPlayed >= 0 &&
      payload.hoursPlayed <= 100000);
  push('isValidGame.hoursPlayed', hoursValid, `hoursPlayed=${String(payload.hoursPlayed)}`);

  const dateStartedValid =
    !('dateStarted' in payload) ||
    payload.dateStarted === null ||
    (typeof payload.dateStarted === 'string' && payload.dateStarted.length <= 20);
  push('isValidGame.dateStarted', dateStartedValid, `dateStarted="${String(payload.dateStarted)}"`);

  const dateFinishedValid =
    !('dateFinished' in payload) ||
    payload.dateFinished === null ||
    (typeof payload.dateFinished === 'string' && payload.dateFinished.length <= 20);
  push('isValidGame.dateFinished', dateFinishedValid, `dateFinished="${String(payload.dateFinished)}"`);

  checkStringList('liked', payload.liked, 15, 500, false);
  checkStringList('disliked', payload.disliked, 15, 500, false);

  const thoughtsValid = typeof payload.overallThoughts === 'string' && payload.overallThoughts.length <= 4000;
  push('isValidGame.overallThoughts', thoughtsValid, `len=${typeof payload.overallThoughts === 'string' ? payload.overallThoughts.length : 'non-string'}`);

  push('isValidGame.isFavorite', typeof payload.isFavorite === 'boolean', `${String(payload.isFavorite)} (${typeof payload.isFavorite})`);

  const devValid =
    !('developer' in payload) ||
    payload.developer === null ||
    (typeof payload.developer === 'string' && payload.developer.length <= 120);
  push('isValidGame.developer', devValid, `type=${describeValueType(payload.developer)}`);

  const franchiseValid =
    !('franchise' in payload) ||
    payload.franchise === null ||
    (typeof payload.franchise === 'string' && payload.franchise.length <= 120);
  push('isValidGame.franchise', franchiseValid, `type=${describeValueType(payload.franchise)}`);

  const playthroughsValid =
    !('playthroughs' in payload) ||
    payload.playthroughs === null ||
    (typeof payload.playthroughs === 'number' &&
      Number.isFinite(payload.playthroughs) &&
      payload.playthroughs >= 0 &&
      payload.playthroughs <= 100);
  push('isValidGame.playthroughs', playthroughsValid, `playthroughs=${String(payload.playthroughs)}`);

  const favMomentValid =
    !('favoriteMoment' in payload) ||
    payload.favoriteMoment === null ||
    (typeof payload.favoriteMoment === 'string' && payload.favoriteMoment.length <= 2000);
  push('isValidGame.favoriteMoment', favMomentValid, `type=${describeValueType(payload.favoriteMoment)}`);

  checkStringList('personalTags', payload.personalTags, 15, 500, true);

  const replayValid =
    !('replayValue' in payload) ||
    payload.replayValue === null ||
    payload.replayValue === '' ||
    REPLAY_VALUES.includes(payload.replayValue as (typeof REPLAY_VALUES)[number]);
  push('isValidGame.replayValue', replayValid, `replayValue="${String(payload.replayValue)}"`);

  checkStringList('screenshots', payload.screenshots, 5, 2000, true);

  const catValid =
    !('categoryRatings' in payload) ||
    payload.categoryRatings === null ||
    (isPlainMap(payload.categoryRatings) &&
      Object.keys(payload.categoryRatings).every((k) => CATEGORY_RATING_KEYS.has(k)));
  push('isValidGame.categoryRatings', catValid, `type=${describeValueType(payload.categoryRatings)}`);

  const spoilersValid =
    !('spoilers' in payload) ||
    payload.spoilers === null ||
    (isPlainMap(payload.spoilers) &&
      Object.keys(payload.spoilers).every((k) => SPOILER_KEYS.has(k)));
  push('isValidGame.spoilers', spoilersValid, `type=${describeValueType(payload.spoilers)}`);

  push('isValidGame.isSample', typeof payload.isSample === 'boolean', `${String(payload.isSample)} (${typeof payload.isSample})`);

  const createdAtOk = isServerTimestampLike(payload.createdAt);
  const updatedAtOk = isServerTimestampLike(payload.updatedAt);
  push('allowCreate.createdAtServerTimestamp', createdAtOk, describeValueType(payload.createdAt));
  push('allowCreate.updatedAtServerTimestamp', updatedAtOk, describeValueType(payload.updatedAt));

  const requiredFieldTypes: Record<string, string> = {};
  for (const reqKey of GAME_REQUIRED_FIELDS) {
    requiredFieldTypes[reqKey] = describeValueType(payload[reqKey]);
  }

  const failingConditions = checks.filter((c) => !c.passed);

  return {
    valid: failingConditions.length === 0,
    documentId: gameId,
    projectId,
    databaseId,
    normalizedEmail,
    contributorDocPath,
    payloadFieldNames: keys,
    requiredFieldTypes,
    checks,
    failingConditions,
  };
}
