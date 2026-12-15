import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameEntry } from '../types/game.ts';
import type { WishlistItem } from '../types/wishlist.ts';
import {
  buildGameValuesFromWishlistItem,
  filterWishlistItems,
  findDuplicateInCollection,
  sortWishlistItems,
} from './wishlistHelpers.ts';

function makeWishlist(overrides: Partial<WishlistItem>): WishlistItem {
  return {
    id: 'w1',
    title: 'Ghost of Yotei',
    coverUrl: 'https://example.com/yotei.jpg',
    developer: 'Sucker Punch',
    genres: ['Action-Adventure', 'Open World'],
    releaseYear: 2025,
    expectedReleaseDate: '2025-10-02',
    platform: 'PlayStation',
    customPlatform: '',
    priority: 'High',
    note: 'Loved Tsushima and excited for the new setting.',
    dateAdded: '2025-04-01',
    order: 0,
    createdAt: '2025-04-01T10:00:00.000Z',
    updatedAt: '2025-04-01T10:00:00.000Z',
    ...overrides,
  };
}

test('sortWishlistItems and filterWishlistItems respect manual order, priority, and search', () => {
  const items = [
    makeWishlist({ id: 'a', title: 'Silksong', priority: 'Low', order: 0 }),
    makeWishlist({ id: 'b', title: 'GTA VI', priority: 'High', order: 1 }),
    makeWishlist({ id: 'c', title: 'Death Stranding 2', priority: 'Medium', order: 2 }),
  ];

  assert.deepEqual(
    sortWishlistItems(items, 'manual').map((i) => i.id),
    ['a', 'b', 'c']
  );
  assert.deepEqual(
    sortWishlistItems(items, 'priority').map((i) => i.id),
    ['b', 'c', 'a']
  );
  assert.deepEqual(
    filterWishlistItems(items, 'stranding', 'All', 'manual').map((i) => i.id),
    ['c']
  );
  assert.deepEqual(
    filterWishlistItems(items, '', 'High', 'manual').map((i) => i.id),
    ['b']
  );
});

test('findDuplicateInCollection detects case- and punctuation-insensitive duplicates', () => {
  const collection: GameEntry[] = [
    {
      id: 'g1',
      slug: 'red-dead-redemption-2',
      title: 'Red Dead Redemption 2',
      coverUrl: '',
      bannerUrl: '',
      platform: 'PC',
      customPlatform: '',
      genres: [],
      releaseYear: 2018,
      status: 'Completed',
      rating: 10,
      hoursPlayed: 128,
      dateStarted: '',
      dateFinished: '',
      liked: [],
      disliked: [],
      overallThoughts: '',
      isFavorite: true,
      developer: 'Rockstar Games',
      franchise: '',
      playthroughs: 1,
      favoriteMoment: '',
      personalTags: [],
      replayValue: 'High',
      screenshots: [],
      categoryRatings: { story: null, gameplay: null, graphics: null, soundtrack: null, worldBuilding: null },
      spoilers: { wholeReview: false, overallThoughts: false, liked: false, disliked: false, favoriteMoment: false },
      isSample: false,
      createdAt: '2024-11-23T12:00:00.000Z',
      updatedAt: '2024-11-23T12:00:00.000Z',
    },
  ];

  assert.ok(findDuplicateInCollection({ title: '  red dead redemption 2! ' }, collection));
  assert.equal(findDuplicateInCollection({ title: 'Ghost of Yotei' }, collection), null);
});

test('buildGameValuesFromWishlistItem preserves metadata and applies chosen status', () => {
  const item = makeWishlist({});
  const values = buildGameValuesFromWishlistItem(item, 'Playing', '2026-12-14');
  assert.equal(values.title, 'Ghost of Yotei');
  assert.equal(values.coverUrl, 'https://example.com/yotei.jpg');
  assert.equal(values.developer, 'Sucker Punch');
  assert.equal(values.platform, 'PlayStation');
  assert.deepEqual(values.genres, ['Action-Adventure', 'Open World']);
  assert.equal(values.releaseYear, 2025);
  assert.equal(values.status, 'Playing');
  assert.equal(values.dateStarted, '2026-12-14');
  assert.equal(values.dateFinished, '');
  assert.equal(values.rating, null);
});
