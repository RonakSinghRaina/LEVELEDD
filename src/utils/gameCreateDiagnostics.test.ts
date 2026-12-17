import test from 'node:test';
import assert from 'node:assert/strict';
import { serverTimestamp } from 'firebase/firestore';
import type { GameFormValues } from '../types/game';
import { DEFAULT_OWNER_EMAIL } from './contributorHelpers';
import { buildGameFirestorePayload } from './firestorePayloads';
import { validateGameCreatePayloadAgainstRules } from './gameCreateDiagnostics';
import { generateGameId, slugifyTitle } from './gameCalculations';

const MOCK_SERVER_TIMESTAMP = { __serverTimestamp: true, _methodName: 'serverTimestamp' };

function makeFormValues(overrides: Partial<GameFormValues> = {}): GameFormValues {
  return {
    title: 'Alan Wake 2',
    coverUrl: 'https://media.rawg.io/media/games/5e4/5e4b7c210e9a1f16e6619c4d66c8e8a4.jpg',
    bannerUrl: 'https://media.rawg.io/media/games/5e4/5e4b7c210e9a1f16e6619c4d66c8e8a4.jpg',
    platform: 'PC',
    customPlatform: '',
    genres: ['Survival Horror', 'Action-Adventure'],
    releaseYear: 2023,
    status: 'Completed',
    rating: 9.5,
    hoursPlayed: 24,
    dateStarted: '2026-12-01',
    dateFinished: '2026-12-10',
    liked: ['Dual narrative pacing'],
    disliked: ['Occasional backtracking'],
    overallThoughts: 'An extraordinary psychological survival horror masterpiece.',
    isFavorite: true,
    developer: 'Remedy Entertainment',
    franchise: 'Alan Wake',
    playthroughs: 1,
    favoriteMoment: 'We Sing chapter.',
    personalTags: ['Atmospheric'],
    replayValue: 'High',
    screenshots: ['https://media.rawg.io/media/screenshots/1a2/1a2b3c.jpg'],
    categoryRatings: { story: 10, gameplay: 8.5, graphics: 9.5, soundtrack: 10, worldBuilding: 9.5 },
    spoilers: { wholeReview: false, overallThoughts: false, liked: false, disliked: false, favoriteMoment: false },
    isSample: false,
    ...overrides,
  };
}

test('validateGameCreatePayloadAgainstRules passes all conditions for an active verified contributor payload', () => {
  const slug = slugifyTitle('Alan Wake 2', []);
  const id = generateGameId(slug);
  const payload = buildGameFirestorePayload(id, slug, makeFormValues(), true, {
    authorDisplayName: 'Ronak23',
    role: 'contributor',
    actorUid: 'contrib-ronak23-uid',
    serverTimestampValue: MOCK_SERVER_TIMESTAMP,
  });

  const report = validateGameCreatePayloadAgainstRules({
    gameId: id,
    payload,
    auth: {
      uid: 'contrib-ronak23-uid',
      email: 'Ronak23@iisertvm.ac.in',
      emailVerified: true,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: 'active',
      contributorUid: 'contrib-ronak23-uid',
    },
    projectId: 'aesthetic-rookery-66t0w',
    databaseId: 'ai-studio-remixronaksgamel-26f07e27-2962-46b8-9203-9c1ae463587b',
  });

  assert.equal(report.valid, true);
  assert.equal(report.failingConditions.length, 0);
  assert.equal(report.normalizedEmail, 'ronak23@iisertvm.ac.in');
  assert.equal(report.contributorDocPath, 'contributors/ronak23@iisertvm.ac.in');
  assert.equal(report.requiredFieldTypes.createdAt, 'firestore.FieldValue(serverTimestamp)');
  assert.equal(report.requiredFieldTypes.updatedAt, 'firestore.FieldValue(serverTimestamp)');
});

test('validateGameCreatePayloadAgainstRules reports exact failing fields and conditions', () => {
  const slug = slugifyTitle('Test Game', []);
  const id = generateGameId(slug);
  const validPayload = buildGameFirestorePayload(id, slug, makeFormValues({ title: 'Test Game' }), true, {
    authorDisplayName: 'Ronak23',
    role: 'contributor',
    actorUid: 'contrib-ronak23-uid',
    serverTimestampValue: MOCK_SERVER_TIMESTAMP,
  });

  const brokenPayload = {
    ...validPayload,
    ownerId: 'wrong-uid',
    authorDisplayName: 'ronak23@iisertvm.ac.in',
    releaseYear: 1965,
    createdAt: '2026-12-16T00:00:00.000Z',
    ghostField: true,
  };

  const report = validateGameCreatePayloadAgainstRules({
    gameId: id,
    payload: brokenPayload,
    auth: {
      uid: 'contrib-ronak23-uid',
      email: 'ronak23@iisertvm.ac.in',
      emailVerified: false,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: 'revoked',
    },
    projectId: 'aesthetic-rookery-66t0w',
    databaseId: 'ai-studio-remixronaksgamel-26f07e27-2962-46b8-9203-9c1ae463587b',
  });

  assert.equal(report.valid, false);
  const failedNames = new Set(report.failingConditions.map((c) => c.condition));
  assert.ok(failedNames.has('auth.emailVerified'));
  assert.ok(failedNames.has('auth.contributorActive'));
  assert.ok(failedNames.has('isValidGame.allowedFields'));
  assert.ok(failedNames.has('allowCreate.ownerIdMatchesAuthUid'));
  assert.ok(failedNames.has('isValidGame.authorDisplayName'));
  assert.ok(failedNames.has('isValidGame.releaseYear'));
  assert.ok(failedNames.has('allowCreate.createdAtServerTimestamp'));
});

test('validateGameCreatePayloadAgainstRules recognizes real firebase/firestore serverTimestamp() sentinel', () => {
  const slug = slugifyTitle('Half-Life 2', []);
  const id = generateGameId(slug);
  const payload = buildGameFirestorePayload(id, slug, makeFormValues({ title: 'Half-Life 2' }), true, {
    authorDisplayName: 'Ronak',
    role: 'contributor',
    actorUid: 'contrib-ronak23-uid',
    serverTimestampValue: serverTimestamp(),
  });

  const report = validateGameCreatePayloadAgainstRules({
    gameId: id,
    payload,
    auth: {
      uid: 'contrib-ronak23-uid',
      email: 'ronak23@iisertvm.ac.in',
      emailVerified: true,
      ownerEmail: DEFAULT_OWNER_EMAIL,
      contributorStatus: 'active',
      contributorUid: 'contrib-ronak23-uid',
    },
    projectId: 'aesthetic-rookery-66t0w',
    databaseId: 'ai-studio-remixronaksgamel-26f07e27-2962-46b8-9203-9c1ae463587b',
  });

  assert.equal(report.valid, true);
  assert.equal(report.failingConditions.length, 0);
  assert.equal(report.requiredFieldTypes.createdAt, 'firestore.FieldValue(serverTimestamp)');
  assert.equal(report.requiredFieldTypes.updatedAt, 'firestore.FieldValue(serverTimestamp)');
});
