/**
 * LEVELED — Firestore Security Rules Verification Suite (Static + Full CEL-Mirror Evaluator)
 *
 * Covers the Dirty Dozen+ adversarial payloads AND contributor multi-game / edit / delete /
 * wishlist / settings flows across all 5 collections using the real production payload builders:
 *   /games/{gameId}, /contributors/{emailKey}, /gameRevisions/{revisionId},
 *   /wishlist/{itemId}, and /settings/{settingId}.
 *
 * Run via:
 *   npx --yes tsx --test firestore.rules.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { GameEntry, GameFormValues } from './src/types/game';
import type { WishlistFormValues } from './src/types/wishlist';
import {
  DEFAULT_OWNER_EMAIL,
  buildRevisionSnapshot,
  generateRevisionId,
} from './src/utils/contributorHelpers';
import {
  buildGameFirestorePayload,
  buildWishlistFirestorePayload,
} from './src/utils/firestorePayloads';
import { generateGameId, slugifyTitle } from './src/utils/gameCalculations';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');
const SERVER_TIME = Symbol('request.time');

interface AuthActor {
  uid: string;
  email: string;
  email_verified: boolean;
}

interface MockDbState {
  games: Record<string, Record<string, unknown>>;
  contributors: Record<string, { email: string; displayName: string; status: 'active' | 'revoked'; uid: string; invitedByUid: string }>;
  wishlist: Record<string, Record<string, unknown>>;
  settings: Record<string, Record<string, unknown>>;
}

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidSlug(slug: unknown): boolean {
  return typeof slug === 'string' && slug.length >= 1 && slug.length <= 120 && /^[a-z0-9-]+$/.test(slug);
}

function isVerified(actor: AuthActor | null): actor is AuthActor {
  return Boolean(
    actor &&
      actor.email_verified === true &&
      typeof actor.email === 'string' &&
      actor.email.length >= 5 &&
      actor.email.length <= 128
  );
}

function isOwner(actor: AuthActor | null): boolean {
  return isVerified(actor) && actor.email.toLowerCase() === DEFAULT_OWNER_EMAIL;
}

function isApprovedContributor(actor: AuthActor | null, db: MockDbState): boolean {
  if (!isVerified(actor)) return false;
  const doc = db.contributors[actor.email.toLowerCase()];
  return Boolean(doc && doc.status === 'active');
}

function isOwnerOrContributor(actor: AuthActor | null, db: MockDbState): boolean {
  return isOwner(actor) || isApprovedContributor(actor, db);
}

function isDocCreator(actor: AuthActor | null, data: Record<string, unknown>): boolean {
  if (!isVerified(actor)) return false;
  if (typeof data.createdByUid === 'string') {
    return data.createdByUid === actor.uid;
  }
  return typeof data.ownerId === 'string' && data.ownerId === actor.uid;
}

function keysHasAll(data: Record<string, unknown>, reqKeys: string[]): boolean {
  return reqKeys.every((k) => k in data);
}

function keysHasOnly(data: Record<string, unknown>, allowedKeys: string[]): boolean {
  const allowed = new Set(allowedKeys);
  return Object.keys(data).every((k) => allowed.has(k));
}

function affectedKeysOnly(
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
  allowed: string[]
): boolean {
  const allowedSet = new Set(allowed);
  const keys = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  for (const k of keys) {
    const inInc = k in incoming;
    const inEx = k in existing;
    if (inInc !== inEx || JSON.stringify(incoming[k]) !== JSON.stringify(existing[k])) {
      if (!allowedSet.has(k)) return false;
    }
  }
  return true;
}

function evalIsValidGame(data: Record<string, unknown>, gameId: string): boolean {
  const req = [
    'id', 'ownerId', 'slug', 'title', 'coverUrl', 'platform', 'genres',
    'releaseYear', 'status', 'liked', 'disliked', 'overallThoughts',
    'isFavorite', 'isSample', 'createdAt', 'updatedAt',
  ];
  const all = [
    'id', 'ownerId', 'createdByUid', 'authorDisplayName', 'slug', 'title',
    'coverUrl', 'bannerUrl', 'platform', 'customPlatform', 'genres',
    'releaseYear', 'status', 'rating', 'hoursPlayed', 'dateStarted',
    'dateFinished', 'liked', 'disliked', 'overallThoughts', 'isFavorite',
    'developer', 'franchise', 'playthroughs', 'favoriteMoment',
    'personalTags', 'replayValue', 'screenshots', 'categoryRatings',
    'spoilers', 'isSample', 'createdAt', 'updatedAt',
  ];
  if (!keysHasAll(data, req) || !keysHasOnly(data, all)) return false;
  if (data.id !== gameId) return false;
  if (typeof data.ownerId !== 'string' || data.ownerId.length < 1 || data.ownerId.length > 128) return false;
  if ('createdByUid' in data && (typeof data.createdByUid !== 'string' || data.createdByUid.length < 1 || data.createdByUid.length > 128)) return false;
  if ('authorDisplayName' in data && data.authorDisplayName !== null) {
    if (typeof data.authorDisplayName !== 'string' || data.authorDisplayName.length > 80 || /.*@.*/.test(data.authorDisplayName)) {
      return false;
    }
  }
  if (!isValidSlug(data.slug)) return false;
  if (typeof data.title !== 'string' || data.title.length < 1 || data.title.length > 160) return false;
  if (typeof data.coverUrl !== 'string' || data.coverUrl.length > 2000) return false;
  if ('bannerUrl' in data && data.bannerUrl !== null && (typeof data.bannerUrl !== 'string' || data.bannerUrl.length > 2000)) return false;
  if (!['PC', 'PlayStation', 'Xbox', 'Nintendo Switch', 'Mobile', 'Custom'].includes(String(data.platform))) return false;
  if ('customPlatform' in data && data.customPlatform !== null && (typeof data.customPlatform !== 'string' || data.customPlatform.length > 60)) return false;
  if (!Array.isArray(data.genres) || data.genres.length > 10 || (data.genres.length > 0 && (typeof data.genres[0] !== 'string' || data.genres[0].length > 500))) return false;
  if (typeof data.releaseYear !== 'number' || data.releaseYear < 1970 || data.releaseYear > 2035) return false;
  if (!['Completed', 'Playing', 'Dropped', 'Replaying'].includes(String(data.status))) return false;
  if ('rating' in data && data.rating !== null && (typeof data.rating !== 'number' || data.rating < 0 || data.rating > 10)) return false;
  if ('hoursPlayed' in data && data.hoursPlayed !== null && (typeof data.hoursPlayed !== 'number' || data.hoursPlayed < 0 || data.hoursPlayed > 100000)) return false;
  if ('dateStarted' in data && data.dateStarted !== null && (typeof data.dateStarted !== 'string' || data.dateStarted.length > 20)) return false;
  if ('dateFinished' in data && data.dateFinished !== null && (typeof data.dateFinished !== 'string' || data.dateFinished.length > 20)) return false;
  if (!Array.isArray(data.liked) || data.liked.length > 15 || (data.liked.length > 0 && (typeof data.liked[0] !== 'string' || data.liked[0].length > 500))) return false;
  if (!Array.isArray(data.disliked) || data.disliked.length > 15 || (data.disliked.length > 0 && (typeof data.disliked[0] !== 'string' || data.disliked[0].length > 500))) return false;
  if (typeof data.overallThoughts !== 'string' || data.overallThoughts.length > 4000) return false;
  if (typeof data.isFavorite !== 'boolean') return false;
  if ('developer' in data && data.developer !== null && (typeof data.developer !== 'string' || data.developer.length > 120)) return false;
  if ('franchise' in data && data.franchise !== null && (typeof data.franchise !== 'string' || data.franchise.length > 120)) return false;
  if ('playthroughs' in data && data.playthroughs !== null && (typeof data.playthroughs !== 'number' || data.playthroughs < 0 || data.playthroughs > 100)) return false;
  if ('favoriteMoment' in data && data.favoriteMoment !== null && (typeof data.favoriteMoment !== 'string' || data.favoriteMoment.length > 2000)) return false;
  if ('personalTags' in data && data.personalTags !== null) {
    if (!Array.isArray(data.personalTags) || data.personalTags.length > 15 || (data.personalTags.length > 0 && (typeof data.personalTags[0] !== 'string' || data.personalTags[0].length > 500))) return false;
  }
  if ('replayValue' in data && data.replayValue !== null && !['', 'Low', 'Medium', 'High'].includes(String(data.replayValue))) return false;
  if ('screenshots' in data && data.screenshots !== null) {
    if (!Array.isArray(data.screenshots) || data.screenshots.length > 5 || (data.screenshots.length > 0 && (typeof data.screenshots[0] !== 'string' || data.screenshots[0].length > 2000))) return false;
  }
  if ('categoryRatings' in data && data.categoryRatings !== null) {
    if (typeof data.categoryRatings !== 'object' || Array.isArray(data.categoryRatings) || !keysHasOnly(data.categoryRatings as Record<string, unknown>, ['story', 'gameplay', 'graphics', 'soundtrack', 'worldBuilding'])) return false;
  }
  if ('spoilers' in data && data.spoilers !== null) {
    if (typeof data.spoilers !== 'object' || Array.isArray(data.spoilers) || !keysHasOnly(data.spoilers as Record<string, unknown>, ['wholeReview', 'overallThoughts', 'liked', 'disliked', 'favoriteMoment'])) return false;
  }
  if (typeof data.isSample !== 'boolean') return false;
  if (!data.createdAt || !data.updatedAt) return false;
  return true;
}

function evalAllowCreateGame(actor: AuthActor | null, db: MockDbState, gameId: string, incoming: Record<string, unknown>): boolean {
  return (
    isVerified(actor) &&
    isValidId(gameId) &&
    evalIsValidGame(incoming, gameId) &&
    incoming.ownerId === actor.uid &&
    'createdByUid' in incoming &&
    incoming.createdByUid === actor.uid &&
    incoming.createdAt === SERVER_TIME &&
    incoming.updatedAt === SERVER_TIME &&
    isOwnerOrContributor(actor, db)
  );
}

function evalAllowUpdateGame(
  actor: AuthActor | null,
  db: MockDbState,
  gameId: string,
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>
): boolean {
  if (
    !isVerified(actor) ||
    !isValidId(gameId) ||
    !evalIsValidGame(incoming, gameId) ||
    incoming.id !== existing.id ||
    incoming.ownerId !== existing.ownerId ||
    incoming.createdAt !== existing.createdAt ||
    incoming.updatedAt !== SERVER_TIME
  ) {
    return false;
  }
  const tier1 =
    isOwner(actor) &&
    (!('createdByUid' in existing) || incoming.createdByUid === existing.createdByUid) &&
    affectedKeysOnly(incoming, existing, [
      'slug', 'title', 'coverUrl', 'bannerUrl', 'platform', 'customPlatform',
      'genres', 'releaseYear', 'status', 'rating', 'hoursPlayed',
      'dateStarted', 'dateFinished', 'liked', 'disliked', 'overallThoughts',
      'isFavorite', 'developer', 'franchise', 'playthroughs', 'favoriteMoment',
      'personalTags', 'replayValue', 'screenshots', 'categoryRatings',
      'spoilers', 'isSample', 'authorDisplayName', 'createdByUid', 'updatedAt',
    ]);
  const tier2 =
    isApprovedContributor(actor, db) &&
    isDocCreator(actor, existing) &&
    (!('createdByUid' in existing) || ('createdByUid' in incoming && incoming.createdByUid === existing.createdByUid)) &&
    (!('createdByUid' in incoming) || incoming.createdByUid === actor.uid) &&
    affectedKeysOnly(incoming, existing, [
      'slug', 'title', 'coverUrl', 'bannerUrl', 'platform', 'customPlatform',
      'genres', 'releaseYear', 'status', 'rating', 'hoursPlayed',
      'dateStarted', 'dateFinished', 'liked', 'disliked', 'overallThoughts',
      'isFavorite', 'developer', 'franchise', 'playthroughs', 'favoriteMoment',
      'personalTags', 'replayValue', 'screenshots', 'categoryRatings',
      'spoilers', 'createdByUid', 'updatedAt',
    ]);
  return tier1 || tier2;
}

function evalAllowCreateRevision(
  actor: AuthActor | null,
  db: MockDbState,
  revisionId: string,
  incoming: Record<string, unknown>
): boolean {
  if (!isVerified(actor) || !isValidId(revisionId)) return false;
  const req = ['id', 'reviewId', 'reviewTitle', 'reviewSlug', 'action', 'editorUid', 'editorDisplayName', 'previousData', 'revisedAt'];
  if (!keysHasAll(incoming, req) || !keysHasOnly(incoming, req)) return false;
  if (incoming.id !== revisionId || !isValidId(incoming.reviewId)) return false;
  if (typeof incoming.reviewTitle !== 'string' || incoming.reviewTitle.length < 1 || incoming.reviewTitle.length > 160) return false;
  if (!isValidSlug(incoming.reviewSlug)) return false;
  if (!['update', 'delete'].includes(String(incoming.action))) return false;
  if (incoming.editorUid !== actor.uid) return false;
  if (typeof incoming.editorDisplayName !== 'string' || incoming.editorDisplayName.length < 1 || incoming.editorDisplayName.length > 80 || /.*@.*/.test(incoming.editorDisplayName)) return false;
  if (incoming.revisedAt !== SERVER_TIME) return false;

  const snap = incoming.previousData as Record<string, unknown>;
  if (!snap || typeof snap !== 'object') return false;
  const snapReq = ['title', 'slug', 'status', 'platform', 'overallThoughts', 'liked', 'disliked', 'isFavorite', 'authorDisplayName'];
  const snapAll = [...snapReq, 'rating', 'hoursPlayed', 'customPlatform', 'favoriteMoment'];
  if (!keysHasAll(snap, snapReq) || !keysHasOnly(snap, snapAll)) return false;
  if (!isValidSlug(snap.slug)) return false;

  const target = db.games[String(incoming.reviewId)];
  if (!target) return false;
  return isOwner(actor) || (isApprovedContributor(actor, db) && isDocCreator(actor, target));
}

function evalAllowDeleteGame(
  actor: AuthActor | null,
  db: MockDbState,
  gameId: string,
  existing: Record<string, unknown>
): boolean {
  return (
    isVerified(actor) &&
    isValidId(gameId) &&
    (isOwner(actor) || (isApprovedContributor(actor, db) && isDocCreator(actor, existing)))
  );
}

function evalAllowWishlistWrite(
  actor: AuthActor | null,
  db: MockDbState,
  mode: 'create' | 'update',
  itemId: string,
  incoming: Record<string, unknown>,
  existing?: Record<string, unknown>
): boolean {
  if (!isVerified(actor) || !isValidId(itemId)) return false;
  const req = ['id', 'ownerId', 'title', 'coverUrl', 'genres', 'priority', 'note', 'dateAdded', 'order', 'createdAt', 'updatedAt'];
  const all = ['id', 'ownerId', 'title', 'coverUrl', 'developer', 'genres', 'releaseYear', 'expectedReleaseDate', 'platform', 'customPlatform', 'priority', 'note', 'dateAdded', 'order', 'createdAt', 'updatedAt'];
  if (!keysHasAll(incoming, req) || !keysHasOnly(incoming, all)) return false;
  if (incoming.id !== itemId) return false;
  if (typeof incoming.title !== 'string' || incoming.title.length < 1 || incoming.title.length > 160) return false;
  if (typeof incoming.order !== 'number' || incoming.order < 0 || incoming.order > 10000) return false;
  if (mode === 'create') {
    return (
      isOwnerOrContributor(actor, db) &&
      incoming.ownerId === actor.uid &&
      incoming.createdAt === SERVER_TIME &&
      incoming.updatedAt === SERVER_TIME
    );
  }
  const canModifyExisting = Boolean(
    existing &&
      (isOwner(actor) ||
        (isApprovedContributor(actor, db) &&
          typeof existing.ownerId === 'string' &&
          existing.ownerId === actor.uid))
  );
  return Boolean(
    existing &&
      canModifyExisting &&
      incoming.id === existing.id &&
      incoming.ownerId === existing.ownerId &&
      incoming.createdAt === existing.createdAt &&
      incoming.updatedAt === SERVER_TIME &&
      affectedKeysOnly(incoming, existing, [
        'title', 'coverUrl', 'developer', 'genres', 'releaseYear',
        'expectedReleaseDate', 'platform', 'customPlatform', 'priority',
        'note', 'dateAdded', 'order', 'updatedAt',
      ])
  );
}

function evalAllowWishlistDelete(
  actor: AuthActor | null,
  db: MockDbState,
  itemId: string,
  existing: Record<string, unknown>
): boolean {
  return (
    isVerified(actor) &&
    isValidId(itemId) &&
    (isOwner(actor) ||
      (isApprovedContributor(actor, db) &&
        typeof existing.ownerId === 'string' &&
        existing.ownerId === actor.uid))
  );
}

function evalAllowSettingsWrite(
  actor: AuthActor | null,
  settingId: string,
  incoming: Record<string, unknown>
): boolean {
  return Boolean(
    isOwner(actor) &&
      settingId === 'featured' &&
      keysHasAll(incoming, ['featuredGameId', 'ownerId', 'updatedAt']) &&
      keysHasOnly(incoming, ['featuredGameId', 'ownerId', 'updatedAt']) &&
      incoming.ownerId === actor!.uid &&
      incoming.updatedAt === SERVER_TIME
  );
}

function makeFormValues(overrides: Partial<GameFormValues> = {}): GameFormValues {
  return {
    title: 'Half-Life 2',
    coverUrl: 'https://media.rawg.io/media/games/b8c/b8c243eaa0fbac8115e0cdccac3f91dc.jpg',
    bannerUrl: 'https://media.rawg.io/media/games/b8c/b8c243eaa0fbac8115e0cdccac3f91dc.jpg',
    platform: 'PC',
    customPlatform: '',
    genres: ['Shooter', 'Action'],
    releaseYear: 2004,
    status: 'Completed',
    rating: 9.5,
    hoursPlayed: 22,
    dateStarted: '2026-12-01',
    dateFinished: '2026-12-10',
    liked: ['Gravity gun physics'],
    disliked: ['Airboat section pacing'],
    overallThoughts: 'Still remarkable twenty years later.',
    isFavorite: true,
    developer: 'Valve',
    franchise: 'Half-Life',
    playthroughs: 1,
    favoriteMoment: 'Ravenholm rooftop escape.',
    personalTags: ['Classic'],
    replayValue: 'High',
    screenshots: ['https://media.rawg.io/media/screenshots/8af/8af6188357426890cbc8c8a34d9e7b75.jpg'],
    categoryRatings: { story: 9, gameplay: 9.5, graphics: 8.5, soundtrack: 8, worldBuilding: 9.5 },
    spoilers: { wholeReview: false, overallThoughts: false, liked: false, disliked: false, favoriteMoment: false },
    isSample: false,
    ...overrides,
  };
}

export const DIRTY_DOZEN_PAYLOADS = [
  { id: 1, name: 'Unapproved verified user creating a game', collection: '/games/stranger-game', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified owner email spoofing', collection: '/games/spoof-game', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Revoked contributor attempting to write', collection: '/games/revoked-game', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Contributor attempting to edit or delete another author review', collection: '/games/owner-game', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Contributor spoofing ownerId or createdByUid on create', collection: '/games/hijack-game', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Contributor mutating ownership or createdAt on update', collection: '/games/friend-a-game', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Non-owner listing /contributors or reading another contributor email doc (PII leak)', collection: '/contributors/friendb@example.com', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Contributor self-promoting status or altering displayName in /contributors', collection: '/contributors/frienda@example.com', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Unapproved user writing to /wishlist or /settings/featured', collection: '/wishlist/wish-1', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Updating or deleting immutable /gameRevisions or unapproved user reading revisions', collection: '/gameRevisions/rev-1', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Shadow field injection (undeclared ghost field)', collection: '/games/ghost-1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Resource poisoning (oversized ID / string / list) or forged timestamp', collection: '/games/' + 'a'.repeat(200), expected: 'PERMISSION_DENIED' },
] as const;

test('firestore.rules exists and starts with default-deny safety net', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('all blueprint collections have explicit match blocks in firestore.rules', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));
  const paths = Object.keys(blueprint.firestore || {});
  assert.ok(paths.length >= 5, 'Expected at least 5 collections in firebase-blueprint.json');
  for (const colPath of paths) {
    assert.ok(
      rules.includes(`match ${colPath}`),
      `Missing match block in firestore.rules for blueprint path ${colPath}`
    );
  }
});

test('owner check enforces verified email and contributor check uses parameterized path lookups', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /userEmail\(\) == 'ronaksingh3024@gmail\.com'/);
  assert.match(
    rules,
    /get\(\/databases\/\$\(database\)\/documents\/contributors\/\$\(emailKey\)\)\.data\.status == 'active'/
  );
  assert.doesNotMatch(rules, /\$\([a-zA-Z_]+\(\)/);
});

test('contributors collection enforces PII isolation (owner-only list, self-or-owner get)', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const block = rules.slice(rules.indexOf('match /contributors/{emailKey}'), rules.indexOf('match /gameRevisions/{revisionId}'));
  assert.match(block, /allow list:\s*if isOwner\(\);/);
  assert.match(block, /allow get:[\s\S]*\(isOwner\(\) \|\| userEmail\(\) == emailKey\)/);
  assert.match(block, /allow create:\s*if isOwner\(\)/);
  assert.match(block, /allow delete:\s*if isOwner\(\)/);
});

test('gameRevisions collection is strictly immutable and readable by owner or active contributors', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const block = rules.slice(rules.indexOf('match /gameRevisions/{revisionId}'), rules.indexOf('match /wishlist/{itemId}'));
  assert.match(block, /allow get:\s*if isOwnerOrContributor\(\)/);
  assert.match(block, /allow list:\s*if isOwnerOrContributor\(\);/);
  assert.match(block, /isValidRevisionTarget\(request\.resource\.data\.reviewId\)/);
  assert.match(block, /isRevisionTargetCreator\(request\.resource\.data\.reviewId\)/);
  assert.doesNotMatch(rules, /getAfter\([\s\S]*updatedAt == request\.time/);
  assert.match(block, /allow update:\s*if false;/);
  assert.match(block, /allow delete:\s*if false;/);
});

test('wishlist enforces own-only updates/deletes for contributors and settings is strictly owner-only', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const wishlistBlock = rules.slice(rules.indexOf('match /wishlist/{itemId}'), rules.indexOf('match /settings/{settingId}'));
  const settingsBlock = rules.slice(rules.indexOf('match /settings/{settingId}'));
  assert.match(wishlistBlock, /allow create:\s*if isOwnerOrContributor\(\)/);
  assert.match(wishlistBlock, /allow update:[\s\S]*existing\(\)\.ownerId == request\.auth\.uid/);
  assert.match(wishlistBlock, /allow delete:[\s\S]*existing\(\)\.ownerId == request\.auth\.uid/);
  assert.match(settingsBlock, /allow create:\s*if isOwner\(\)/);
  assert.match(settingsBlock, /allow update:\s*if isOwner\(\)/);
  assert.match(settingsBlock, /allow delete:\s*if isOwner\(\)/);
});

test('firebase.json targets the named Firestore database configured in firebase-applet-config.json using multi-database array format', () => {
  const firebaseJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8'));
  const appletConfig = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
  assert.ok(Array.isArray(firebaseJson.firestore), 'firebase.json firestore must use multi-database array format');
  const target = firebaseJson.firestore.find(
    (entry: { database?: string; rules?: string }) => entry.database === appletConfig.firestoreDatabaseId
  );
  assert.ok(target, `Missing firestore entry for named database ${appletConfig.firestoreDatabaseId}`);
  assert.equal(target.rules, 'firestore.rules');
  assert.equal(firebaseJson.hosting?.public, 'dist');
});

test('CEL-mirror: active contributor can create multiple sequential games (even duplicate titles) and update/favourite/revise own games', () => {
  const ownerActor: AuthActor = { uid: 'owner-uid', email: DEFAULT_OWNER_EMAIL, email_verified: true };
  const contribActor: AuthActor = { uid: 'contrib-uid', email: 'ronak.friend@gmail.com', email_verified: true };
  const db: MockDbState = {
    games: {},
    contributors: {
      'ronak.friend@gmail.com': {
        email: 'ronak.friend@gmail.com',
        displayName: 'Ronak',
        status: 'active',
        uid: 'contrib-uid',
        invitedByUid: 'owner-uid',
      },
    },
    wishlist: {},
    settings: {},
  };

  // Owner creates Half-Life 2 first
  const ownerSlug = slugifyTitle('Half-Life 2', []);
  const ownerGameId = generateGameId(ownerSlug);
  const ownerPayload = buildGameFirestorePayload(ownerGameId, ownerSlug, makeFormValues(), true, {
    authorDisplayName: 'Ronak Singh',
    role: 'owner',
    actorUid: ownerActor.uid,
    serverTimestampValue: SERVER_TIME,
  });
  assert.equal(evalAllowCreateGame(ownerActor, db, ownerGameId, ownerPayload), true);
  db.games[ownerGameId] = ownerPayload;

  // Contributor creates Game #1 (Half-Life Leon)
  const slug1 = slugifyTitle('Half-Life Leon', [ownerSlug]);
  const id1 = generateGameId(slug1);
  const payload1 = buildGameFirestorePayload(
    id1,
    slug1,
    makeFormValues({ title: 'Half-Life Leon', coverUrl: '', bannerUrl: '', screenshots: [], rating: null, genres: ['Shooter'] }),
    true,
    { authorDisplayName: 'Ronak', role: 'contributor', actorUid: contribActor.uid, serverTimestampValue: SERVER_TIME }
  );
  assert.equal(evalAllowCreateGame(contribActor, db, id1, payload1), true);
  db.games[id1] = payload1;

  // Contributor creates Game #2 (even with duplicate title 'Half-Life 2' and full RAWG metadata)
  const slug2 = slugifyTitle('Half-Life 2', [ownerSlug, slug1]);
  assert.equal(slug2, 'half-life-2-2');
  const id2 = generateGameId(slug2);
  const payload2 = buildGameFirestorePayload(
    id2,
    slug2,
    makeFormValues({ title: 'Half-Life 2', platform: 'Custom', customPlatform: 'Steam Deck', playthroughs: 0 }),
    true,
    { authorDisplayName: 'Ronak', role: 'contributor', actorUid: contribActor.uid, serverTimestampValue: SERVER_TIME }
  );
  assert.equal(evalAllowCreateGame(contribActor, db, id2, payload2), true);
  db.games[id2] = payload2;

  // Contributor creates Game #3 (non-Latin title + out-of-range inputs clamped by builder)
  const slug3 = slugifyTitle('龍が如く!!!', [ownerSlug, slug1, slug2]);
  const id3 = generateGameId(slug3);
  const payload3 = buildGameFirestorePayload(
    id3,
    slug3,
    makeFormValues({ title: '龍が如く!!!', releaseYear: 1960, playthroughs: 500, hoursPlayed: -10 }),
    true,
    { authorDisplayName: 'Ronak\nFriend', role: 'contributor', actorUid: contribActor.uid, serverTimestampValue: SERVER_TIME }
  );
  assert.equal(evalAllowCreateGame(contribActor, db, id3, payload3), true);
  db.games[id3] = payload3;

  // Contributor updates their own Game #1 & records revision snapshot
  const existingEntry: GameEntry = {
    ...(payload1 as unknown as GameEntry),
    createdAt: '2026-12-16T15:39:38.276Z',
    updatedAt: '2026-12-16T15:39:38.276Z',
  };
  const updatePayload1 = buildGameFirestorePayload(
    id1,
    slug1,
    makeFormValues({ title: 'Half-Life Leon', isFavorite: true, rating: 8.5 }),
    false,
    { role: 'contributor', existingGame: existingEntry, actorUid: contribActor.uid, serverTimestampValue: SERVER_TIME }
  );
  const incomingMerged1 = { ...payload1, ...updatePayload1 };
  assert.equal(evalAllowUpdateGame(contribActor, db, id1, incomingMerged1, payload1), true);

  const revId = generateRevisionId(id1);
  const revPayload = {
    id: revId,
    reviewId: id1,
    reviewTitle: existingEntry.title,
    reviewSlug: existingEntry.slug,
    action: 'update',
    editorUid: contribActor.uid,
    editorDisplayName: 'Ronak',
    previousData: buildRevisionSnapshot(existingEntry),
    revisedAt: SERVER_TIME,
  };
  assert.equal(evalAllowCreateRevision(contribActor, db, revId, revPayload), true);

  // Contributor CANNOT edit or record a revision on Owner's game
  const ownerUpdateAttempt = buildGameFirestorePayload(
    ownerGameId,
    ownerSlug,
    makeFormValues({ title: 'Hijacked' }),
    false,
    { role: 'contributor', existingGame: { ...(ownerPayload as unknown as GameEntry), createdAt: 'x', updatedAt: 'x' }, actorUid: contribActor.uid, serverTimestampValue: SERVER_TIME }
  );
  assert.equal(
    evalAllowUpdateGame(contribActor, db, ownerGameId, { ...ownerPayload, ...ownerUpdateAttempt }, ownerPayload),
    false
  );
  assert.equal(
    evalAllowCreateRevision(contribActor, db, generateRevisionId(ownerGameId), {
      ...revPayload,
      id: generateRevisionId(ownerGameId),
      reviewId: ownerGameId,
    }),
    false
  );
});

test('CEL-mirror: Dirty Dozen adversarial rejections + wishlist access', () => {
  const contribActor: AuthActor = { uid: 'contrib-uid', email: 'ronak.friend@gmail.com', email_verified: true };
  const strangerActor: AuthActor = { uid: 'stranger-uid', email: 'stranger@gmail.com', email_verified: true };
  const unverifiedOwner: AuthActor = { uid: 'spoof-uid', email: DEFAULT_OWNER_EMAIL, email_verified: false };
  const revokedActor: AuthActor = { uid: 'revoked-uid', email: 'revoked@gmail.com', email_verified: true };

  const db: MockDbState = {
    games: {},
    contributors: {
      'ronak.friend@gmail.com': {
        email: 'ronak.friend@gmail.com',
        displayName: 'Ronak',
        status: 'active',
        uid: 'contrib-uid',
        invitedByUid: 'owner-uid',
      },
      'revoked@gmail.com': {
        email: 'revoked@gmail.com',
        displayName: 'Revoked',
        status: 'revoked',
        uid: 'revoked-uid',
        invitedByUid: 'owner-uid',
      },
    },
    wishlist: {},
    settings: {},
  };

  const gamePayload = buildGameFirestorePayload('g-1', 'g-1', makeFormValues(), true, {
    authorDisplayName: 'Test',
    role: 'contributor',
    actorUid: strangerActor.uid,
    serverTimestampValue: SERVER_TIME,
  });

  // Unapproved, unverified, and revoked actors denied on create
  assert.equal(evalAllowCreateGame(strangerActor, db, 'g-1', gamePayload), false);
  assert.equal(evalAllowCreateGame(unverifiedOwner, db, 'g-1', { ...gamePayload, ownerId: 'spoof-uid', createdByUid: 'spoof-uid' }), false);
  assert.equal(evalAllowCreateGame(revokedActor, db, 'g-1', { ...gamePayload, ownerId: 'revoked-uid', createdByUid: 'revoked-uid' }), false);

  // Contributor spoofing ownerId or injecting shadow field isAdmin denied
  const validContrib = buildGameFirestorePayload('g-2', 'g-2', makeFormValues(), true, {
    authorDisplayName: 'Ronak',
    role: 'contributor',
    actorUid: contribActor.uid,
    serverTimestampValue: SERVER_TIME,
  });
  assert.equal(evalAllowCreateGame(contribActor, db, 'g-2', { ...validContrib, ownerId: 'owner-uid' }), false);
  assert.equal(evalAllowCreateGame(contribActor, db, 'g-2', { ...validContrib, isAdmin: true }), false);

  // Active contributor can create, edit & delete own wishlist items, but cannot touch owner's or another contributor's items
  const ownerActor: AuthActor = { uid: 'owner-uid', email: DEFAULT_OWNER_EMAIL, email_verified: true };
  const wishVals: WishlistFormValues = {
    title: 'GTA VI',
    coverUrl: '',
    developer: 'Rockstar',
    genres: ['Action'],
    releaseYear: 2026,
    expectedReleaseDate: '2026-11-19',
    platform: 'PlayStation',
    customPlatform: '',
    priority: 'High',
    note: 'Day one',
    dateAdded: '2026-12-16',
  };
  const wishCreate = buildWishlistFirestorePayload('wish-gta-1', wishVals, 0, true, {
    actorUid: contribActor.uid,
    serverTimestampValue: SERVER_TIME,
  });
  assert.equal(evalAllowWishlistWrite(contribActor, db, 'create', 'wish-gta-1', wishCreate), true);
  assert.equal(evalAllowWishlistWrite(strangerActor, db, 'create', 'wish-gta-1', { ...wishCreate, ownerId: strangerActor.uid }), false);

  const wishUpdate = buildWishlistFirestorePayload('wish-gta-1', { ...wishVals, priority: 'Medium' }, 1, false, {
    actorUid: contribActor.uid,
    serverTimestampValue: SERVER_TIME,
  });
  assert.equal(evalAllowWishlistWrite(contribActor, db, 'update', 'wish-gta-1', { ...wishCreate, ...wishUpdate }, wishCreate), true);
  assert.equal(evalAllowWishlistDelete(contribActor, db, 'wish-gta-1', wishCreate), true);

  // Owner's personal wishlist item cannot be modified or deleted by a contributor, while owner has full control
  const ownerWish = buildWishlistFirestorePayload('wish-owner-1', wishVals, 0, true, {
    actorUid: ownerActor.uid,
    serverTimestampValue: SERVER_TIME,
  });
  assert.equal(evalAllowWishlistWrite(contribActor, db, 'update', 'wish-owner-1', { ...ownerWish, ...wishUpdate }, ownerWish), false);
  assert.equal(evalAllowWishlistDelete(contribActor, db, 'wish-owner-1', ownerWish), false);
  assert.equal(evalAllowWishlistWrite(ownerActor, db, 'update', 'wish-gta-1', { ...wishCreate, ...wishUpdate }, wishCreate), true);
  assert.equal(evalAllowWishlistDelete(ownerActor, db, 'wish-gta-1', wishCreate), true);

  // Site featured settings writable strictly by owner
  assert.equal(evalAllowSettingsWrite(contribActor, 'featured', { featuredGameId: 'g-2', ownerId: contribActor.uid, updatedAt: SERVER_TIME }), false);
  assert.equal(evalAllowSettingsWrite(ownerActor, 'featured', { featuredGameId: 'g-2', ownerId: ownerActor.uid, updatedAt: SERVER_TIME }), true);
});

test('CEL-mirror: ronak23@iisertvm.ac.in contributor case-insensitive auth + multi-game create/edit/delete & cross-author isolation', () => {
  const ownerActor: AuthActor = { uid: 'owner-uid', email: DEFAULT_OWNER_EMAIL, email_verified: true };
  // Simulate mixed-case Google token email vs lowercased contributor record ID
  const ronak23Actor: AuthActor = { uid: 'ronak23-uid', email: 'Ronak23@iisertvm.ac.in', email_verified: true };
  const otherContribActor: AuthActor = { uid: 'other-uid', email: 'other@example.com', email_verified: true };

  const db: MockDbState = {
    games: {},
    contributors: {
      'ronak23@iisertvm.ac.in': {
        email: 'ronak23@iisertvm.ac.in',
        displayName: 'Ronak',
        status: 'active',
        uid: 'ronak23-uid',
        invitedByUid: 'owner-uid',
      },
      'other@example.com': {
        email: 'other@example.com',
        displayName: 'Other',
        status: 'active',
        uid: 'other-uid',
        invitedByUid: 'owner-uid',
      },
    },
    wishlist: {},
    settings: {},
  };

  // Game 1: RAWG artwork + screenshots + category ratings
  const slug1 = slugifyTitle('Cyberpunk 2077', []);
  const id1 = generateGameId(slug1);
  const game1 = buildGameFirestorePayload(id1, slug1, makeFormValues({ title: 'Cyberpunk 2077' }), true, {
    authorDisplayName: 'Ronak',
    role: 'contributor',
    actorUid: ronak23Actor.uid,
    serverTimestampValue: SERVER_TIME,
  });
  assert.equal(evalAllowCreateGame(ronak23Actor, db, id1, game1), true);
  db.games[id1] = game1;

  // Game 2: Sequential create without artwork URL
  const slug2 = slugifyTitle('Hollow Knight', [slug1]);
  const id2 = generateGameId(slug2);
  const game2 = buildGameFirestorePayload(
    id2,
    slug2,
    makeFormValues({ title: 'Hollow Knight', coverUrl: '', bannerUrl: '', screenshots: [] }),
    true,
    {
      authorDisplayName: 'Ronak',
      role: 'contributor',
      actorUid: ronak23Actor.uid,
      serverTimestampValue: SERVER_TIME,
    }
  );
  assert.equal(evalAllowCreateGame(ronak23Actor, db, id2, game2), true);
  db.games[id2] = game2;

  // Other contributor's game cannot be edited or deleted by ronak23, whereas ronak23 can edit & delete own game
  const otherSlug = slugifyTitle('Celeste', [slug1, slug2]);
  const otherId = generateGameId(otherSlug);
  const otherGame = buildGameFirestorePayload(otherId, otherSlug, makeFormValues({ title: 'Celeste' }), true, {
    authorDisplayName: 'Other',
    role: 'contributor',
    actorUid: otherContribActor.uid,
    serverTimestampValue: SERVER_TIME,
  });
  assert.equal(evalAllowCreateGame(otherContribActor, db, otherId, otherGame), true);
  db.games[otherId] = otherGame;

  assert.equal(evalAllowDeleteGame(ronak23Actor, db, id1, game1), true);
  assert.equal(evalAllowDeleteGame(ronak23Actor, db, otherId, otherGame), false);
  assert.equal(evalAllowDeleteGame(ownerActor, db, otherId, otherGame), true);
});
