const TOPICS = [
  {
    id: "us-israel-war",
    title: "US-Israel War",
    kicker: "Conflict",
    description: "Israel, Gaza, Iran, hostages, ceasefires, US involvement, regional escalation, and military policy.",
    keywords: ["israel", "gaza", "hamas", "iran", "palestine", "palestinian", "hostage", "ceasefire", "netanyahu", "idf", "tehran", "hezbollah", "lebanon", "hormuz"]
  },
  {
    id: "ukraine-russia",
    title: "Ukraine-Russia",
    kicker: "War",
    description: "Battlefield updates, sanctions, NATO, European security, Russian politics, and Ukraine aid.",
    keywords: ["ukraine", "russia", "moscow", "kyiv", "zelensky", "putin", "nato", "crimea", "drone", "missile", "sanction"]
  },
  {
    id: "us-economy",
    title: "US Economy",
    kicker: "Money",
    description: "Jobs, inflation, tariffs, markets, federal spending, debt, wages, and household costs.",
    keywords: ["economy", "inflation", "jobs", "tariff", "market", "fed", "federal reserve", "budget", "deficit", "debt", "recession", "wages"]
  },
  {
    id: "oil-energy",
    title: "Oil and Energy",
    kicker: "Resources",
    description: "Oil prices, shipping lanes, energy security, climate policy, OPEC, sanctions, and supply shocks.",
    keywords: ["oil", "energy", "gas", "opec", "pipeline", "hormuz", "shipping", "crude", "climate", "renewable", "fuel"]
  },
  {
    id: "us-politics",
    title: "US Politics",
    kicker: "Power",
    description: "Congress, elections, courts, executive power, immigration, civil rights, and party coalitions.",
    keywords: ["trump", "biden", "congress", "senate", "republican", "democrat", "election", "campaign", "supreme court", "white house", "immigration"]
  },
  {
    id: "china-taiwan",
    title: "China and Taiwan",
    kicker: "Geopolitics",
    description: "Taiwan, China-US competition, trade pressure, military signaling, tech controls, and diplomacy.",
    keywords: ["china", "taiwan", "beijing", "xi", "semiconductor", "trade", "tariff", "south china sea", "pacific"]
  }
];

const state = {
  articles: [],
  sources: [],
  activeTopicId: getTopicIdFromPath(),
  filters: {
    search: "",
    perspective: "All"
  },
  fetchedAt: null
};

const homeView = document.querySelector("#homeView");
const topicView = document.querySelector("#topicView");
const topicGrid = document.querySelector("#topicGrid");
const briefing = document.querySelector("#briefing");
const articleCount = document.querySelector("#articleCount");
const topicArticleCount = document.querySelector("#topicArticleCount");
const lastUpdated = document.querySelector("#lastUpdated");
const topicLastUpdated = document.querySelector("#topicLastUpdated");
const refreshButton = document.querySelector("#refreshButton");
const searchInput = document.querySelector("#searchInput");
const perspectiveFilter = document.querySelector("#perspectiveFilter");
const pageTitle = document.querySelector("#pageTitle");
const pageEyebrow = document.querySelector("#pageEyebrow");
const currentTopicCrumb = document.querySelector("#currentTopicCrumb");
const topicDescription = document.querySelector("#topicDescription");

refreshButton.addEventListener("click", () => loadArticles(true));
searchInput.addEventListener("input", (event) => {
  state.filters.search = event.target.value.trim().toLowerCase();
  render();
});
perspectiveFilter.addEventListener("change", (event) => {
  state.filters.perspective = event.target.value;
  render();
});
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-route]");
  if (!link) return;

  event.preventDefault();
  history.pushState({}, "", link.href);
  state.activeTopicId = getTopicIdFromPath();
  state.filters.search = "";
  state.filters.perspective = "All";
  searchInput.value = "";
  render();
});
window.addEventListener("popstate", () => {
  state.activeTopicId = getTopicIdFromPath();
  state.filters.search = "";
  state.filters.perspective = "All";
  searchInput.value = "";
  render();
});

loadArticles();

async function loadArticles(force = false) {
  refreshButton.disabled = true;
  setLoadingText(force ? "Refreshing feeds..." : "Loading feeds...");

  try {
    const response = await fetch(`/api/articles${force ? "?refresh=true" : ""}`);
    const data = await response.json();
    state.articles = data.articles || [];
    state.sources = data.sources || [];
    state.fetchedAt = data.fetchedAt ? new Date(data.fetchedAt) : new Date();

    populatePerspectiveFilter();
    render();
  } catch (error) {
    setLoadingText("Could not load feeds");
    briefing.innerHTML = `<p class="empty-state">The local server is running, but the feed request failed: ${error.message}</p>`;
  } finally {
    refreshButton.disabled = false;
  }
}

function render() {
  const topic = getActiveTopic();
  updateShell(topic);

  if (!topic) {
    renderHome();
    return;
  }

  renderTopic(topic);
}

function renderHome() {
  homeView.hidden = false;
  topicView.hidden = true;
  topicGrid.innerHTML = "";

  for (const topic of TOPICS) {
    topicGrid.append(renderTopicCard(topic));
  }

  articleCount.textContent = `${state.articles.length} live stories from ${state.sources.length} sources`;
  lastUpdated.textContent = formatUpdated();
}

function renderTopic(topic) {
  homeView.hidden = true;
  topicView.hidden = false;
  currentTopicCrumb.textContent = topic.title;
  topicDescription.textContent = topic.description;

  populatePerspectiveFilter();

  const articles = getFilteredArticles(topic);
  const groups = groupByPerspective(articles);
  briefing.innerHTML = "";

  topicArticleCount.textContent = `${articles.length} matching stories across ${groups.length} perspectives`;
  topicLastUpdated.textContent = formatUpdated();

  if (!articles.length) {
    briefing.innerHTML = `<p class="empty-state">No matching stories yet. Try search terms like a country, leader, law, or company.</p>`;
    return;
  }

  for (const group of groups) {
    briefing.append(renderColumn(group));
  }
}

function renderTopicCard(topic) {
  const template = document.querySelector("#topicTemplate").content.cloneNode(true);
  const card = template.querySelector(".topic-card");
  const count = getTopicArticles(topic).length;

  card.href = `/topics/${topic.id}`;
  card.dataset.route = "true";
  template.querySelector(".topic-kicker").textContent = topic.kicker;
  template.querySelector("h2").textContent = topic.title;
  template.querySelector("p").textContent = topic.description;
  template.querySelector("strong").textContent = `${count} stories`;

  return card;
}

function populatePerspectiveFilter() {
  const topic = getActiveTopic();
  const articles = topic ? getTopicArticles(topic) : state.articles;
  const perspectives = unique(articles.map((article) => article.perspective)).sort();
  fillSelect(perspectiveFilter, ["All", ...perspectives], state.filters.perspective);
}

function fillSelect(select, values, selected) {
  select.innerHTML = "";
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value === "All" ? "All perspectives" : value;
    option.selected = value === selected;
    select.append(option);
  }
}

function getFilteredArticles(topic) {
  return getTopicArticles(topic).filter((article) => {
    const searchText = articleSearchText(article);
    const matchesSearch = !state.filters.search || searchText.includes(state.filters.search);
    const matchesPerspective = state.filters.perspective === "All" || article.perspective === state.filters.perspective;
    return matchesSearch && matchesPerspective;
  });
}

function getTopicArticles(topic) {
  return state.articles.filter((article) => {
    const searchText = articleSearchText(article);
    return topic.keywords.some((keyword) => searchText.includes(keyword));
  });
}

function articleSearchText(article) {
  return `${article.title} ${article.summary} ${article.source} ${article.topics.join(" ")}`.toLowerCase();
}

function groupByPerspective(articles) {
  const order = [
    "Left",
    "Center-left",
    "Center-left / public media",
    "Center",
    "Center / wire",
    "Center / international public media",
    "Center-right",
    "Right",
    "Global south / Middle East",
    "European public media"
  ];

  const groups = new Map();
  for (const article of articles) {
    if (!groups.has(article.perspective)) groups.set(article.perspective, []);
    groups.get(article.perspective).push(article);
  }

  return [...groups.entries()]
    .map(([name, items]) => ({ name, items }))
    .sort((a, b) => {
      const aIndex = order.indexOf(a.name);
      const bIndex = order.indexOf(b.name);
      return (aIndex === -1 ? 99 : aIndex) - (bIndex === -1 ? 99 : bIndex);
    });
}

function renderColumn(group) {
  const template = document.querySelector("#columnTemplate").content.cloneNode(true);
  const column = template.querySelector(".perspective-column");
  template.querySelector("h2").textContent = group.name;
  template.querySelector(".column-heading span").textContent = `${group.items.length} stories`;

  const list = template.querySelector(".article-list");
  group.items.slice(0, 12).forEach((article) => list.append(renderArticle(article)));
  return column;
}

function renderArticle(article) {
  const template = document.querySelector("#articleTemplate").content.cloneNode(true);
  const card = template.querySelector(".article-card");
  const link = template.querySelector("a");
  const time = template.querySelector("time");
  const summary = template.querySelector(".summary");
  const tags = template.querySelector(".tag-row");

  template.querySelector(".source").textContent = article.source;
  link.textContent = article.title;
  link.href = article.link || "#";
  time.textContent = formatDate(article.publishedAt);
  time.dateTime = article.publishedAt || "";
  summary.textContent = article.summary || "No summary was provided by the feed.";
  template.querySelector(".ideology").textContent = article.ideology;
  template.querySelector(".ownership").textContent = article.ownership;

  for (const topic of article.topics) {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = topic;
    tags.append(tag);
  }

  card.dataset.reliability = article.reliability;
  return card;
}

function updateShell(topic) {
  if (topic) {
    pageTitle.textContent = topic.title;
    pageEyebrow.textContent = `${topic.kicker} coverage by perspective`;
    updateSeo(
      `${topic.title} News by Perspective | Civic Lens`,
      `${topic.description} Compare live coverage by source perspective, ownership, and editorial lens.`,
      `/topics/${topic.id}`
    );
  } else {
    pageTitle.textContent = "Choose a topic";
    pageEyebrow.textContent = "Conflict, money, power, and policy";
    updateSeo(
      "Civic Lens | Compare News Coverage by Perspective",
      "Civic Lens groups live coverage of war, geopolitics, US politics, the economy, and energy by source perspective, ownership, and editorial lens.",
      "/"
    );
  }
}

function getActiveTopic() {
  return TOPICS.find((topic) => topic.id === state.activeTopicId) || null;
}

function getTopicIdFromPath() {
  const match = window.location.pathname.match(/^\/topics\/([^/]+)$/);
  return match?.[1] || null;
}

function updateSeo(title, description, path) {
  const url = `${window.location.origin}${path}`;
  document.title = title;
  setMeta("description", description);
  setMeta("twitter:title", title);
  setMeta("twitter:description", description);
  setProperty("og:title", title);
  setProperty("og:description", description);
  setProperty("og:url", url);
  document.querySelector("link[rel='canonical']").href = url;
}

function setMeta(name, content) {
  const tag = document.querySelector(`meta[name="${name}"]`);
  if (tag) tag.content = content;
}

function setProperty(property, content) {
  const tag = document.querySelector(`meta[property="${property}"]`);
  if (tag) tag.content = content;
}

function setLoadingText(text) {
  articleCount.textContent = text;
  topicArticleCount.textContent = text;
}

function formatUpdated() {
  if (!state.fetchedAt) return "";
  return `Updated ${state.fetchedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

function formatDate(value) {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No date";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}
