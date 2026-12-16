import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveTitleMoodPalette,
  formatRgbString,
  harmonizeEditorialRgb,
  isCorsCanvasReadableUrl,
} from './colorExtraction';

test('deriveTitleMoodPalette returns deterministic theme-calibrated palettes', () => {
  const a = deriveTitleMoodPalette('Elden Ring', true);
  const b = deriveTitleMoodPalette('Elden Ring', true);
  const light = deriveTitleMoodPalette('Elden Ring', false);

  assert.deepEqual(a, b);
  assert.notEqual(a.primaryCss, light.primaryCss);
  assert.match(a.primaryCss, /^\d+ \d+ \d+$/);
});

test('harmonizeEditorialRgb softens extreme neon colors into muted botanical tones', () => {
  const softenedDark = harmonizeEditorialRgb({ r: 255, g: 0, b: 255 }, true);
  assert.ok(softenedDark.g > 80);
  assert.ok(softenedDark.r <= 255 && softenedDark.r >= 0);

  const softenedLight = harmonizeEditorialRgb({ r: 255, g: 255, b: 255 }, false);
  assert.ok(softenedLight.r < 230);
  assert.equal(
    formatRgbString(softenedLight),
    `${softenedLight.r} ${softenedLight.g} ${softenedLight.b}`
  );
});

test('isCorsCanvasReadableUrl skips third-party non-CORS hosts like media.rawg.io', () => {
  assert.equal(isCorsCanvasReadableUrl('https://media.rawg.io/media/games/b7d/test.jpg'), false);
  assert.equal(isCorsCanvasReadableUrl('https://images.unsplash.com/photo-123'), true);
  assert.equal(isCorsCanvasReadableUrl('data:image/png;base64,AAAA'), true);
  assert.equal(isCorsCanvasReadableUrl('/assets/cover.png'), true);
});
