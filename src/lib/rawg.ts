import type { RawgSearchResult } from '../types/game';

export interface RawgLookupResponse {
  configured: boolean;
  results: RawgSearchResult[];
  error?: string;
}

/**
 * Searches the free personal-use RAWG Video Games Database API (up to 20,000 req/month).
 * 1. First attempts our Express proxy (/api/rawg/search) to avoid CORS issues and keep RAWG_API_KEY private.
 * 2. When deployed as a pure static SPA (e.g. Firebase Hosting Spark plan), falls back to
 *    VITE_RAWG_API_KEY if configured.
 * 3. Never fabricates results—clearly indicates when no API key is configured so the owner can paste URLs manually.
 */
export async function searchRawgGames(queryText: string): Promise<RawgLookupResponse> {
  const q = queryText.trim();
  if (!q) {
    return { configured: true, results: [] };
  }

  // Step 1: Try server proxy route (works in local dev & Node server)
  try {
    const proxyRes = await fetch(`/api/rawg/search?q=${encodeURIComponent(q)}`);
    const contentType = proxyRes.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const json = await proxyRes.json();
      if (proxyRes.ok && Array.isArray(json.results)) {
        return { configured: true, results: json.results };
      }
      if (json.configured === false) {
        // Fall through to check if VITE_RAWG_API_KEY was set for static client usage
        if (!import.meta.env.VITE_RAWG_API_KEY) {
          return {
            configured: false,
            results: [],
            error:
              json.error ||
              'RAWG API key is not configured yet. Add a free personal-use key or paste image URLs manually.',
          };
        }
      } else if (json.error) {
        return { configured: true, results: [], error: String(json.error) };
      }
    }
  } catch {
    // Proxy not available (e.g. static Firebase Hosting), continue to client key check
  }

  // Step 2: Optional static-hosting client key (free personal-use RAWG tier)
  const clientKey = import.meta.env.VITE_RAWG_API_KEY;
  if (!clientKey) {
    return {
      configured: false,
      results: [],
      error:
        'No free RAWG API key is configured. Get a free personal key at rawg.io/apidocs and add RAWG_API_KEY (or VITE_RAWG_API_KEY) to your .env file, or enter artwork URLs manually below.',
    };
  }

  try {
    const url = new URL('https://api.rawg.io/api/games');
    url.searchParams.set('key', clientKey);
    url.searchParams.set('search', q);
    url.searchParams.set('page_size', '8');

    const res = await fetch(url.toString());
    if (!res.ok) {
      return {
        configured: true,
        results: [],
        error: `RAWG API returned status ${res.status}. Please verify your free key or paste artwork URLs manually.`,
      };
    }

    const data = await res.json();
    const results: RawgSearchResult[] = Array.isArray(data.results)
      ? data.results.map((item: Record<string, unknown>) => ({
          rawgId: Number(item.id) || 0,
          title: typeof item.name === 'string' ? item.name : '',
          released: typeof item.released === 'string' ? item.released : '',
          releaseYear:
            typeof item.released === 'string' && /^\d{4}/.test(item.released)
              ? Number(item.released.slice(0, 4))
              : null,
          backgroundImage: typeof item.background_image === 'string' ? item.background_image : '',
          genres: Array.isArray(item.genres)
            ? item.genres
                .map((g: unknown) =>
                  typeof g === 'object' && g !== null && 'name' in g
                    ? String((g as { name: string }).name)
                    : ''
                )
                .filter(Boolean)
            : [],
          platforms: Array.isArray(item.platforms)
            ? item.platforms
                .map((p: unknown) => {
                  const obj = p as { platform?: { name?: string } };
                  return obj?.platform?.name || '';
                })
                .filter(Boolean)
            : [],
          shortScreenshots: Array.isArray(item.short_screenshots)
            ? item.short_screenshots
                .map((s: unknown) =>
                  typeof s === 'object' && s !== null && 'image' in s
                    ? String((s as { image: string }).image)
                    : ''
                )
                .filter(Boolean)
                .slice(0, 5)
            : [],
        }))
      : [];

    return { configured: true, results };
  } catch {
    return {
      configured: true,
      results: [],
      error:
        'Could not fetch directly from RAWG (browser CORS or network issue). You can run via the local proxy or paste cover artwork URLs manually.',
    };
  }
}
