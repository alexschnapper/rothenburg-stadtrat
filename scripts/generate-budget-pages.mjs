import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/*
 * Erzeugt aus data/budget.json eine Seite je Haushaltsjahr (haushalt/*.html)
 * und die Jahresauswahl in haushalt.html. Die Seiten nicht von Hand ändern.
 */
const root = new URL("../", import.meta.url);
const YEARS_BLOCK =
  /(<!-- Jahre: erzeugt [^\n]*-->\n)[\s\S]*?(\n *<!-- Ende Jahre -->)/;

const germanDate = (value) => value.split("-").reverse().join(".");

const NOTICES = {
  result: () =>
    `<strong>Das Ergebnis liegt vor.</strong>
      Große Zahlen und Balken zeigen, was am Jahresende in der Rechnung stand.`,
  plan: () =>
    `<strong>Das Ergebnis liegt noch nicht vor.</strong>
      Große Zahlen und Balken zeigen den Plan.`,
  draft: ({ createdAt }) =>
    `<strong>Das ist ein Entwurf.</strong>
      Er hat den Stand ${germanDate(createdAt)}. Der Stadtrat kann noch
      Änderungen beschließen.`
};

function yearList(years, prefix, currentYear) {
  const items = years.map((year) => {
    const current = year === currentYear ? ' aria-current="page"' : "";

    return `        <li><a href="${prefix}${year}.html"${current}>${year}</a></li>`;
  });

  return `      <ul role="list">\n${items.join("\n")}\n      </ul>`;
}

function sourceItems(budget, document) {
  const { year } = document;
  const byYear = (value) =>
    budget.documents.find((entry) => entry.year === value);
  const pages = ({ page, financePage, personnelPage }) =>
    `PDF-Seiten ${[page, personnelPage, financePage].join(", ")}`;
  const link = document.url
    ? `<a href="${document.url}" target="_blank" rel="noopener">Original als PDF</a>`
    : `das Original steht im
            <a href="${budget.sourceUrl}" target="_blank" rel="noopener">Ratsinformationssystem</a>`;
  const items = [
    `Entwurf: Haushalt ${year}, Stand ${germanDate(document.createdAt)},
            ${pages(document)}; ${link}`
  ];

  if (byYear(year + 1)) {
    items.push(
      `Plan: Vorjahresspalte im Haushalt ${year + 1}, ${pages(byYear(year + 1))}`
    );
  }

  if (byYear(year + 2)) {
    items.push(
      `Ergebnis: Haushalt ${year + 2}, ${pages(byYear(year + 2))}`
    );
  }

  return items.map((item) => `          <li>${item}</li>`).join("\n");
}

export function createYearPage(budget, year) {
  const years = budget.documents.map((document) => document.year);
  const document = budget.documents.find((entry) => entry.year === year);
  const kind = ["result", "plan", "draft"].find((value) =>
    budget.entries.some((entry) => entry.year === year && entry.kind === value)
  );
  const newest = budget.documents.at(-1);
  const pager = [
    [year - 1, `← Haushalt ${year - 1}`],
    [year + 1, `Haushalt ${year + 1} →`]
  ]
    .filter(([value]) => years.includes(value))
    .map(([value, label]) => `      <a href="${value}.html">${label}</a>`)
    .join("\n");

  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1"
  >

  <meta
    name="description"
    content="Der Haushalt ${year} der Stadt Rothenburg ob der Tauber verständlich dargestellt"
  >

  <title>
    Haushalt ${year} – Rothenburg ob der Tauber
  </title>

  <link
    rel="stylesheet"
    href="../assets/css/seatmap.css"
  >
  <link
    rel="stylesheet"
    href="../assets/css/budget.css"
  >
</head>

<!-- Erzeugt von scripts/generate-budget-pages.mjs, nicht von Hand ändern -->
<body data-budget-year="${year}">
  <main class="page-shell budget-page">
    <p>
      <a href="../haushalt.html">Zurück zur Haushaltsübersicht</a>
    </p>

    <header class="intro">
      <p class="eyebrow">Haushalt der Stadt Rothenburg</p>
      <h1>Haushalt ${year}</h1>
    </header>

    <nav class="budget-years" aria-label="Haushaltsjahre">
${yearList(years, "", year)}
    </nav>

    <p class="budget-notice">
      ${NOTICES[kind](document)}
    </p>

    <noscript>
      <p class="budget-notice">
        Für die Zahlen und Diagramme wird JavaScript benötigt.
      </p>
    </noscript>

    <p id="budgetError" class="budget-notice" role="alert" hidden>
      <strong>Die Haushaltszahlen sind gerade nicht verfügbar.</strong>
      Bitte die Seite neu laden oder es später noch einmal versuchen.
    </p>

    <div id="budgetContent" hidden>
      <section class="budget-card" aria-labelledby="overviewTitle">
        <h2 id="overviewTitle">Überblick: <span data-budget-kind></span></h2>

        <dl id="budgetTotals" class="budget-totals"></dl>

        <h3 id="comparisonTitle">${
          kind === "draft" ? "Eckwerte" : "Eckwerte im Vergleich"
        }</h3>

        <!-- Die Rollen bleiben so auch in der Smartphone-Ansicht erhalten -->
        <table
          class="budget-table budget-changes"
          role="table"
          aria-labelledby="comparisonTitle"
        >
          <thead role="rowgroup">
            <tr id="budgetYearHead" role="row">
              <th scope="col" role="columnheader">Ausgaben und Eckwerte</th>
            </tr>
          </thead>
          <tbody id="budgetYearRows" role="rowgroup"></tbody>
        </table>
      </section>

      <section
        id="budgetYearEnd"
        class="budget-card"
        aria-labelledby="yearEndTitle"
        hidden
      >
        <h2 id="yearEndTitle">Rücklage und Schulden</h2>
        <p>
          ${kind === "result" ? "Stand" : "Voraussichtlicher Stand"} am 31.12.${year} laut Vorbericht zum Haushalt ${newest.year}.
        </p>
        <dl id="budgetYearEndValues" class="budget-totals"></dl>
      </section>

      <section class="budget-card" aria-labelledby="areasTitle">
        <h2 id="areasTitle">Laufender Betrieb nach Aufgaben: <span data-budget-kind></span></h2>
        <p>
          Neun Aufgabenbereiche, sortiert nach Ausgaben. Für alle Beträge
          einen Bereich öffnen.
        </p>

        <ul class="budget-legend" role="list">
          <li>
            <span class="budget-swatch swatch-covered" aria-hidden="true"></span>
            durch Einnahmen des Bereichs gedeckt, zum Beispiel Gebühren und
            Zuschüsse
          </li>
          <li>
            <span class="budget-swatch swatch-open" aria-hidden="true"></span>
            aus allgemeinen Mitteln, zum Beispiel Steuern
          </li>
        </ul>

        <ul id="budgetAreas" class="budget-areas" role="list"></ul>

        <h3>Steuern, Umlagen und interne Buchungen</h3>
        <ul id="budgetFinance" class="budget-areas" role="list"></ul>
      </section>

      <section class="budget-card" aria-labelledby="facilitiesTitle">
        <h2 id="facilitiesTitle">Was städtische Einrichtungen kosten: <span data-budget-kind></span></h2>
        <p>
          Die Balken zeigen, was im laufenden Betrieb nach Abzug der Einnahmen
          übrig bleibt. Investitionen sind nicht enthalten.
        </p>

        <div>
          <ul id="budgetFacilities" class="budget-areas" role="list"></ul>
        </div>

        <div>
          <h3>Einrichtungen mit Überschuss</h3>
          <ul id="budgetSurplus" class="budget-areas" role="list"></ul>
        </div>
      </section>

      <section class="budget-card" aria-labelledby="investmentsTitle">
        <h2 id="investmentsTitle">Die größten Investitionen: <span data-budget-kind></span></h2>
        <p>
          Zehn Vorhaben mit den höchsten Ausgaben im Jahr ${year}. Zuschüsse
          können in einem anderen Jahr eingehen.
        </p>

        <ul class="budget-legend" role="list">
          <li>
            <span class="budget-swatch swatch-covered" aria-hidden="true"></span>
            durch Zuschüsse gedeckt, zum Beispiel von Bund und Land
          </li>
          <li>
            <span class="budget-swatch swatch-open" aria-hidden="true"></span>
            übrige Ausgaben
          </li>
        </ul>

        <ul id="budgetInvestments" class="budget-areas" role="list"></ul>
        <p id="budgetInvestmentsRest"></p>
      </section>

      <section class="budget-card" aria-labelledby="methodTitle">
        <h2 id="methodTitle">Quellen</h2>
        <ul class="budget-notes">
${sourceItems(budget, document)}
        </ul>
        <p>
          Dies ist kein offizielles Angebot der Stadt. Begriffe und Hinweise
          zu den Zahlen stehen in der
          <a href="../haushalt.html#termsTitle">Haushaltsübersicht</a>.
        </p>
      </section>
    </div>

    <nav class="budget-pager" aria-label="Vorheriges und nächstes Jahr">
${pager}
    </nav>
  </main>

  <footer class="site-footer">
    <a href="../index.html">Zum Sitzplan</a>

    <div class="footer-links">
      <a href="../barrierefreiheit.html">Barrierefreiheit</a>

      <a href="https://github.com/alexschnapper/rothenburg-stadtrat">
        Projekt auf GitHub
      </a>
    </div>
  </footer>

  <script
    src="../assets/js/budget-common.js"
    defer
  ></script>
  <script
    src="../assets/js/budget-year.js"
    defer
  ></script>
</body>
</html>
`;
}

export function insertYearList(html, budget) {
  if (!YEARS_BLOCK.test(html)) {
    throw new Error("In haushalt.html fehlt der Bereich für die Jahre.");
  }

  const list = yearList(
    budget.documents.map(({ year }) => year),
    "haushalt/"
  );

  return html.replace(YEARS_BLOCK, (_, start, end) => start + list + end);
}

export async function writeBudgetPages(budget) {
  const overview = new URL("haushalt.html", root);

  await mkdir(new URL("haushalt/", root), { recursive: true });

  for (const { year } of budget.documents) {
    await writeFile(
      new URL(`haushalt/${year}.html`, root),
      createYearPage(budget, year),
      "utf8"
    );
  }

  await writeFile(
    overview,
    insertYearList(await readFile(overview, "utf8"), budget),
    "utf8"
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeBudgetPages(
    JSON.parse(await readFile(new URL("data/budget.json", root), "utf8"))
  );
}
