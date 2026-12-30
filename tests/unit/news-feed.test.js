import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createFeed, FEED_FILE } from "../../scripts/generate-news-feed.mjs";
import { SITE_URL } from "../../scripts/site-layout.mjs";

const news = JSON.parse(readFileSync("data/news.json", "utf8"));
const entry = {
  date: "2027-01-05",
  area: "budget",
  title: "Plan & Ergebnis",
  text: "Beträge < 1 Mio. €",
  href: "haushalt.html?a=1&b=2"
};

// Schlägt der Test fehl: npm run generate:pages
test("der Feed ist aktuell", () => {
  expect(readFileSync(FEED_FILE, "utf8")).toBe(createFeed(news));
});

test("Einträge haben vollständige Adressen und gültiges XML", () => {
  const feed = createFeed([entry]);

  expect(feed).toContain("<title>Plan &amp; Ergebnis</title>");
  expect(feed).toContain("<description>Beträge &lt; 1 Mio. €</description>");
  expect(feed).toContain(`<link>${SITE_URL}haushalt.html?a=1&amp;b=2</link>`);
  expect(feed).toContain("<pubDate>Tue, 05 Jan 2027 12:00:00 GMT</pubDate>");
  expect(feed).toContain("<category>Haushalt</category>");
});

test("Kennungen sind eindeutig", () => {
  const ids = news.map(({ date, title }) => `${date}: ${title}`);

  expect(new Set(ids).size).toBe(ids.length);
});

test("der Feed wird veröffentlicht und verlinkt", () => {
  expect(readFileSync(".github/workflows/deploy-pages.yml", "utf8")).toContain(
    ` ${FEED_FILE} `
  );

  for (const page of ["index.html", "neuigkeiten.html"]) {
    expect(readFileSync(page, "utf8")).toContain(`href="${FEED_FILE}"`);
  }
});
