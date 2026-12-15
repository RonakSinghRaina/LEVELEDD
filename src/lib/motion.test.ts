import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStaggerDelay,
  getCoverLayoutId,
  shouldShowIntro,
} from './motion';

test('computeStaggerDelay increases smoothly and caps at maxDelay', () => {
  assert.equal(computeStaggerDelay(0), 0);
  assert.equal(computeStaggerDelay(-2), 0);
  assert.equal(computeStaggerDelay(1), 0.045);
  assert.equal(computeStaggerDelay(3), 0.135);
  assert.equal(computeStaggerDelay(20), 0.28);
  assert.equal(computeStaggerDelay(100, 0.05, 0.3), 0.3);
});

test('shouldShowIntro runs once per fresh browser session, replays on reload, and respects query overrides', () => {
  assert.equal(shouldShowIntro(null, ''), true);
  assert.equal(shouldShowIntro('true', ''), false);
  assert.equal(shouldShowIntro('true', '', 'reload'), true);
  assert.equal(shouldShowIntro('true', '?autostart=1', 'reload'), false);
  assert.equal(shouldShowIntro(null, '?autostart=1'), false);
  assert.equal(shouldShowIntro(null, '?skipIntro=1'), false);
  assert.equal(shouldShowIntro('true', '?replayIntro=1'), true);
});

test('getCoverLayoutId isolates featured, shelf, recent, spotlight, and grid/journal covers', () => {
  assert.equal(getCoverLayoutId('elden-ring', 'card', true), 'game-cover-elden-ring');
  assert.equal(getCoverLayoutId('elden-ring', 'featured', true), 'featured-cover-elden-ring');
  assert.equal(getCoverLayoutId('elden-ring', 'shelf', true), 'shelf-cover-elden-ring');
  assert.equal(getCoverLayoutId('elden-ring', 'recent', true), 'recent-cover-elden-ring');
  assert.equal(getCoverLayoutId('elden-ring', 'spotlight', true), 'spotlight-cover-elden-ring');
  assert.equal(getCoverLayoutId('elden-ring', 'card', false), undefined);
  assert.equal(getCoverLayoutId('', 'card', true), undefined);
});
