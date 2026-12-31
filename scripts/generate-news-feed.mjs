import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { SITE_URL } from "./site-layout.mjs";

/*
 * RSS-Feed aus data/news.json, damit sich die Neuigkeiten abonnieren lassen.
 * Kennung eines Eintrags sind Datum und Titel: Wer den Titel ändert, erzeugt
 * für Abonnenten einen neuen Eintrag. Texte lassen sich gefahrlos ändern.
 */
export const FEED_FILE = "neuigkeiten.xml";
const FEED_LENGTH = 30;
const AREA_NAMES = {
  sessions: "Sitzungen",
  budget: "Haushalt",
  council: "Stadtrat",
  seatmap: "Sitzplan",
  website: "Website"
};

const escapeXml = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// Mittags, damit in jeder europäischen Zeitzone derselbe Tag erscheint.
const feedDate = (date) => new Date(`${date}T12:00:00Z`).toUTCString();

function createItem({ date, area, title, text, href }) {
  return `    <item>
      <title>${escapeXml(title)}</title>
      <link>${escapeXml(SITE_URL + href)}</link>
      <guid isPermaLink="false">${escapeXml(`${date}: ${title}`)}</guid>
      <pubDate>${feedDate(date)}</pubDate>
      <category>${AREA_NAMES[area]}</category>
      <description>${escapeXml(text)}</description>
    </item>`;
}

export function createFeed(news) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Erzeugt von scripts/generate-news-feed.mjs, nicht von Hand ändern -->
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Neuigkeiten – Stadtrat Rothenburg</title>
    <link>${SITE_URL}neuigkeiten.html</link>
    <description>Was auf der Website zum Stadtrat Rothenburg ob der Tauber dazugekommen ist. Freiwilliges Projekt, kein offizielles Angebot der Stadt.</description>
    <language>de</language>
    <lastBuildDate>${feedDate(news[0].date)}</lastBuildDate>
    <atom:link href="${SITE_URL}${FEED_FILE}" rel="self" type="application/rss+xml"/>
${news.slice(0, FEED_LENGTH).map(createItem).join("\n")}
  </channel>
</rss>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL("../", import.meta.url);
  const news = JSON.parse(await readFile(new URL("data/news.json", root), "utf8"));

  await writeFile(new URL(FEED_FILE, root), createFeed(news));
}
