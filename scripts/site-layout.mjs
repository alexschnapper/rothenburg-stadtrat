import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { USAGE_FILE, createUsageSummary } from "./count-tokens.mjs";
import { municipality } from "./municipality.mjs";

/*
 * Sicherheitsregel, Vorschau beim Teilen, Kopf mit Navigation und Fußzeile für
 * alle Seiten. Die Texte stehen in data/ui-texts.json, die Version in package.json. In den Seiten stehen die
 * Bereiche zwischen Kommentaren und werden nicht von Hand geändert.
 */
const root = new URL("../", import.meta.url);
const readRootJson = (path) =>
  JSON.parse(readFileSync(new URL(path, root), "utf8"));
const { site, footer } = readRootJson("data/ui-texts.json");
const { version } = readRootJson("package.json");
const usage = createUsageSummary(readRootJson(USAGE_FILE));
const withUsage = (text) => text.replace(/\{(\w+)\}/g, (_, key) => usage[key]);
// Öffnet .github/ISSUE_TEMPLATE/missing_documents.yml
const CONTRIBUTE_URL = `${municipality.repositoryUrl}/issues/new?template=missing_documents.yml`;

// Dienste brauchen vollständige Adressen.
export const SITE_URL = municipality.siteUrl;

/*
 * Vorschaubild beim Teilen, Vorlage in docs/share-card.html. Dienste behalten
 * Bilder lange, deshalb bekommt ein geändertes Bild einen neuen Dateinamen.
 */
export const SHARE_IMAGE = "assets/images/share-card-2.png";
const SHARE_IMAGE_TEXT =
  `Stadtrat ${municipality.name}: fünf aufgefächerte Karten zu Karte, Sitzungen, Mitgliedern, Haushalt und Quiz. ` +
  "Freiwilliges Projekt, kein offizielles Angebot der Stadt.";

const SECTIONS = [
  ["index.html", site.overviewLink],
  ["stadtrat.html", site.councilLink],
  ["sitzungen.html", site.sessionsLink],
  ["haushalt.html", site.budgetLink]
];

// Seiten mit Kopf und Fußzeile, ohne die erzeugten Jahresseiten
export const PAGES = [
  ...SECTIONS.map(([page]) => page),
  "sitzplan.html",
  "barrierefreiheit.html",
  "datenschutz.html",
  "neuigkeiten.html",
  "vorhabenkarte.html",
  "quiz.html"
];

/*
 * Erlaubt dem Browser nur Inhalte dieser Website. Die Breite der Balken auf
 * den Jahreskarten steht als style-Attribut im HTML, deshalb die Ausnahme
 * "style-src-attr". Weitere Quellen nur mit Begründung ergänzen.
 */
const CONTENT_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'"
].join("; ");

// Zeichensatz und Regel stehen vor allem, was der Browser laden könnte.
export const HEAD_START = `  <meta charset="utf-8">
  <meta
    http-equiv="Content-Security-Policy"
    content="${CONTENT_POLICY}"
  >`;

function insertHeadStart(html) {
  const pattern =
    / *<meta charset="utf-8">(\n *<meta\s+http-equiv="Content-Security-Policy"[^>]*>)?/;

  if (!pattern.test(html)) {
    throw new Error("Die Angabe zum Zeichensatz fehlt.");
  }

  return html.replace(pattern, () => HEAD_START);
}

/*
 * Vorschau in Messengern und sozialen Netzwerken und Symbol der Seite. Titel und
 * Beschreibung sind die der Seite, bereits als HTML geschrieben.
 */
export function createShareTags({ title, description, path }) {
  const prefix = "../".repeat(path.split("/").length - 1);
  const properties = [
    ["og:type", "website"],
    ["og:locale", "de_DE"],
    ["og:site_name", `Stadtrat ${municipality.name}`],
    ["og:title", title],
    ["og:description", description],
    ["og:url", SITE_URL + (path === "index.html" ? "" : path)],
    ["og:image", SITE_URL + SHARE_IMAGE],
    ["og:image:type", "image/png"],
    ["og:image:width", "1200"],
    ["og:image:height", "630"],
    ["og:image:alt", SHARE_IMAGE_TEXT]
  ].map(
    ([name, content]) => `  <meta property="${name}" content="${content}">`
  );

  return [
    ...properties,
    '  <meta name="twitter:card" content="summary_large_image">',
    // Symbol im Browser-Tab, das PNG für Startbildschirme
    `  <link rel="icon" type="image/svg+xml" href="${prefix}assets/images/favicon.svg">`,
    `  <link rel="icon" type="image/png" sizes="32x32" href="${prefix}assets/images/favicon-32.png">`,
    `  <link rel="apple-touch-icon" href="${prefix}assets/images/favicon-180.png">`
  ].join("\n");
}

function insertShareTags(html, path) {
  const title = html.match(/<title[^>]*>\s*([^<]*?)\s*<\/title>/)?.[1];
  const description = html.match(
    /<meta\s+name="description"[^>]*?\scontent="([^"]*)"/
  )?.[1];

  if (!title || !description) {
    throw new Error("Titel oder Beschreibung der Seite fehlt.");
  }

  return replaceBlock(
    html,
    "Vorschau",
    createShareTags({ title, description, path })
  );
}

// Unterseiten im Hauptverzeichnis und der Bereich, zu dem sie gehören
const PARENT_SECTIONS = {
  "sitzplan.html": "stadtrat.html",
  "vorhabenkarte.html": "haushalt.html"
};

/*
 * "page" ist die Seite selbst, "section" der Bereich, zu dem eine Unterseite
 * gehört. "prefix" führt aus einem Unterordner ins Hauptverzeichnis.
 */
export function createHeader({ page = null, section = null, prefix = "" }) {
  const links = SECTIONS.map(([href, label]) => {
    const current =
      href === page
        ? ' aria-current="page"'
        : href === section
          ? ' aria-current="true"'
          : "";

    return `        <li><a href="${prefix}${href}"${current}>${label}</a></li>`;
  }).join("\n");

  return `  <a class="skip-link" href="#inhalt">${site.skipLink}</a>

  <header class="site-header">
    <nav aria-label="${site.navigationLabel}">
      <ul role="list">
${links}
      </ul>
    </nav>
  </header>`;
}

export function createFooter({ page = null, prefix = "" }) {
  const current = (link) => (page === link ? ' aria-current="page"' : "");

  return `  <footer class="site-footer">
    <div class="footer-notice">
      <p>${site.independence}</p>
      <p>${site.disclaimer}</p>
      <p>
        ${footer.contributeText}
        <a id="contributeLink" href="${CONTRIBUTE_URL}" target="_blank" rel="noopener noreferrer">${footer.contributeLink}</a>
      </p>
      <div class="project-information">
        <p class="build-information">
          <span>${footer.versionLabel}</span>
          <span id="appVersion">v${version}</span>

          <span id="buildDetails" hidden>
            <span aria-hidden="true">·</span>
            <span>${footer.buildLabel}</span>
            <span id="appBuildNumber"></span>
            <span aria-hidden="true">·</span>
            <span>${footer.buildDateLabel}</span>
            <span id="appBuildDate"></span>
          </span>

          <span id="localBuildHint">
            <span aria-hidden="true">·</span>
            <span>${footer.localBuildHint}</span>
          </span>
        </p>
        <details class="ai-information">
          <summary>${withUsage(footer.aiSummary)}</summary>
          <p>${withUsage(footer.aiOrigin)}</p>
          <p>${withUsage(footer.aiUsage)}</p>
          <p>${withUsage(footer.aiCost)}</p>
        </details>
      </div>
    </div>

    <div class="footer-links">
      <a href="${prefix}neuigkeiten.html"${current("neuigkeiten.html")}>${footer.newsLink}</a>
      <a href="${prefix}barrierefreiheit.html"${current("barrierefreiheit.html")}>${footer.accessibilityLink}</a>
      <a href="${municipality.imprintUrl}" target="_blank" rel="noopener noreferrer">${footer.imprintLink}</a>
      <a href="${prefix}datenschutz.html"${current("datenschutz.html")}>${footer.privacyLink}</a>
      <a href="${municipality.repositoryUrl}" target="_blank" rel="noopener noreferrer">${footer.repositoryLink}</a>
    </div>
  </footer>`;
}

function replaceBlock(html, name, content) {
  const block = new RegExp(
    `( *<!-- ${name}: erzeugt [^\\n]*-->\\n)[\\s\\S]*?(\\n *<!-- Ende ${name} -->)`
  );

  if (!block.test(html)) {
    throw new Error(`Der Bereich "${name}" fehlt.`);
  }

  return html.replace(block, (_, start, end) => start + content + end);
}

export function insertLayout(html, page) {
  const header = createHeader({ page, section: PARENT_SECTIONS[page] });
  const framed = replaceBlock(
    replaceBlock(html, "Kopf", header),
    "Fußzeile",
    createFooter({ page })
  );

  return insertHeadStart(insertShareTags(framed, page));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const page of PAGES) {
    const file = new URL(page, root);
    await writeFile(file, insertLayout(await readFile(file, "utf8"), page));
  }
}
