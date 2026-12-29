import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/*
 * Kopf mit Navigation und Fußzeile für alle Seiten. Die Texte stehen in
 * data/ui-texts.json, die Version in package.json. In den Seiten stehen die
 * Bereiche zwischen Kommentaren und werden nicht von Hand geändert.
 */
const root = new URL("../", import.meta.url);
const readRootJson = (path) =>
  JSON.parse(readFileSync(new URL(path, root), "utf8"));
const { site, footer } = readRootJson("data/ui-texts.json");
const { version } = readRootJson("package.json");
const REPOSITORY_URL = "https://github.com/alexschnapper/rothenburg-stadtrat";

const SECTIONS = [
  ["index.html", site.overviewLink],
  ["sitzplan.html", site.seatmapLink],
  ["sitzungen.html", site.sessionsLink],
  ["haushalt.html", site.budgetLink]
];

// Seiten mit Kopf und Fußzeile, ohne die erzeugten Jahresseiten
export const PAGES = [
  ...SECTIONS.map(([page]) => page),
  "barrierefreiheit.html",
  "vorhabenkarte.html"
];

// Unterseiten im Hauptverzeichnis und der Bereich, zu dem sie gehören
const PARENT_SECTIONS = { "vorhabenkarte.html": "haushalt.html" };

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
  const current =
    page === "barrierefreiheit.html" ? ' aria-current="page"' : "";

  return `  <footer class="site-footer">
    <div class="footer-notice">
      <p>${site.independence}</p>
      <p>${site.disclaimer}</p>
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
    </div>

    <div class="footer-links">
      <a href="${prefix}barrierefreiheit.html"${current}>${footer.accessibilityLink}</a>
      <a href="${REPOSITORY_URL}" target="_blank" rel="noopener noreferrer">${footer.repositoryLink}</a>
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
  return replaceBlock(
    replaceBlock(html, "Kopf", createHeader({ page, section: PARENT_SECTIONS[page] })),
    "Fußzeile",
    createFooter({ page })
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const page of PAGES) {
    const file = new URL(page, root);
    await writeFile(file, insertLayout(await readFile(file, "utf8"), page));
  }
}
