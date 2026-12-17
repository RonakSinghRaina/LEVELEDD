import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampScrollVelocitySkew,
  computeTiltTransform,
  formatOdometerTokens,
  hasBackdropSettled,
  hasPointConverged,
  resolveScrambleFrame,
} from './effectHelpers';

test('computeTiltTransform bounds rotation and maps normalized pointer to glare coordinates', () => {
  const center = computeTiltTransform(0, 0, 4.5);
  assert.equal(center.rotateX, 0);
  assert.equal(center.rotateY, 0);
  assert.equal(center.glareX, 50);
  assert.equal(center.glareY, 50);

  const extreme = computeTiltTransform(5, -5, 4);
  assert.equal(extreme.rotateX, 4);
  assert.equal(extreme.rotateY, 4);
  assert.equal(extreme.glareX, 100);
  assert.equal(extreme.glareY, 0);
});

test('clampScrollVelocitySkew smoothly bounds velocity skew within maxSkewDeg', () => {
  assert.equal(clampScrollVelocitySkew(0, 1.8), 0);
  assert.ok(clampScrollVelocitySkew(200, 1.8) <= 1.8);
  assert.ok(clampScrollVelocitySkew(-200, 1.8) >= -1.8);
  assert.equal(clampScrollVelocitySkew(Number.NaN, 1.8), 0);
});

test('formatOdometerTokens splits digits and separators cleanly', () => {
  const tokens = formatOdometerTokens(1245, 0, true);
  assert.deepEqual(
    tokens.map((t) => ({ kind: t.kind, char: t.char })),
    [
      { kind: 'digit', char: '1' },
      { kind: 'separator', char: ',' },
      { kind: 'digit', char: '2' },
      { kind: 'digit', char: '4' },
      { kind: 'digit', char: '5' },
    ]
  );

  const decimalTokens = formatOdometerTokens(9.4, 1, false);
  assert.equal(decimalTokens[1].kind, 'separator');
  assert.equal(decimalTokens[1].char, '.');
  assert.equal(decimalTokens[2].digit, 4);
});

test('resolveScrambleFrame preserves punctuation and resolves cleanly at progress 1', () => {
  const label = '01 · THE ARCHIVE';
  const mid = resolveScrambleFrame(label, 0.5, 2);
  assert.equal(mid.length, label.length);
  assert.equal(mid[2], ' ');
  assert.equal(mid[3], '·');
  assert.equal(resolveScrambleFrame(label, 1, 8), label);
});

test('hasPointConverged detects settled pointer coordinates within threshold', () => {
  assert.equal(hasPointConverged(100, 200, 100.05, 199.95, 0.15), true);
  assert.equal(hasPointConverged(100, 200, 104, 200, 0.15), false);
  assert.equal(hasPointConverged(Number.NaN, 0, 10, 10), true);
});

test('hasBackdropSettled detects when shader transitions and drift have settled', () => {
  assert.equal(
    hasBackdropSettled({
      themeMix: 1,
      targetMix: 1,
      pointerX: 0.5,
      pointerY: 0.35,
      targetPointerX: 0.5005,
      targetPointerY: 0.35,
      primaryDelta: 0.1,
      secondaryDelta: 0.2,
    }),
    true
  );
  assert.equal(
    hasBackdropSettled({
      themeMix: 0.4,
      targetMix: 1,
      pointerX: 0.5,
      pointerY: 0.35,
      targetPointerX: 0.5,
      targetPointerY: 0.35,
      primaryDelta: 0,
      secondaryDelta: 0,
    }),
    false
  );
});

