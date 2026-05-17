import { SOURCES } from "./sources.js";

const CACHE_TTL_MS = 1000 * 60 * 12;
const FEED_TIMEOUT_MS = Number(process.env.FEED_TIMEOUT_MS || 3500);
const MAX_ARTICLES = Number(process.env.MAX_ARTICLES || 180);

let feedCache = {
  fetchedAt: 0,
  articles: [],
  errors: []
};

export async function getArticlePayload(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && now - feedCache.fetchedAt < CACHE_TTL_MS) {
    return {
      ...feedCache,
      sources: SOURCES,
      cached: true
    };
  }

  const results = await Promise.allSettled(SOURCES.map(fetchSource));
  const articles = [];
  const errors = [];

  for (const result of results) {
    if (result.status === "fulfilled") {
      articles.push(...result.value.articles);
      if (result.value.error) errors.push(result.value.error);
    } else {
      errors.push({ source: "unknown", message: result.reason?.message || "Feed failed" });
    }
  }

  const unique = dedupeArticles(articles)
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
    .slice(0, MAX_ARTICLES);

  feedCache = {
    fetchedAt: now,
    articles: unique,
    errors
  };

  return {
    ...feedCache,
    sources: SOURCES,
    cached: false
  };
}

export function getSourcesPayload() {
  return { sources: SOURCES };
}

async function fetchSource(source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);

  try {
    const response = await fetch(source.feedUrl, {
      headers: {
        "user-agent": "CivicLens/0.1 (+https://civiclens.app; RSS reader)"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      return {
        articles: [],
        error: { source: source.name, message: `HTTP ${response.status}` }
      };
    }

    const xml = await response.text();
    const items = parseFeed(xml);
    return {
      articles: items.map((item) => enrichArticle(item, source)).filter((article) => article.title)
    };
  } catch (error) {
    return {
      articles: [],
      error: {
        source: source.name,
        message: error.name === "AbortError" ? `Request timed out after ${FEED_TIMEOUT_MS}ms` : error.message
      }
    };
  } finally {
    clearTimeout(timeout);
  }
}

function parseFeed(xml) {
  const itemBlocks = matchBlocks(xml, "item");
  const entryBlocks = matchBlocks(xml, "entry");
  const blocks = itemBlocks.length ? itemBlocks : entryBlocks;

  return blocks.map((block) => ({
    title: pickTag(block, ["title"]),
    link: pickLink(block),
    description: stripHtml(pickTag(block, ["description", "summary", "content:encoded", "content"])),
    publishedAt: pickTag(block, ["pubDate", "published", "updated", "dc:date"])
  }));
}

function matchBlocks(xml, tag) {
  const re = new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, "gi");
  return xml.match(re) || [];
}

function pickTag(block, names) {
  for (const name of names) {
    const re = new RegExp(`<${escapeRegExp(name)}\\b[^>]*>([\\s\\S]*?)<\\/${escapeRegExp(name)}>`, "i");
    const match = block.match(re);
    if (match?.[1]) return decodeEntities(match[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim());
  }
  return "";
}

function pickLink(block) {
  const rssLink = pickTag(block, ["link"]);
  if (rssLink && !rssLink.includes("<")) return rssLink.trim();

  const atomLink = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i);
  return atomLink?.[1] ? decodeEntities(atomLink[1]) : "";
}

function enrichArticle(item, source) {
  const text = `${item.title} ${item.description}`.toLowerCase();
  const topics = detectTopics(text);

  return {
    id: stableId(`${source.name}:${item.link || item.title}`),
    title: item.title,
    link: item.link,
    summary: item.description,
    publishedAt: normalizeDate(item.publishedAt),
    source: source.name,
    country: source.country,
    ownership: source.ownership,
    perspective: source.perspective,
    ideology: source.ideology,
    reliability: source.reliability,
    topics,
    isPriority: topics.some((topic) => ["War", "Geopolitics", "US Politics"].includes(topic))
  };
}

function detectTopics(text) {
  const topicRules = [
    ["War", /\b(war|missile|airstrike|strike|ceasefire|invasion|troops|military|battle|drone|hostage|gaza|ukraine|russia|israel|iran|nato|defence|defense)\b/],
    ["Geopolitics", /\b(china|taiwan|nato|sanction|diplomacy|foreign policy|summit|united nations|border|trade war|geopolitical)\b/],
    ["US Politics", /\b(congress|senate|house republican|house democrat|white house|supreme court|election|campaign|trump|biden|president|governor)\b/],
    ["Economy", /\b(inflation|markets|federal reserve|jobs report|tariff|oil prices|recession|budget|deficit)\b/],
    ["Civil Rights", /\b(immigration|abortion|voting rights|protest|police|free speech|civil rights|lgbtq)\b/]
  ];

  const matches = topicRules.filter(([, rule]) => rule.test(text)).map(([topic]) => topic);
  return matches.length ? matches : ["General"];
}

function dedupeArticles(articles) {
  const seen = new Set();
  const unique = [];

  for (const article of articles) {
    const key = article.link || article.title.toLowerCase().replace(/\W+/g, " ");
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(article);
  }

  return unique;
}

function stripHtml(value) {
  return decodeEntities(value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}

function decodeEntities(value) {
  return value
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([a-f0-9]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/");
}

function normalizeDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function stableId(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
