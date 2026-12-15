/**
 * Vercel Serverless Function for /api/rawg/search
 * Mirrors the Express proxy in server.ts so RAWG_API_KEY stays server-side on Vercel.
 */

interface RawgGenre {
  name?: unknown;
}

interface RawgPlatformWrapper {
  platform?: {
    name?: unknown;
  };
}

interface RawgScreenshot {
  image?: unknown;
}

interface RawgGameItem {
  id?: unknown;
  name?: unknown;
  released?: unknown;
  background_image?: unknown;
  genres?: RawgGenre[];
  platforms?: RawgPlatformWrapper[];
  short_screenshots?: RawgScreenshot[];
}

function getServerEnv(key: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key];
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? 's-maxage=300, stale-while-revalidate=600' : 'no-store',
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  const requestUrl = new URL(request.url);
  const query = (requestUrl.searchParams.get('q') || '').trim();

  if (!query || query.length > 120) {
    return jsonResponse(
      { error: 'Please provide a valid search query (1-120 characters).' },
      400
    );
  }

  const apiKey = getServerEnv('RAWG_API_KEY') || getServerEnv('VITE_RAWG_API_KEY');
  if (!apiKey) {
    return jsonResponse(
      {
        configured: false,
        error:
          'RAWG API key is not configured. Add a free personal-use RAWG_API_KEY in Vercel Environment Variables, or enter artwork URLs manually.',
      },
      503
    );
  }

  try {
    const rawgUrl = new URL('https://api.rawg.io/api/games');
    rawgUrl.searchParams.set('key', apiKey);
    rawgUrl.searchParams.set('search', query);
    rawgUrl.searchParams.set('page_size', '8');

    const response = await fetch(rawgUrl.toString(), {
      headers: { 'User-Agent': 'Leveled/1.0 (Personal Gaming Journal)' },
    });

    if (!response.ok) {
      return jsonResponse(
        {
          configured: true,
          error: `RAWG lookup failed with status ${response.status}. You can still paste image URLs manually.`,
        },
        response.status
      );
    }

    const data = (await response.json()) as { results?: RawgGameItem[] };
    const results = Array.isArray(data.results)
      ? data.results.map((item) => ({
          rawgId: item.id,
          title: typeof item.name === 'string' ? item.name : '',
          released: typeof item.released === 'string' ? item.released : '',
          releaseYear:
            typeof item.released === 'string' && /^\d{4}/.test(item.released)
              ? Number(item.released.slice(0, 4))
              : null,
          backgroundImage:
            typeof item.background_image === 'string' ? item.background_image : '',
          genres: Array.isArray(item.genres)
            ? item.genres
                .map((g) => (typeof g?.name === 'string' ? g.name : ''))
                .filter(Boolean)
            : [],
          platforms: Array.isArray(item.platforms)
            ? item.platforms
                .map((p) => (typeof p?.platform?.name === 'string' ? p.platform.name : ''))
                .filter(Boolean)
            : [],
          shortScreenshots: Array.isArray(item.short_screenshots)
            ? item.short_screenshots
                .map((s) => (typeof s?.image === 'string' ? s.image : ''))
                .filter(Boolean)
                .slice(0, 5)
            : [],
        }))
      : [];

    return jsonResponse({
      configured: true,
      attribution: 'Data and artwork provided by RAWG (https://rawg.io/)',
      results,
    });
  } catch {
    return jsonResponse(
      {
        configured: true,
        error: 'Unable to reach RAWG API right now. Please enter artwork URLs manually.',
      },
      502
    );
  }
}
