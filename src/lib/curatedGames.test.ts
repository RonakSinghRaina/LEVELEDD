import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_GAMES, getUnsyncedCuratedGames, mergeArchiveGames } from './curatedGames.ts';
import { BLUEPRINT_LIMITS, GAME_PLATFORMS, GAME_STATUSES, REPLAY_VALUES } from '../types/game.ts';

test('CURATED_GAMES includes all 3 requested titles and satisfies Firestore blueprint limits', () => {
  assert.equal(CURATED_GAMES.length, 3);
  const slugs = CURATED_GAMES.map((g) => g.slug);
  assert.deepEqual(slugs, [
    'the-last-of-us',
    'horizon-zero-dawn',
    'call-of-duty-4-modern-warfare',
  ]);

  for (const game of CURATED_GAMES) {
    assert.ok(BLUEPRINT_LIMITS.idPattern.test(game.id), `Invalid id: ${game.id}`);
    assert.ok(BLUEPRINT_LIMITS.slugPattern.test(game.slug), `Invalid slug: ${game.slug}`);
    assert.ok(GAME_PLATFORMS.includes(game.platform));
    assert.ok(GAME_STATUSES.includes(game.status));
    assert.ok(game.replayValue === '' || REPLAY_VALUES.includes(game.replayValue));
    assert.ok(game.rating !== null && game.rating >= 0 && game.rating <= 10);
    assert.ok(game.hoursPlayed !== null && game.hoursPlayed > 0);
    assert.ok(game.overallThoughts.length > 50 && game.overallThoughts.length <= BLUEPRINT_LIMITS.overallThoughtsMaxLength);
    assert.ok(game.liked.length >= 2 && game.disliked.length >= 2);
    assert.ok(game.coverUrl.startsWith('/src/assets/images/'));
    assert.ok(game.bannerUrl.startsWith('/src/assets/images/'));
    assert.equal(game.isSample, false);
  }
});

test('mergeArchiveGames appends unsynced curated entries without duplicating Firestore docs or resurrecting dismissed slugs', () => {
  const rdr2 = {
    ...CURATED_GAMES[0],
    id: 'doc-rdr2',
    slug: 'red-dead-redemption-2',
    title: 'Red Dead Redemption 2',
  };

  // Fresh state: 1 Firestore doc + 3 curated = 4 games
  const merged = mergeArchiveGames([rdr2], CURATED_GAMES, []);
  assert.equal(merged.length, 4);

  // Synced copy in Firestore takes precedence over curated entry by slug
  const syncedTlou = {
    ...CURATED_GAMES[0],
    id: 'firestore-custom-id-tlou',
    rating: 10,
  };
  const deduped = mergeArchiveGames([rdr2, syncedTlou], CURATED_GAMES, []);
  assert.equal(deduped.length, 4);
  assert.equal(deduped.find((g) => g.slug === 'the-last-of-us')?.id, 'firestore-custom-id-tlou');
  assert.equal(getUnsyncedCuratedGames([rdr2, syncedTlou], CURATED_GAMES, []).length, 2);

  // Dismissed slug stays removed
  const afterDelete = mergeArchiveGames([rdr2], CURATED_GAMES, ['call-of-duty-4-modern-warfare']);
  assert.equal(afterDelete.length, 3);
  assert.equal(afterDelete.some((g) => g.slug === 'call-of-duty-4-modern-warfare'), false);
});
