import { existsSync, readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  createFooter,
  createHeader,
  insertLayout,
  PAGES,
  SHARE_IMAGE,
  SITE_URL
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

test("der Hinweis zum Mithelfen öffnet eine vorhandene Issue-Vorlage", () => {
  const [, file] = createFooter({}).match(/issues\/new\?template=([\w.]+)"/);
  const template = read(`.github/ISSUE_TEMPLATE/${file}`);
  const { committees, footer } = JSON.parse(read("data/ui-texts.json"));

  expect(template).toContain(`name: ${footer.contributeLink}\n`);
  expect(template).toContain("sofort öffentlich");

  // Das Archiv füllt diese Felder über die Adresse aus.
  for (const id of ["datum", "link"]) {
    expect(template).toContain(`- type: input\n    id: ${id}\n`);
  }

  // Das Formular bietet jedes Gremium an, das die Website kennt.
  for (const name of Object.values(committees)) {
    expect(template).toContain(`        - ${name}\n`);
  }
});

test("meldet Seiten ohne vorbereiteten Bereich", () => {
  expect(() => insertLayout("<body></body>", "index.html")).toThrow(
    'Der Bereich "Kopf" fehlt'
  );
});

const budgetPages = readdirSync("haushalt")
  .filter((file) => file.endsWith(".html"))
  .map((file) => `haushalt/${file}`);

test.each([...PAGES, ...budgetPages])("%s hat eine eigene Vorschau", (page) => {
  const html = read(page);
  const find = (pattern) => html.match(pattern)?.[1];
  const share = (name) =>
    find(new RegExp(`<meta property="og:${name}" content="([^"]*)">`));

  expect(share("title")).toBe(
    find(/<title[^>]*>\s*([^<]*?)\s*<\/title>/)
  );
  expect(share("description")).toBe(
    find(/name="description"[^>]*?\scontent="([^"]*)"/)
  );
  expect(share("url")).toBe(SITE_URL + (page === "index.html" ? "" : page));
  expect(share("image")).toBe(SITE_URL + SHARE_IMAGE);
  expect(share("image:alt")).toContain("kein offizielles Angebot");
});

// WhatsApp zeigt nur Bilder unter 600 KB.
test("das Vorschaubild hat die angegebene Größe", () => {
  const image = readFileSync(SHARE_IMAGE);

  expect(image.toString("latin1", 1, 4)).toBe("PNG");
  expect(image.readUInt32BE(16)).toBe(1200);
  expect(image.readUInt32BE(20)).toBe(630);
  expect(image.length).toBeLessThan(600_000);
});

test.each([...PAGES, ...budgetPages])("%s nennt vorhandene Symbole", (page) => {
  const icons = [...read(page).matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)];

  expect(icons).toHaveLength(3);

  for (const [, href] of icons) {
    expect(existsSync(new URL(href, new URL(page, `file://${process.cwd()}/`)))).toBe(true);
  }
});
