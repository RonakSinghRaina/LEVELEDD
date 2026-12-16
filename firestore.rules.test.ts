/**
 * LEVELED — Firestore Security Rules Verification Suite (Phase 0 TDD)
 *
 * Covers the Dirty Dozen+ adversarial payloads across all 5 collections:
 *   /games/{gameId}, /contributors/{emailKey}, /gameRevisions/{revisionId},
 *   /wishlist/{itemId}, and /settings/{settingId}.
 *
 * Static structural & blueprint-synchronicity assertions run directly via:
 *   npx --yes tsx --test firestore.rules.test.ts
 *
 * Note: Full live Firestore Rules Emulator execution requires Java (JRE) and
 * `@firebase/rules-unit-testing` (`firebase emulators:exec --only firestore`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

export const DIRTY_DOZEN_PAYLOADS = [
  {
    id: 1,
    name: 'Unapproved verified user creating a game',
    collection: '/games/stranger-game',
    actor: { uid: 'stranger-uid', email: 'stranger@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified owner email spoofing',
    collection: '/games/spoof-game',
    actor: { uid: 'spoof-uid', email: 'ronaksingh3024@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Revoked contributor attempting to write',
    collection: '/games/revoked-game',
    actor: { uid: 'revoked-uid', email: 'revoked@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Contributor attempting to edit or delete another author review',
    collection: '/games/owner-game',
    actor: { uid: 'friend-a-uid', email: 'frienda@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Contributor spoofing ownerId or createdByUid on create',
    collection: '/games/hijack-game',
    actor: { uid: 'friend-a-uid', email: 'frienda@example.com', email_verified: true },
    payload: { ownerId: 'owner-uid', createdByUid: 'owner-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Contributor mutating ownership or createdAt on update',
    collection: '/games/friend-a-game',
    actor: { uid: 'friend-a-uid', email: 'frienda@example.com', email_verified: true },
    payload: { createdByUid: 'owner-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Non-owner listing /contributors or reading another contributor email doc (PII leak)',
    collection: '/contributors/friendb@example.com',
    actor: { uid: 'friend-a-uid', email: 'frienda@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Contributor self-promoting status or altering displayName in /contributors',
    collection: '/contributors/frienda@example.com',
    actor: { uid: 'friend-a-uid', email: 'frienda@example.com', email_verified: true },
    payload: { status: 'active', displayName: 'Admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unapproved user writing to /wishlist or /settings/featured',
    collection: '/wishlist/wish-1',
    actor: { uid: 'stranger-uid', email: 'stranger@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Updating or deleting immutable /gameRevisions or unapproved user reading revisions',
    collection: '/gameRevisions/rev-1',
    actor: { uid: 'owner-uid', email: 'ronaksingh3024@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Shadow field injection (undeclared ghost field)',
    collection: '/games/ghost-1',
    actor: { uid: 'owner-uid', email: 'ronaksingh3024@gmail.com', email_verified: true },
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Resource poisoning (oversized ID / string / list) or forged timestamp',
    collection: '/games/' + 'a'.repeat(200),
    actor: { uid: 'friend-a-uid', email: 'frienda@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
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
  // Ensure no function call expressions are interpolated inside $(...) path segments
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

test('wishlist and settings collections allow writes for verified owner and active contributors only', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const wishlistBlock = rules.slice(rules.indexOf('match /wishlist/{itemId}'), rules.indexOf('match /settings/{settingId}'));
  const settingsBlock = rules.slice(rules.indexOf('match /settings/{settingId}'));
  assert.match(wishlistBlock, /allow create:\s*if isOwnerOrContributor\(\)/);
  assert.match(wishlistBlock, /allow update:\s*if isOwnerOrContributor\(\)/);
  assert.match(wishlistBlock, /allow delete:\s*if isOwnerOrContributor\(\)/);
  assert.match(settingsBlock, /allow create:\s*if isOwnerOrContributor\(\)/);
  assert.match(settingsBlock, /allow update:\s*if isOwnerOrContributor\(\)/);
  assert.match(settingsBlock, /allow delete:\s*if isOwnerOrContributor\(\)/);
});

test('games update enforces validation blueprint, immutability, creator-only contributor edits, and affectedKeys allowlists', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const gamesBlock = rules.slice(rules.indexOf('match /games/{gameId}'), rules.indexOf('match /contributors/{emailKey}'));
  assert.match(gamesBlock, /isValidGame\(incoming\(\), gameId\)/);
  assert.match(gamesBlock, /incoming\(\)\.id == existing\(\)\.id/);
  assert.match(gamesBlock, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(gamesBlock, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(gamesBlock, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(gamesBlock, /isApprovedContributor\(\)\s*&& isDocCreator\(existing\(\)\)/);
  assert.match(gamesBlock, /affectedKeys\(\)\.hasOnly\(/);
});
