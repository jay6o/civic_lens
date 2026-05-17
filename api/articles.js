import { getArticlePayload } from "../src/feedService.js";

export default async function handler(request, response) {
  try {
    const forceRefresh = request.query?.refresh === "true";
    const payload = await getArticlePayload(forceRefresh);

    response.setHeader("Cache-Control", "s-maxage=720, stale-while-revalidate=1800");
    response.status(200).json(payload);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: "Unable to load news feeds" });
  }
}
