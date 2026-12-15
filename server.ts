import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Free personal-use RAWG API proxy route (avoids browser CORS issues while keeping RAWG_API_KEY private)
  app.get('/api/rawg/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query || query.length > 120) {
      res.status(400).json({ error: 'Please provide a valid search query (1-120 characters).' });
      return;
    }

    const apiKey = process.env.RAWG_API_KEY || process.env.VITE_RAWG_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        configured: false,
        error: 'RAWG API key is not configured. Add a free personal-use RAWG_API_KEY to your .env file, or enter artwork URLs manually.',
      });
      return;
    }

    try {
      const url = new URL('https://api.rawg.io/api/games');
      url.searchParams.set('key', apiKey);
      url.searchParams.set('search', query);
      url.searchParams.set('page_size', '8');

      const response = await fetch(url.toString(), {
        headers: { 'User-Agent': 'Leveled/1.0 (Personal Gaming Journal)' },
      });

      if (!response.ok) {
        res.status(response.status).json({
          configured: true,
          error: `RAWG lookup failed with status ${response.status}. You can still paste image URLs manually.`,
        });
        return;
      }

      const data = await response.json();
      const results = Array.isArray(data.results)
        ? data.results.map((item: Record<string, unknown>) => ({
            rawgId: item.id,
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
                    typeof g === 'object' && g !== null && 'name' in g ? String((g as { name: string }).name) : ''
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
                    typeof s === 'object' && s !== null && 'image' in s ? String((s as { image: string }).image) : ''
                  )
                  .filter(Boolean)
                  .slice(0, 5)
              : [],
          }))
        : [];

      res.json({
        configured: true,
        attribution: 'Data and artwork provided by RAWG (https://rawg.io/)',
        results,
      });
    } catch {
      res.status(502).json({
        configured: true,
        error: 'Unable to reach RAWG API right now. Please enter artwork URLs manually.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Leveled server running on http://localhost:${PORT}`);
  });
}

startServer();
