import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  createHeader,
  insertLayout,
  PAGES
} from "../../scripts/site-layout.mjs";

const read = (path) => readFileSync(path, "utf8");

test("alle Seiten im Hauptverzeichnis haben den gemeinsamen Rahmen", () => {
  expect(readdirSync(".").filter((file) => file.endsWith(".html")).sort())
    .toEqual([...PAGES].sort());
});

// Schlägt der Test fehl: npm run generate:pages
test.each(PAGES)("Kopf und Fußzeile in %s sind aktuell", (page) => {
  const html = read(page);

  expect(insertLayout(html, page)).toBe(html);
  expect(html).toContain('<main id="inhalt"');
  expect(html).toContain('src="assets/js/site.js"');
});

test("Unterseiten verweisen auf ihren Bereich", () => {
  const header = createHeader({ section: "haushalt.html", prefix: "../" });

  expect(header).toContain('href="../haushalt.html" aria-current="true"');
  expect(header).toContain('href="../index.html">');
  expect(header.match(/aria-current/g)).toHaveLength(1);
});

test("meldet Seiten ohne vorbereiteten Bereich", () => {
  expect(() => insertLayout("<body></body>", "index.html")).toThrow(
    'Der Bereich "Kopf" fehlt'
  );
});
