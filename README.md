# Civic Lens

Civic Lens aggregates public news feeds, groups stories by source perspective, and highlights war, US politics, geopolitics, the economy, and energy coverage.

The app does not claim to identify objective truth. It helps readers compare framing across source ownership, ideology, country, and editorial perspective.

## Run

```bash
npm run dev
```

Open http://localhost:5174.

## Deploy to Vercel

1. Push this project to a GitHub repository.
2. Import the repository in Vercel.
3. Set `SITE_URL` in Vercel to your production URL, for example `https://your-domain.com`.
4. Use the default build command, `npm run build`. Vercel will serve `public/` and deploy `api/articles.js` and `api/sources.js` as serverless functions.

The `vercel.json` file rewrites `/topics/:topic` to the app shell so clean topic URLs work after refresh.

Enable **Web Analytics** in the Vercel project dashboard after deployment. The app includes the Vercel analytics script in `public/index.html`, and generated topic pages inherit it during `npm run build`.

## How It Works

- `src/feedService.js` fetches configured public RSS/Atom feeds and caches results for 12 minutes.
- `server.js` runs the same API locally.
- `api/` contains Vercel serverless functions.
- `public/assets/client.js` contains the browser app.
- `src/sources.js` stores source metadata: perspective, ideology, ownership, country, reliability, and feed URL.
- The frontend groups articles by perspective and lets users filter by search, topic, and source perspective.

## Extending Sources

Add a new object to `src/sources.js`:

```js
{
  name: "Example News",
  country: "US",
  perspective: "Center",
  ideology: "Institutional",
  ownership: "Example Media Co.",
  reliability: "Medium-high",
  feedUrl: "https://example.com/rss"
}
```

Prefer RSS feeds, official APIs, or licensed data partnerships over full-page scraping. Many large outlets restrict scraping in their terms or block automated clients.
