const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sendFile(res, file) {
  fs.readFile(file, (err, body) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(body);
  });
}

http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end("Method not allowed");
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }

  if (pathname === "/health" || pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("ok");
  }

  if (pathname === "/adminka" || pathname === "/adminka/") {
    return sendFile(res, path.join(ROOT, "adminka.html"));
  }

  const requested = path.resolve(ROOT, "." + pathname);
  if (!requested.startsWith(ROOT + path.sep) && requested !== ROOT) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(requested, (err, stat) => {
    if (!err && stat.isFile()) return sendFile(res, requested);
    if (!err && stat.isDirectory()) {
      const indexFile = path.join(requested, "index.html");
      return sendFile(res, indexFile);
    }
    // The main app handles its own clean URLs (/table, /schedule, etc.).
    return sendFile(res, path.join(ROOT, "index.html"));
  });
}).listen(PORT, "0.0.0.0", () => {
  console.log(`RPL site listening on port ${PORT}`);
});
