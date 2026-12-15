import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameEntry } from '../types/game';
import {
  computeCollectionProgress,
  estimateReadingMinutes,
  getAdjacentGames,
  getRatingTier,
  getRecentGames,
  getShelfGames,
} from './editorialHelpers';

function makeGame(overrides: Partial<GameEntry> & { id: string; title: string }): GameEntry {
  return {
    slug: overrides.id,
    coverUrl: '',
    bannerUrl: '',
    platform: 'PC',
    customPlatform: '',
    genres: ['Action'],
    releaseYear: 2022,
    status: 'Completed',
    rating: 9,
    hoursPlayed: 40,
    dateStarted: '2024-01-01',
    dateFinished: '2024-02-01',
    liked: [],
    disliked: [],
    overallThoughts: 'A thoughtfully crafted world.',
    isFavorite: false,
    developer: 'Studio',
    franchise: '',
    playthroughs: 1,
    favoriteMoment: '',
    personalTags: [],
    replayValue: 'High',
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
    createdAt: '2024-02-01T00:00:00.000Z',
    updatedAt: '2024-02-01T00:00:00.000Z',
    ...overrides,
  };
}

test('getRatingTier classifies scores across the full 0-10 scale and unrated state', () => {
  assert.equal(getRatingTier(10).label, 'Masterpiece');
  assert.equal(getRatingTier(9.5).label, 'Essential');
  assert.equal(getRatingTier(8.5).label, 'Remarkable');
  assert.equal(getRatingTier(7).label, 'Worth Playing');
  assert.equal(getRatingTier(6).label, 'Mixed');
  assert.equal(getRatingTier(3.5).label, 'Flawed');
  assert.equal(getRatingTier(null).label, 'In Progress');
});

test('computeCollectionProgress computes accurate completion ratio and handles empty collections', () => {
  assert.deepEqual(computeCollectionProgress([]), {
    total: 0,
    completed: 0,
    playing: 0,
    replaying: 0,
    dropped: 0,
    completionRate: 0,
  });

  const games = [
    makeGame({ id: 'a', title: 'Alpha', status: 'Completed' }),
    makeGame({ id: 'b', title: 'Beta', status: 'Completed' }),
    makeGame({ id: 'c', title: 'Gamma', status: 'Playing' }),
    makeGame({ id: 'd', title: 'Delta', status: 'Dropped' }),
  ];

  const progress = computeCollectionProgress(games);
  assert.equal(progress.total, 4);
  assert.equal(progress.completed, 2);
  assert.equal(progress.playing, 1);
  assert.equal(progress.dropped, 1);
  assert.equal(progress.completionRate, 50);
});

test('getShelfGames prioritizes favourites then highest ratings', () => {
  const games = [
    makeGame({ id: 'a', title: 'Alpha', rating: 9.5, isFavorite: false }),
    makeGame({ id: 'b', title: 'Beta', rating: 8.5, isFavorite: true }),
    makeGame({ id: 'c', title: 'Gamma', rating: 10, isFavorite: true }),
  ];
  const shelf = getShelfGames(games);
  assert.deepEqual(
    shelf.map((g) => g.id),
    ['c', 'b', 'a']
  );
});

test('getRecentGames orders by dateFinished descending with createdAt fallback', () => {
  const games = [
    makeGame({ id: 'old', title: 'Old', dateFinished: '2022-05-01' }),
    makeGame({ id: 'mid', title: 'Mid', dateFinished: '2024-03-10' }),
    makeGame({ id: 'new', title: 'New', dateFinished: '2025-01-12' }),
  ];
  assert.deepEqual(
    getRecentGames(games, 2).map((g) => g.id),
    ['new', 'mid']
  );
});

test('getAdjacentGames resolves prev/next cleanly for 1, 2, and 3+ games', () => {
  const g1 = makeGame({ id: 'g1', title: 'First', rating: 10 });
  const g2 = makeGame({ id: 'g2', title: 'Second', rating: 9 });
  const g3 = makeGame({ id: 'g3', title: 'Third', rating: 8 });

  const single = getAdjacentGames([g1], 'g1');
  assert.equal(single.prev, null);
  assert.equal(single.next, null);
  assert.equal(single.position, 1);

  const pair = getAdjacentGames([g1, g2], 'g1');
  assert.equal(pair.prev?.id, 'g2');
  assert.equal(pair.next, null);

  const trio = getAdjacentGames([g1, g2, g3], 'g2');
  assert.equal(trio.prev?.id, 'g1');
  assert.equal(trio.next?.id, 'g3');
  assert.equal(trio.position, 2);
});

test('estimateReadingMinutes returns 0 for empty reviews and >= 1 for prose', () => {
  assert.equal(
    estimateReadingMinutes({ overallThoughts: '', liked: [], disliked: [], favoriteMoment: '' }),
    0
  );
  assert.equal(
    estimateReadingMinutes({
      overallThoughts: 'word '.repeat(410),
      liked: [],
      disliked: [],
      favoriteMoment: '',
    }),
    2
  );
});
