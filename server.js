import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { getArticlePayload, getSourcesPayload } from "./src/feedService.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(__dirname, "public");
const PORT = Number(process.env.PORT || 5174);
const HOST = process.env.HOST || "127.0.0.1";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host}`);

  try {
    if (url.pathname === "/api/articles") {
      const payload = await getArticlePayload(url.searchParams.get("refresh") === "true");
      sendJson(res, payload);
      return;
    }

    if (url.pathname === "/api/sources") {
      sendJson(res, getSourcesPayload());
      return;
    }

    await serveStatic(url.pathname, res);
  } catch (error) {
    console.error(error);
    sendJson(res, { error: "Unexpected server error" }, 500);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Civic Lens running at http://${HOST}:${PORT}`);
});

async function serveStatic(pathname, res) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const requested = normalize(join(publicDir, cleanPath));

  if (!requested.startsWith(publicDir)) {
    sendJson(res, { error: "Forbidden" }, 403);
    return;
  }

  try {
    const file = await readFile(requested);
    const type = mimeTypes[extname(requested)] || "application/octet-stream";
    res.writeHead(200, { "content-type": type });
    res.end(file);
  } catch {
    const nestedIndex = normalize(join(requested, "index.html"));
    if (nestedIndex.startsWith(publicDir)) {
      try {
        const file = await readFile(nestedIndex);
        res.writeHead(200, { "content-type": mimeTypes[".html"] });
        res.end(file);
        return;
      } catch {
        // Fall through to the app shell for client-routed paths.
      }
    }

    const fallback = await readFile(join(publicDir, "index.html"));
    res.writeHead(200, { "content-type": mimeTypes[".html"] });
    res.end(fallback);
  }
}

function sendJson(res, payload, status = 200) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}
