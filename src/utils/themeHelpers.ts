export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'leveled_theme_v1';

export interface ThemeTokenPalette {
  canvas: string;
  band: string;
  stage: string;
  surface: string;
  surfaceHover: string;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  onAccent: string;
  gold: string;
  hairline: string;
}

/**
 * Dark Mode — Option A: Moody Sage & Smoked Charcoal-Olive
 * Deep matte charcoal canvas (#171717), smoked charcoal-olive stage (#1E201D),
 * and refined moody sage (#8FA184) strictly for fine accents, rings, labels, and borders.
 */
export const DARK_PALETTE: ThemeTokenPalette = {
  canvas: '#171717',
  band: '#1B1C1A',
  stage: '#1E201D',
  surface: '#20211F',
  surfaceHover: '#262825',
  ink: '#F1EEE8',
  inkMuted: '#A7A29E',
  inkSubtle: '#8C8882',
  accent: '#8FA184',
  accentHover: '#A4B59A',
  accentSoft: '#C8D0C1',
  onAccent: '#171717',
  gold: '#BDA36C',
  hairline: '#373936',
};

/**
 * Light Mode — Archival Limestone & Deep Botanical Lichen
 * Perceptually calibrated counterpart to Option A:
 * Warm mineral paper (#F4F2EC) eliminates pure-white glare; whisper sage-limestone (#E7E8E1)
 * echoes #1E201D as a gallery stage; deep botanical forest-sage (#3F5A45) preserves the
 * organic green identity while exceeding WCAG AA (7.0:1) on light archival surfaces.
 */
export const LIGHT_PALETTE: ThemeTokenPalette = {
  canvas: '#F4F2EC',
  band: '#ECEAE2',
  stage: '#E7E8E1',
  surface: '#F9F8F4',
  surfaceHover: '#FFFFFF',
  ink: '#1A1C19',
  inkMuted: '#5A5D57',
  inkSubtle: '#686B64',
  accent: '#3F5A45',
  accentHover: '#2F4735',
  accentSoft: '#2D4533',
  onAccent: '#F4F2EC',
  gold: '#7D5E1F',
  hairline: '#D4D2C8',
};

export interface ThemeChartPalette {
  grid: string;
  axis: string;
  tick: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  tooltipMuted: string;
  barPrimary: string;
  barSecondary: string;
  barTertiary: string;
  cursorFill: string;
  radarGrid: string;
  radarLabel: string;
  radarSeries: readonly string[];
  ringTrack: string;
  ringFill: string;
  ringGold: string;
  ringMuted: string;
}

export function getThemePalette(theme: ThemeMode): ThemeTokenPalette {
  return theme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
}

export function getThemeChartPalette(theme: ThemeMode): ThemeChartPalette {
  if (theme === 'light') {
    return {
      grid: '#D8D6CC',
      axis: '#C8C6BC',
      tick: '#5A5D57',
      tooltipBg: '#F9F8F4',
      tooltipBorder: '#D4D2C8',
      tooltipText: '#1A1C19',
      tooltipMuted: '#5A5D57',
      barPrimary: '#3F5A45',
      barSecondary: '#657D68',
      barTertiary: '#7D5E1F',
      cursorFill: 'rgba(63, 90, 69, 0.08)',
      radarGrid: '#D4D2C8',
      radarLabel: '#5A5D57',
      radarSeries: ['#3F5A45', '#7D5E1F', '#5E6E78', '#8F584D'],
      ringTrack: 'rgba(26, 28, 25, 0.14)',
      ringFill: '#3F5A45',
      ringGold: '#7D5E1F',
      ringMuted: '#686B64',
    };
  }

  return {
    grid: '#373936',
    axis: '#373936',
    tick: '#A7A29E',
    tooltipBg: '#171717',
    tooltipBorder: '#373936',
    tooltipText: '#F1EEE8',
    tooltipMuted: '#A7A29E',
    barPrimary: '#8FA184',
    barSecondary: '#6D7E64',
    barTertiary: '#BDA36C',
    cursorFill: 'rgba(143, 161, 132, 0.08)',
    radarGrid: '#373936',
    radarLabel: '#A7A29E',
    radarSeries: ['#8FA184', '#BDA36C', '#93A3B0', '#C48B7E'],
    ringTrack: 'rgba(241, 238, 232, 0.14)',
    ringFill: '#8FA184',
    ringGold: '#BDA36C',
    ringMuted: '#A7A29E',
  };
}

export function resolveInitialTheme(storedValue: string | null | undefined): ThemeMode {
  if (storedValue === 'light' || storedValue === 'dark') {
    return storedValue;
  }
  return 'dark';
}

export function getNextTheme(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

function linearizeChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

export function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    throw new Error(`Expected 6-digit hex color, got "${hex}"`);
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const l1 = hexToRelativeLuminance(hexA);
  const l2 = hexToRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
