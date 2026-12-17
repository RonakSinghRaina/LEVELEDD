import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameEntry } from '../types/game';
import {
  DEFAULT_OWNER_DISPLAY_NAME,
  DEFAULT_OWNER_EMAIL,
  buildRevisionSnapshot,
  canDeleteGame,
  canDeleteWishlistItem,
  canEditGame,
  canEditWishlistItem,
  filterGamesByAuthor,
  generateRevisionId,
  getAuthorFilterOptions,
  getGameAuthorLabel,
  getWishlistOwnerUid,
  isValidEmailAddress,
  normalizeEmail,
  resolveNavbarAuthControls,
  resolveUserRole,
  sanitizePublicDisplayName,
  summarizeRevisionChanges,
} from './contributorHelpers';

function makeGame(overrides: Partial<GameEntry> = {}): GameEntry {
  return {
    id: 'game-1',
    ownerId: 'owner-uid',
    createdByUid: 'owner-uid',
    authorDisplayName: 'Ronak',
    slug: 'elden-ring',
    title: 'Elden Ring',
    coverUrl: '',
    bannerUrl: '',
    platform: 'PC',
    customPlatform: '',
    genres: ['Action RPG'],
    releaseYear: 2022,
    status: 'Completed',
    rating: 9.5,
    hoursPlayed: 110,
    dateStarted: '2024-01-01',
    dateFinished: '2024-02-10',
    liked: ['Boss design'],
    disliked: ['Late-game repetition'],
    overallThoughts: 'A landmark open-world action RPG.',
    isFavorite: true,
    developer: 'FromSoftware',
    franchise: 'Elden Ring',
    playthroughs: 1,
    favoriteMoment: 'Entering Liurnia for the first time.',
    personalTags: ['Atmospheric'],
    replayValue: 'High',
    screenshots: [],
    categoryRatings: {
      story: 8.5,
      gameplay: 10,
      graphics: 9,
      soundtrack: 9.5,
      worldBuilding: 10,
    },
    spoilers: {
      wholeReview: false,
      overallThoughts: false,
      liked: false,
      disliked: false,
      favoriteMoment: false,
    },
    isSample: false,
    createdAt: '2024-02-10T00:00:00.000Z',
    updatedAt: '2024-02-10T00:00:00.000Z',
    ...overrides,
  };
}

test('normalizeEmail and isValidEmailAddress validate and normalize emails strictly', () => {
  assert.equal(normalizeEmail('  Friend.One@Example.COM '), 'friend.one@example.com');
  assert.equal(isValidEmailAddress('Friend.One@Example.COM'), true);
  assert.equal(isValidEmailAddress('not-an-email'), false);
  assert.equal(isValidEmailAddress('a@b'), false);
  assert.equal(isValidEmailAddress(''), false);
});

test('sanitizePublicDisplayName never exposes an email address', () => {
  assert.equal(sanitizePublicDisplayName('Alex Rivera'), 'Alex Rivera');
  assert.equal(sanitizePublicDisplayName('alex.rivera@gmail.com'), 'Alex Rivera');
  assert.equal(sanitizePublicDisplayName(''), DEFAULT_OWNER_DISPLAY_NAME);
  assert.equal(sanitizePublicDisplayName(undefined), DEFAULT_OWNER_DISPLAY_NAME);
});

test('resolveUserRole strictly enforces verification, owner email, and active contributor status', () => {
  assert.equal(
    resolveUserRole({
      email: DEFAULT_OWNER_EMAIL.toUpperCase(),
      emailVerified: true,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: null,
    }),
    'owner'
  );

  // Unverified owner email is downgraded to visitor
  assert.equal(
    resolveUserRole({
      email: DEFAULT_OWNER_EMAIL,
      emailVerified: false,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: 'active',
    }),
    'visitor'
  );

  // Active verified contributor
  assert.equal(
    resolveUserRole({
      email: 'friend@example.com',
      emailVerified: true,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: 'active',
    }),
    'contributor'
  );

  // Revoked contributor immediately loses write access
  assert.equal(
    resolveUserRole({
      email: 'friend@example.com',
      emailVerified: true,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: 'revoked',
    }),
    'visitor'
  );

  // Arbitrary verified Google account without invite stays visitor
  assert.equal(
    resolveUserRole({
      email: 'stranger@gmail.com',
      emailVerified: true,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: null,
    }),
    'visitor'
  );
});

test('canEditGame and canDeleteGame enforce owner-all and contributor-own-only rules', () => {
  const ownerLegacyGame = makeGame({ ownerId: 'owner-uid', createdByUid: undefined });
  const friendGame = makeGame({ id: 'g-friend', ownerId: 'friend-uid', createdByUid: 'friend-uid', authorDisplayName: 'Maya' });

  // Owner can edit and delete everything, including legacy and friend reviews
  assert.equal(canEditGame('owner', 'owner-uid', ownerLegacyGame), true);
  assert.equal(canEditGame('owner', 'owner-uid', friendGame), true);
  assert.equal(canDeleteGame('owner', 'owner-uid', friendGame), true);

  // Contributor can edit/delete ONLY their own entries
  assert.equal(canEditGame('contributor', 'friend-uid', friendGame), true);
  assert.equal(canDeleteGame('contributor', 'friend-uid', friendGame), true);
  assert.equal(canEditGame('contributor', 'friend-uid', ownerLegacyGame), false);
  assert.equal(canDeleteGame('contributor', 'friend-uid', ownerLegacyGame), false);
  assert.equal(canEditGame('contributor', 'other-friend-uid', friendGame), false);

  // Visitors cannot edit or delete anything
  assert.equal(canEditGame('visitor', 'friend-uid', friendGame), false);
  assert.equal(canDeleteGame('visitor', null, friendGame), false);
});

test('legacy entries without authorDisplayName retain safe owner attribution', () => {
  const legacy = makeGame({ authorDisplayName: undefined, createdByUid: undefined });
  assert.equal(getGameAuthorLabel(legacy), DEFAULT_OWNER_DISPLAY_NAME);
});

test('author filter options and filtering handle multiple contributors cleanly', () => {
  const games = [
    makeGame({ id: 'g1', authorDisplayName: 'Ronak' }),
    makeGame({ id: 'g2', authorDisplayName: undefined }),
    makeGame({ id: 'g3', authorDisplayName: 'Maya', createdByUid: 'maya-uid' }),
    makeGame({ id: 'g4', authorDisplayName: 'Devon', createdByUid: 'devon-uid' }),
  ];

  const options = getAuthorFilterOptions(games);
  assert.deepEqual(options, [
    { value: 'Ronak', label: 'Ronak', count: 2 },
    { value: 'Devon', label: 'Devon', count: 1 },
    { value: 'Maya', label: 'Maya', count: 1 },
  ]);

  assert.equal(filterGamesByAuthor(games, 'All').length, 4);
  assert.equal(filterGamesByAuthor(games, 'Maya').length, 1);
  assert.equal(filterGamesByAuthor(games, 'Ronak').length, 2);
});

test('revision snapshot and change summary capture diffs and generate valid Firestore IDs', () => {
  const before = makeGame({ rating: 9.0, status: 'Playing' });
  const snap = buildRevisionSnapshot(before);
  const after = makeGame({ rating: 9.5, status: 'Completed' });

  const diff = summarizeRevisionChanges(snap, after);
  assert.ok(diff.some((line) => line.includes('Rating: 9 → 9.5')));
  assert.ok(diff.some((line) => line.includes('Status: Playing → Completed')));

  const deletedSummary = summarizeRevisionChanges(snap, null);
  assert.deepEqual(deletedSummary, ['Entry was deleted from the archive']);

  const revId = generateRevisionId('red-dead-redemption-2-abc123');
  assert.match(revId, /^[a-zA-Z0-9_-]+$/);
  assert.ok(revId.length <= 128);
});

import { formatFirestoreActionError } from './contributorHelpers';
import { slugifyTitle, validateGameForm } from './gameCalculations';

test('sanitizePublicDisplayName collapses newlines and whitespace cleanly', () => {
  assert.equal(sanitizePublicDisplayName('Ronak\nSingh\t23'), 'Ronak Singh 23');
});

test('formatFirestoreActionError preserves operation, collection, and signed-in email context', () => {
  const errJson = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'create',
      path: 'games/test-game-abc123',
      authInfo: {
        email: 'Friend@Gmail.com',
        emailVerified: true,
      },
    })
  );
  const formatted = formatFirestoreActionError(errJson, 'Fallback');
  assert.match(formatted, /trying to create in "games" as friend@gmail\.com/i);

  const unverifiedErr = new Error(
    JSON.stringify({
      error: 'PERMISSION_DENIED: Missing or insufficient permissions.',
      operationType: 'create',
      path: 'games/test-game-abc123',
      authInfo: {
        email: 'friend@gmail.com',
        emailVerified: false,
      },
    })
  );
  assert.match(formatFirestoreActionError(unverifiedErr, 'Fallback'), /not verified/i);

  const plainErr = new Error('Network unavailable');
  assert.equal(formatFirestoreActionError(plainErr, 'Fallback'), 'Network unavailable');
});

test('slugifyTitle handles duplicates, non-ASCII titles, and length caps cleanly', () => {
  assert.equal(slugifyTitle('Half-Life 2', ['half-life-2']), 'half-life-2-2');
  assert.equal(slugifyTitle('Half-Life 2', ['half-life-2', 'half-life-2-2']), 'half-life-2-3');
  assert.equal(slugifyTitle('龍が如く!!!', []), 'untitled-game');
  const huge = slugifyTitle('A'.repeat(200), ['a'.repeat(100)]);
  assert.ok(huge.length <= 120);
  assert.match(huge, /^[a-z0-9-]+$/);
});

test('validateGameForm catches out-of-range playthroughs, developer, and customPlatform', () => {
  const base = {
    title: 'Elden Ring',
    coverUrl: '',
    bannerUrl: '',
    platform: 'Custom' as const,
    customPlatform: 'X'.repeat(70),
    genres: ['RPG'],
    releaseYear: 2022,
    status: 'Completed' as const,
    rating: 9,
    hoursPlayed: 10,
    dateStarted: '',
    dateFinished: '',
    liked: [],
    disliked: [],
    overallThoughts: '',
    isFavorite: false,
    developer: 'D'.repeat(130),
    franchise: 'F'.repeat(130),
    playthroughs: 120,
    favoriteMoment: '',
    personalTags: [],
    replayValue: '' as const,
    screenshots: [],
    categoryRatings: { story: null, gameplay: null, graphics: null, soundtrack: null, worldBuilding: null },
    spoilers: { wholeReview: false, overallThoughts: false, liked: false, disliked: false, favoriteMoment: false },
    isSample: false,
  };
  const errs = validateGameForm(base);
  assert.ok(errs.customPlatform);
  assert.ok(errs.playthroughs);
  assert.ok(errs.developer);
  assert.ok(errs.franchise);
});

test('resolveNavbarAuthControls handles owner, contributor, unauthorized user, and signed-out states', () => {
  // Owner signed in -> Add Review + Sign Out
  assert.deepEqual(
    resolveNavbarAuthControls({ isSignedIn: true, canContribute: true }),
    { showAddReview: true, showSignOut: true, showSignIn: false }
  );

  // Unauthorized signed-in user -> Sign Out only (no Add Review)
  assert.deepEqual(
    resolveNavbarAuthControls({ isSignedIn: true, canContribute: false }),
    { showAddReview: false, showSignOut: true, showSignIn: false }
  );

  // Signed out -> Sign In only
  assert.deepEqual(
    resolveNavbarAuthControls({ isSignedIn: false, canContribute: false }),
    { showAddReview: false, showSignOut: false, showSignIn: true }
  );

  // Defensive check: signed out cannot trigger Add Review even if stale flag passed
  assert.deepEqual(
    resolveNavbarAuthControls({ isSignedIn: false, canContribute: true }),
    { showAddReview: false, showSignOut: false, showSignIn: true }
  );
});

test('wishlist ownership helpers enforce owner-all and contributor-own-only access', () => {
  const ownerItem = { ownerId: 'owner-uid' };
  const legacyItem = {};
  const friendAItem = { ownerId: 'ronak23-uid' };
  const friendBItem = { ownerId: 'other-contrib-uid' };

  assert.equal(getWishlistOwnerUid(friendAItem), 'ronak23-uid');
  assert.equal(getWishlistOwnerUid(legacyItem), '');

  // Owner can edit and delete everything
  assert.equal(canEditWishlistItem('owner', 'owner-uid', ownerItem), true);
  assert.equal(canEditWishlistItem('owner', 'owner-uid', friendAItem), true);
  assert.equal(canDeleteWishlistItem('owner', 'owner-uid', legacyItem), true);

  // Contributor can edit and delete ONLY their own wishlist items
  assert.equal(canEditWishlistItem('contributor', 'ronak23-uid', friendAItem), true);
  assert.equal(canDeleteWishlistItem('contributor', 'ronak23-uid', friendAItem), true);
  assert.equal(canEditWishlistItem('contributor', 'ronak23-uid', ownerItem), false);
  assert.equal(canDeleteWishlistItem('contributor', 'ronak23-uid', ownerItem), false);
  assert.equal(canEditWishlistItem('contributor', 'ronak23-uid', friendBItem), false);
  assert.equal(canDeleteWishlistItem('contributor', 'ronak23-uid', legacyItem), false);

  // Visitors have no write permissions
  assert.equal(canEditWishlistItem('visitor', 'ronak23-uid', friendAItem), false);
  assert.equal(canDeleteWishlistItem('visitor', null, ownerItem), false);
});
