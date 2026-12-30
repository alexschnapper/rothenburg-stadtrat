import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Lokaler Server für Entwicklung und Browser-Tests. Der einfache Server von
 * Python verwirft bei vielen gleichzeitigen Abrufen einzelne Verbindungen.
 */
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".xml": "application/xml; charset=utf-8"
};

export function resolvePath(url) {
  let path;

  try {
    path = decodeURIComponent(new URL(url, "http://localhost").pathname);
  } catch {
    return null;
  }

  const file = resolve(root, `.${path.endsWith("/") ? `${path}index.html` : path}`);
  // Versteckte Dateien wie .git oder .env bleiben gesperrt.
  const isHidden = file
    .slice(root.length)
    .split(sep)
    .some((part) => part.startsWith("."));

  return file.startsWith(root + sep) && !isHidden ? file : null;
}

export function createStaticServer() {
  return createServer(async (request, response) => {
    const file = resolvePath(request.url);

    try {
      if (!file) {
        throw new Error("Nicht erlaubt");
      }

      const content = await readFile(file);
      response.writeHead(200, {
        "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
        "Cache-Control": "no-cache"
      });
      response.end(content);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Nicht gefunden");
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 8080);

  createStaticServer().listen(port, () => {
    console.log(`http://localhost:${port}`);
  });
}
