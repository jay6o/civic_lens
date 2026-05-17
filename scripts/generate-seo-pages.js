import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { TOPICS } from "../public/topics.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = join(__dirname, "..");
const publicDir = join(rootDir, "public");
const siteUrl = (process.env.SITE_URL || "https://civic-lens.vercel.app").replace(/\/$/, "");

const baseHtml = await readFile(join(publicDir, "index.html"), "utf8");

await Promise.all(TOPICS.map(writeTopicPage));
await writeSitemap();
await writeRobots();

async function writeTopicPage(topic) {
  const path = `/topics/${topic.id}`;
  const title = `${topic.title} News by Perspective | Civic Lens`;
  const description = `${topic.description} Compare live coverage by source perspective, ownership, and editorial lens.`;
  const html = applySeo(baseHtml, {
    title,
    description,
    url: `${siteUrl}${path}`,
    eyebrow: `${topic.kicker} coverage by perspective`,
    h1: topic.title
  });

  const dir = join(publicDir, "topics", topic.id);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), html);
}

async function writeSitemap() {
  const topicUrls = TOPICS.map((topic) => sitemapUrl(`${siteUrl}/topics/${topic.id}`, "hourly", "0.8")).join("\n");
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrl(`${siteUrl}/`, "hourly", "1.0")}
${topicUrls}
</urlset>
`;

  await writeFile(join(publicDir, "sitemap.xml"), sitemap);
}

async function writeRobots() {
  await writeFile(
    join(publicDir, "robots.txt"),
    `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`
  );
}

function applySeo(html, { title, description, url, eyebrow, h1 }) {
  return html
    .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${escapeHtml(description)}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/, `<link rel="canonical" href="${escapeHtml(url)}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escapeHtml(description)}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/, `<meta property="og:url" content="${escapeHtml(url)}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${escapeHtml(description)}" />`)
    .replace(/<p class="eyebrow" id="pageEyebrow">.*?<\/p>/, `<p class="eyebrow" id="pageEyebrow">${escapeHtml(eyebrow)}</p>`)
    .replace(/<h1 id="pageTitle">.*?<\/h1>/, `<h1 id="pageTitle">${escapeHtml(h1)}</h1>`);
}

function sitemapUrl(loc, changefreq, priority) {
  return `  <url>
    <loc>${escapeHtml(loc)}</loc>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
