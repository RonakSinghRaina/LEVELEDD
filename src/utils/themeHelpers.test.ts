import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DARK_PALETTE,
  LIGHT_PALETTE,
  computeContrastRatio,
  getNextTheme,
  getThemeChartPalette,
  getThemePalette,
  resolveInitialTheme,
} from './themeHelpers';

test('resolveInitialTheme defaults to dark Option A and honors valid stored values', () => {
  assert.equal(resolveInitialTheme(null), 'dark');
  assert.equal(resolveInitialTheme(undefined), 'dark');
  assert.equal(resolveInitialTheme('invalid'), 'dark');
  assert.equal(resolveInitialTheme('light'), 'light');
  assert.equal(resolveInitialTheme('dark'), 'dark');
});

test('getNextTheme toggles cleanly between dark and light', () => {
  assert.equal(getNextTheme('dark'), 'light');
  assert.equal(getNextTheme('light'), 'dark');
});

test('Dark Mode preserves pure neutral charcoal surfaces with Moody Sage Green accents and meets WCAG AA contrast', () => {
  const p = getThemePalette('dark');
  assert.equal(p.canvas, '#171717');
  assert.equal(p.stage, '#1E1E1E');
  assert.equal(p.surface, '#212121');
  assert.equal(p.accent, '#8FA184');
  assert.equal(p.gold, '#BDA36C');

  assert.ok(computeContrastRatio(p.ink, p.canvas) >= 12, 'primary ink on dark canvas');
  assert.ok(computeContrastRatio(p.inkMuted, p.canvas) >= 4.5, 'muted ink on dark canvas');
  assert.ok(computeContrastRatio(p.inkSubtle, p.canvas) >= 4.5, 'subtle ink on dark canvas');
  assert.ok(computeContrastRatio(p.accent, p.canvas) >= 4.5, 'sage green accent on dark canvas');
  assert.ok(computeContrastRatio(p.accent, p.stage) >= 4.5, 'sage green accent on charcoal stage');
  assert.ok(computeContrastRatio(p.onAccent, p.accent) >= 4.5, 'CTA text on filled sage green button');
  assert.ok(computeContrastRatio(p.gold, p.canvas) >= 4.5, 'gold accent on dark canvas');
});

test('Light Mode Archival Limestone & Deep Botanical Sage meets WCAG AA contrast across all text & accent pairs', () => {
  const p = getThemePalette('light');
  assert.equal(p.canvas, LIGHT_PALETTE.canvas);

  assert.ok(computeContrastRatio(p.ink, p.canvas) >= 10, 'primary ink on archival paper canvas');
  assert.ok(computeContrastRatio(p.ink, p.stage) >= 10, 'primary ink on limestone stage');
  assert.ok(computeContrastRatio(p.inkMuted, p.canvas) >= 4.5, 'muted ink on archival paper');
  assert.ok(computeContrastRatio(p.inkMuted, p.stage) >= 4.5, 'muted ink on limestone stage');
  assert.ok(computeContrastRatio(p.inkSubtle, p.canvas) >= 4.5, 'subtle ink on archival paper');
  assert.ok(computeContrastRatio(p.accent, p.canvas) >= 4.5, 'deep botanical sage on archival paper');
  assert.ok(computeContrastRatio(p.accent, p.stage) >= 4.5, 'deep botanical sage on limestone stage');
  assert.ok(computeContrastRatio(p.onAccent, p.accent) >= 4.5, 'warm alabaster ink on deep sage CTA');
  assert.ok(computeContrastRatio(p.gold, p.canvas) >= 4.5, 'burnished bronze on archival paper');
});

test('getThemeChartPalette provides distinct dark and light palettes for charts and rating rings', () => {
  const darkCharts = getThemeChartPalette('dark');
  const lightCharts = getThemeChartPalette('light');

  assert.equal(darkCharts.barPrimary, DARK_PALETTE.accent);
  assert.equal(lightCharts.barPrimary, LIGHT_PALETTE.accent);
  assert.notEqual(darkCharts.tooltipBg, lightCharts.tooltipBg);
  assert.equal(darkCharts.radarSeries.length, 4);
  assert.equal(lightCharts.radarSeries.length, 4);
});
