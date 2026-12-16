export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface AtmosphericPalette {
  primary: RgbColor;
  secondary: RgbColor;
  primaryCss: string;
  secondaryCss: string;
}

const DARK_MINERAL_PRESETS: readonly [RgbColor, RgbColor][] = [
  [
    { r: 143, g: 161, b: 132 }, // Moody Sage (#8FA184)
    { r: 189, g: 163, b: 108 }, // Antique Gold (#BDA36C)
  ],
  [
    { r: 158, g: 162, b: 156 }, // Neutral Pewter Mist
    { r: 182, g: 158, b: 118 }, // Burnished Brass
  ],
  [
    { r: 148, g: 160, b: 142 }, // Soft Lichen Mist
    { r: 164, g: 164, b: 168 }, // Graphite Mist
  ],
];

const LIGHT_MINERAL_PRESETS: readonly [RgbColor, RgbColor][] = [
  [
    { r: 63, g: 90, b: 69 }, // Botanical Lichen (#3F5A45)
    { r: 125, g: 94, b: 31 }, // Deep Ochre (#7D5E1F)
  ],
  [
    { r: 72, g: 96, b: 84 }, // Slate Moss
    { r: 135, g: 108, b: 62 }, // Travertine Brass
  ],
  [
    { r: 80, g: 98, b: 66 }, // Olive Grove
    { r: 96, g: 114, b: 106 }, // Limestone Sage
  ],
];

function hashTitle(title: string): number {
  let hash = 2166136261;
  for (let i = 0; i < title.length; i += 1) {
    hash ^= title.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Harmonizes an arbitrary sampled RGB color into LEVELED's muted editorial
 * mineral gamut so ambient halos complement Option A / Archival Limestone
 * without garish neon saturation.
 */
export function harmonizeEditorialRgb(rgb: RgbColor, isDark: boolean): RgbColor {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clampByte(rgb.r);
  const g = clampByte(rgb.g);
  const b = clampByte(rgb.b);

  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // Pull color 55% toward theme-matched neutral anchor (warm pewter in dark mode, botanical lichen in light mode)
  const anchor: RgbColor = isDark
    ? { r: 172, g: 168, b: 160 }
    : { r: 63, g: 90, b: 69 };

  let mr = r * 0.45 + anchor.r * 0.55;
  let mg = g * 0.45 + anchor.g * 0.55;
  let mb = b * 0.45 + anchor.b * 0.55;

  if (isDark && luma < 0.35) {
    mr = mr * 0.7 + 168 * 0.3;
    mg = mg * 0.7 + 165 * 0.3;
    mb = mb * 0.7 + 158 * 0.3;
  } else if (!isDark && luma > 0.7) {
    mr = mr * 0.75 + 63 * 0.25;
    mg = mg * 0.75 + 90 * 0.25;
    mb = mb * 0.75 + 69 * 0.25;
  }

  return {
    r: clampByte(mr),
    g: clampByte(mg),
    b: clampByte(mb),
  };
}

export function formatRgbString(rgb: RgbColor): string {
  return `${Math.round(rgb.r)} ${Math.round(rgb.g)} ${Math.round(rgb.b)}`;
}

export function deriveTitleMoodPalette(
  title: string,
  isDark: boolean
): AtmosphericPalette {
  const presets = isDark ? DARK_MINERAL_PRESETS : LIGHT_MINERAL_PRESETS;
  const idx = title.trim() ? hashTitle(title.trim()) % presets.length : 0;
  const [primary, secondary] = presets[idx];
  return {
    primary,
    secondary,
    primaryCss: formatRgbString(primary),
    secondaryCss: formatRgbString(secondary),
  };
}

const extractionCache = new Map<string, AtmosphericPalette>();

const CORS_SAFE_HOSTS = new Set([
  'images.unsplash.com',
  'upload.wikimedia.org',
  'commons.wikimedia.org',
]);

export function isCorsCanvasReadableUrl(imageUrl: string): boolean {
  const trimmed = imageUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return true;
  }
  try {
    const parsed = new URL(
      trimmed,
      typeof window !== 'undefined' ? window.location.origin : 'https://localhost'
    );
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return true;
    }
    return CORS_SAFE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Attempts to sample a muted dominant tone from cover artwork via an offscreen canvas.
 * Only performs CORS canvas reads on same-origin, inline, or known CORS-enabled hosts
 * so third-party hosts without Access-Control-Allow-Origin never emit browser console errors.
 */
export async function extractAtmosphericPalette(
  imageUrl: string | undefined,
  title: string,
  isDark: boolean
): Promise<AtmosphericPalette> {
  const fallback = deriveTitleMoodPalette(title, isDark);
  if (!imageUrl || typeof document === 'undefined') {
    return fallback;
  }

  const cacheKey = `${isDark ? 'd' : 'l'}:${imageUrl}`;
  const cached = extractionCache.get(cacheKey);
  if (cached) return cached;

  if (!isCorsCanvasReadableUrl(imageUrl)) {
    extractionCache.set(cacheKey, fallback);
    return fallback;
  }

  return new Promise<AtmosphericPalette>((resolve) => {
    let settled = false;
    const finish = (palette: AtmosphericPalette) => {
      if (settled) return;
      settled = true;
      extractionCache.set(cacheKey, palette);
      resolve(palette);
    };

    const timer = window.setTimeout(() => finish(fallback), 1600);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 6;
        canvas.height = 6;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          finish(fallback);
          return;
        }
        ctx.drawImage(img, 0, 0, 6, 6);
        const { data } = ctx.getImageData(0, 0, 6, 6);
        let r1 = 0;
        let g1 = 0;
        let b1 = 0;
        let c1 = 0;
        let r2 = 0;
        let g2 = 0;
        let b2 = 0;
        let c2 = 0;

        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3];
          if (alpha < 128) continue;
          const pixelIndex = i / 4;
          if (pixelIndex < 18) {
            r1 += data[i];
            g1 += data[i + 1];
            b1 += data[i + 2];
            c1 += 1;
          } else {
            r2 += data[i];
            g2 += data[i + 1];
            b2 += data[i + 2];
            c2 += 1;
          }
        }

        if (c1 === 0 && c2 === 0) {
          finish(fallback);
          return;
        }

        const primary = harmonizeEditorialRgb(
          c1 > 0
            ? { r: r1 / c1, g: g1 / c1, b: b1 / c1 }
            : { r: r2 / c2, g: g2 / c2, b: b2 / c2 },
          isDark
        );
        const secondary = harmonizeEditorialRgb(
          c2 > 0
            ? { r: r2 / c2, g: g2 / c2, b: b2 / c2 }
            : fallback.secondary,
          isDark
        );

        finish({
          primary,
          secondary,
          primaryCss: formatRgbString(primary),
          secondaryCss: formatRgbString(secondary),
        });
      } catch {
        // SecurityError when image host lacks CORS headers -> silent fallback
        finish(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finish(fallback);
    };

    img.src = imageUrl;
  });
}
