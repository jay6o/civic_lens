import { getSourcesPayload } from "../src/feedService.js";

export default function handler(_request, response) {
  response.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
  response.status(200).json(getSourcesPayload());
}
