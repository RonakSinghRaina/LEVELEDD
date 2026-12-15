import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameEntry } from '../types/game.ts';
import {
  buildAllScoreComparisonRows,
  buildRadarComparisonData,
  buildScoreComparisonRow,
  formatComparisonScore,
} from './comparisonHelpers.ts';

function makeGame(overrides: Partial<GameEntry>): GameEntry {
  return {
    id: 'g1',
    slug: 'g1',
    title: 'Game 1',
    coverUrl: '',
    bannerUrl: '',
    platform: 'PC',
    customPlatform: '',
    genres: ['RPG'],
    releaseYear: 2020,
    status: 'Completed',
    rating: 9,
    hoursPlayed: 40,
    dateStarted: '',
    dateFinished: '',
    liked: [],
    disliked: [],
    overallThoughts: '',
    isFavorite: false,
    developer: 'Studio',
    franchise: '',
    playthroughs: 1,
    favoriteMoment: '',
    personalTags: [],
    replayValue: 'Medium',
    screenshots: [],
    categoryRatings: {
      story: 9,
      gameplay: 8.5,
      graphics: 9,
      soundtrack: 8,
      worldBuilding: 9.5,
    },
    spoilers: {
      wholeReview: false,
      overallThoughts: false,
      liked: false,
      disliked: false,
      favoriteMoment: false,
    },
    isSample: false,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('buildScoreComparisonRow highlights higher score only when comparable scores differ', () => {
  const g1 = makeGame({ id: 'a', rating: 10 });
  const g2 = makeGame({ id: 'b', rating: 8.5 });
  const row = buildScoreComparisonRow([g1, g2], 'overall', 'Overall Rating');
  assert.equal(row.comparableCount, 2);
  assert.equal(row.spread, 1.5);
  assert.equal(row.cells[0].isHighest, true);
  assert.equal(row.cells[1].isHighest, false);
  assert.equal(row.cells[1].deltaFromLeader, -1.5);

  // Tied scores should NOT highlight a single winner
  const tied = buildScoreComparisonRow(
    [makeGame({ id: 'a', rating: 9 }), makeGame({ id: 'b', rating: 9 })],
    'overall',
    'Overall Rating'
  );
  assert.equal(tied.cells[0].isHighest, false);
  assert.equal(tied.cells[1].isHighest, false);
});

test('missing category ratings stay null, render Not rated, and do not highlight a lone score', () => {
  const g1 = makeGame({
    id: 'a',
    categoryRatings: { story: 9.5, gameplay: null, graphics: null, soundtrack: null, worldBuilding: null },
  });
  const g2 = makeGame({
    id: 'b',
    categoryRatings: { story: null, gameplay: null, graphics: null, soundtrack: null, worldBuilding: null },
  });

  const storyRow = buildScoreComparisonRow([g1, g2], 'story', 'Story');
  assert.equal(storyRow.comparableCount, 1);
  assert.equal(storyRow.cells[0].isHighest, false);
  assert.equal(storyRow.cells[1].value, null);
  assert.equal(formatComparisonScore(null), 'Not rated');
  assert.equal(formatComparisonScore(9), '9.0');
  assert.equal(formatComparisonScore(9.5), '9.5');

  // Radar chart must omit unrated data and return empty when < 3 shared categories exist
  assert.equal(buildRadarComparisonData([g1, g2]).length, 0);
});

test('buildRadarComparisonData and buildAllScoreComparisonRows work for 3 and 4 games', () => {
  const games = [
    makeGame({ id: 'g1', rating: 10 }),
    makeGame({ id: 'g2', rating: 9.5 }),
    makeGame({ id: 'g3', rating: 9 }),
    makeGame({ id: 'g4', rating: 8.5 }),
  ];
  const rows = buildAllScoreComparisonRows(games);
  assert.equal(rows.length, 6);
  const radar = buildRadarComparisonData(games);
  assert.equal(radar.length, 5);
  assert.equal(radar[0].g1, 9);
  assert.equal(radar[0].g4, 9);
});
