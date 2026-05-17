import { getArticlePayload } from "../src/feedService.js";

export default async function handler(request, response) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");

  try {
    const forceRefresh = request.query?.refresh === "true";
    const payload = await getArticlePayload(forceRefresh);

    response.setHeader("Cache-Control", "s-maxage=720, stale-while-revalidate=1800");
    response.status(200).json(payload);
  } catch (error) {
    console.error(error);
    response.status(200).json({
      fetchedAt: Date.now(),
      articles: [],
      errors: [{ source: "Civic Lens", message: "Feed refresh failed. Try again shortly." }],
      sources: [],
      cached: false,
      degraded: true
    });
  }
}
