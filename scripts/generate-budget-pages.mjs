import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createCouncilSection } from "./budget-council.mjs";
import {
  createFooter,
  createHeader,
  createShareTags,
  HEAD_START
} from "./site-layout.mjs";

/*
 * Erzeugt aus data/budget.json eine Seite je Haushaltsjahr (haushalt/*.html)
 * und die Jahresauswahl in haushalt.html, dort auch die früheren Jahre ohne
 * eigene Seite, ergänzt aus data/budget-history.json. Die Seiten nicht von Hand ändern.
 */
const root = new URL("../", import.meta.url);
const YEARS_BLOCK =
  /(<!-- Jahre: erzeugt [^\n]*-->\n)[\s\S]*?(\n *<!-- Ende Jahre -->)/;
const EARLIER_YEARS_BLOCK =
  /(<!-- Frühere Jahre: erzeugt [^\n]*-->\n)[\s\S]*?(\n *<!-- Ende frühere Jahre -->)/;

const germanDate = (value) => value.split("-").reverse().join(".");

const agendaLink = (date, item, label) =>
  `<a href="../sitzungen.html?sitzung=${date}#top-${item}">${label}</a>`;

/*
 * Beratung im Stadtrat, soweit die Tagesordnungen eingepflegt sind. Von Hand
 * gepflegt: beim Beschluss des Haushalts und bei neuen Terminen anpassen.
 */
const COUNCIL_NOTES = {
  2025: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2025-02-27", "2", "27.02.2025")} beschlossen und nach
      Einwänden der Rechtsaufsicht überarbeitet am
      ${agendaLink("2025-05-22", "2", "22.05.2025")} erneut.`,
  2026: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2026-02-26", "3", "26.02.2026")} beschlossen.`,
  2027: `Eingebracht wurde er am ${agendaLink("2026-12-17", "2", "17.12.2026")}.
      Beschließen will der Stadtrat am 18.02.2027 (Kalender der Stadt, Stand
      29.12.2026).`
};

// Hinweise, die nur zu den Zahlen eines Haushalts passen
const YEAR_NOTES = {
  2027: `          <li>
            Erschließungsbeiträge sind bei den Investitionen nicht mitgezählt.
            Die Stadt zahlt sie für eigene Grundstücke an sich selbst, und der
            Straßen- und Kanalbau ist schon enthalten. 2030 geht es dabei um
            6,3&nbsp;Mio.&nbsp;€ für das Baugebiet Am Himmelweiher.
          </li>
          <li>
            Die Ausgaben der Einrichtungen enthalten auch interne
            Verrechnungen und zum Teil Abschreibungen und Zinsen. Sprünge
            können an einmaligen Zuschüssen liegen: Die Straßenreinigung
            erhält 2027 zum Beispiel 274.000&nbsp;€ vom Bund.
          </li>
          <li>
            Bei den Parkplätzen nennt der Vorbericht für 2027 einen Überschuss
            von 1.412.026&nbsp;€, die Haushaltstabellen 1.321.449&nbsp;€. Hier
            steht der Wert aus den Tabellen.
          </li>
          <li>
            Abkürzungen in den Posten: StBauF ist die Städtebauförderung, EFRE
            ein Förderfonds der EU, BEG die Bundesförderung für effiziente
            Gebäude.
          </li>`
};

const KIND_NAMES = { result: "Ergebnis", plan: "Plan", draft: "Entwurf" };

const latestEntry = (budget, year) =>
  ["result", "plan", "draft"]
    .map((kind) =>
      budget.entries.find((entry) => entry.year === year && entry.kind === kind)
    )
    .find(Boolean);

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

function yearList(years, currentYear) {
  const items = years.map((year) => {
    const current = year === currentYear ? ' aria-current="page"' : "";

    return `        <li><a href="${year}.html"${current}>${year}</a></li>`;
  });

  return `      <ul role="list">\n${items.join("\n")}\n      </ul>`;
}

const formatTotal = (total) =>
  (total / 1e6).toLocaleString("de-DE", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }) + "&nbsp;Mio.&nbsp;€";

// Karten der Startseite, das neueste Jahr zuerst
function yearCards(budget) {
  const items = budget.documents
    .map(({ year }) => {
      const { kind, operating, capital } = latestEntry(budget, year);
      const total = operating.expenses.total + capital.expenses.total;

      return { year, kind, total };
    })
    .reverse();
  const maximum = Math.max(...items.map(({ total }) => total));
  const cards = items.map(({ year, kind, total }) =>
    `        <li class="overview-card year-card">
          <a href="haushalt/${year}.html">Haushalt ${year}</a>
          <span class="year-card-total">${formatTotal(total)}</span>
          <span class="year-card-kind">${KIND_NAMES[kind]}</span>
          <span class="year-card-bar bar-${kind}" style="width: ${((total / maximum) * 100).toFixed(1)}%" aria-hidden="true"></span>
        </li>`
  );

  return `      <ul class="year-cards" role="list">\n${cards.join("\n")}\n      </ul>`;
}

/*
 * Jahre ohne eigene Seite, das neueste zuerst: Ergebnisse aus späteren
 * Haushaltsplänen, davor die Eckwerte aus den Sitzungsunterlagen. Kommen Daten
 * dazu, ändert sich die Kachel beim nächsten Erzeugen.
 */
function earlierYears(budget, history) {
  const ownPages = new Set(budget.documents.map(({ year }) => year));
  const items = new Map();

  for (const { year, plan, result } of history.years) {
    const source = result ?? plan;

    items.set(year, {
      year,
      kind: result ? "result" : "plan",
      total: source && source.operating + source.capital
    });
  }

  for (const { year } of budget.entries) {
    if (year < budget.documents[0].year) {
      const { kind, operating, capital } = latestEntry(budget, year);

      items.set(year, {
        year,
        kind,
        total: operating.expenses.total + capital.expenses.total
      });
    }
  }

  return [...items.values()]
    .filter(({ year }) => !ownPages.has(year))
    .sort((first, second) => second.year - first.year);
}

function earlierYearCards(budget, history) {
  const cards = earlierYears(budget, history).map(({ year, kind, total }) => {
    const figures = total
      ? `<span class="earlier-year-total">${formatTotal(total)}</span>
          <span>${kind === "result" ? "Ergebnis" : "Plan, Ergebnis fehlt noch"}</span>`
      : "<span>Noch keine Daten</span>";

    return `        <li>
          <strong>${year}</strong>
          ${figures}
        </li>`;
  });

  return `      <ul class="earlier-years" role="list">\n${cards.join("\n")}\n      </ul>`;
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

const changesTable = (year) => `

        <h3 id="changesTitle">Was sich gegenüber ${year - 1} ändert</h3>

        <table
          class="budget-table budget-changes"
          role="table"
          aria-labelledby="changesTitle"
        >
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Eckwert</th>
              <th scope="col" role="columnheader">Plan ${year - 1}</th>
              <th scope="col" role="columnheader">Entwurf ${year}</th>
              <th scope="col" role="columnheader">Änderung</th>
            </tr>
          </thead>
          <tbody id="budgetKeyFigures" role="rowgroup"></tbody>
        </table>`;

const perResidentSection = `
      <section class="budget-card" aria-labelledby="perResidentTitle">
        <h2 id="perResidentTitle">Kosten je Einwohner: <span data-budget-kind></span></h2>
        <p id="budgetPerResidentText"></p>
        <p>
          Ausgaben im laufenden Betrieb minus Einnahmen des Bereichs. Diesen
          Rest decken allgemeine Mittel, vor allem Steuern. Beträge, die
          Bereiche untereinander verrechnen, sind enthalten.
        </p>
        <ul id="budgetPerResident" class="budget-areas" role="list"></ul>
      </section>
`;

const planResultSection = (year) => `
      <section class="budget-card" aria-labelledby="planResultTitle">
        <h2 id="planResultTitle">Investitionen: Plan und Ergebnis</h2>
        <p id="budgetPlanResultText"></p>
        <p>
          Zehn Vorhaben mit den höchsten Beträgen in Plan oder Ergebnis.
          Ein niedrigeres Ergebnis heißt nicht automatisch gespart: Ein
          Vorhaben kann sich verschieben, günstiger werden oder entfallen. Die
          Gründe stehen nicht in den Zahlen.
        </p>
        <p>
          <span id="budgetPlanResultEqual"></span>
          Das spricht für Haushaltsreste: Geld, das für später reserviert
          bleibt und trotzdem schon im Ergebnis steht. Ausgegeben ist es dann
          noch nicht.
        </p>
        <ul id="budgetPlanResult" class="budget-areas" role="list"></ul>
        <p>
          Der Plan steht im Haushalt ${year + 1}, das Ergebnis im Haushalt
          ${year + 2}. „Nicht aufgeführt“ heißt, dass das Vorhaben dort fehlt.
          Negative Beträge stehen so im Original.
        </p>
      </section>
`;

const RESULT_NOTE = ` Das Ergebnis kann Geld enthalten, das
          erst später ausgegeben wird
          (<a href="../haushalt.html#termsTitle">Haushaltsreste</a>).`;

const outlookSection = (year) => `
      <section class="budget-card" aria-labelledby="outlookTitle">
        <h2 id="outlookTitle">Ausblick: die größten Investitionen bis ${year + 3}</h2>
        <p>
          Zehn Vorhaben mit den höchsten geplanten Ausgaben von ${year} bis
          ${year + 3} zusammen. Die Jahre ab ${year + 1} sind eine Vorausschau.
        </p>
        <ul id="budgetOutlook" class="budget-areas" role="list"></ul>
        <p id="budgetOutlookRest"></p>
      </section>
`;

const grantsSection = (year) => `
      <section class="budget-card" aria-labelledby="grantsTitle">
        <h2 id="grantsTitle">Wer zahlt mit? Zuschüsse ${year} bis ${year + 3}</h2>
        <p id="budgetGrantsText"></p>
        <p>
          <strong>Der Unterschied ist nicht der Eigenanteil der Stadt.</strong>
          Zuschüsse gehen teils in anderen Jahren ein als die Ausgaben: Sie
          können zu Ausgaben vor ${year} gehören oder erst nach ${year + 3}
          folgen. Außerdem sind es Planzahlen.
        </p>
        <div id="budgetGrantsOverview"></div>

        <h3>Wer Geld gibt</h3>
        <p>
          Zuschüsse von ${year} bis ${year + 3}, zugeordnet nach dem Wortlaut der
          Posten im Haushaltsplan.
        </p>
        <ul id="budgetGrantSources" class="budget-areas" role="list"></ul>

        <h3>Vorhaben mit den höchsten Zuschüssen</h3>
        <p>
          Zehn Vorhaben, sortiert nach Zuschüssen von ${year} bis ${year + 3}. Der
          helle Balken zeigt die Ausgaben, der dunkle die Zuschüsse. Öffne ein
          Vorhaben, um Jahre und Geldgeber zu sehen.
        </p>
        <ul id="budgetGrants" class="budget-areas" role="list"></ul>
      </section>
`;

const changesScript = `  <script
    src="../assets/js/budget-changes.js"
    defer
  ></script>
`;

// Füllt assets/js/budget-changes.js
const projectChangesSection = (year) => `
      <section class="budget-card" aria-labelledby="projectChangesTitle">
        <h2 id="projectChangesTitle">Investitionen ${year}: bisher und jetzt geplant</h2>
        <p>
          Schon der Entwurf ${year - 1} enthielt eine Vorausschau für ${year}. Hier
          steht sie neben dem Entwurf ${year}. Verglichen werden nur Vorhaben mit
          gleicher Nummer und gleichem Namen. Gründe für Änderungen nennt diese
          Übersicht nicht.
        </p>

        <table
          class="budget-table budget-changes"
          role="table"
          aria-labelledby="projectChangesTitle"
        >
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Ausgaben für ${year}</th>
              <th scope="col" role="columnheader">Entwurf ${year - 1}</th>
              <th scope="col" role="columnheader">Entwurf ${year}</th>
              <th scope="col" role="columnheader">Unterschied</th>
            </tr>
          </thead>
          <tbody id="budgetChangeGroups" role="rowgroup"></tbody>
        </table>

        <h3>Die zehn größten Änderungen</h3>
        <p>
          Ein niedrigerer Betrag heißt nicht, dass ein Vorhaben günstiger wird:
          Das Geld kann auch für andere Jahre geplant sein. Öffne ein Vorhaben, um die
          Beträge bis ${year + 2} zu sehen.
        </p>
        <ul class="budget-legend" role="list">
          <li>
            <span class="budget-swatch bar-forecast" aria-hidden="true"></span>
            bisher: Entwurf ${year - 1}
          </li>
          <li>
            <span class="budget-swatch bar-draft" aria-hidden="true"></span>
            jetzt: Entwurf ${year}
          </li>
        </ul>
        <ul id="budgetChanges" class="budget-areas" role="list"></ul>

        <h3>Nicht vergleichbar</h3>
        <p>
          Diese Vorhaben stehen nur in einem der beiden Entwürfe oder tragen
          unter derselben Nummer einen anderen Namen. Ob ein Vorhaben entfällt
          oder an anderer Stelle weitergeführt wird, geht daraus nicht hervor.
        </p>
        <div id="budgetChangesUnmatched"></div>
      </section>
`;

// Inhaltsverzeichnis aus den Überschriften der Seite. „Überblick: Entwurf“
// heißt dort nur „Überblick“.
function insertContents(page, hiddenIds) {
  const items = [...page.matchAll(/<h2 id="([^"]+)">(.+?)<\/h2>/g)]
    .filter(([, id]) => !hiddenIds.includes(id))
    .map(([, id, title]) => {
      const label = title.replace(/: <span data-budget-kind><\/span>$/, "");
      return `          <li><a href="#${id}">${label}</a></li>`;
    });

  return page.replace(
    '<div id="budgetContent" hidden>\n',
    (start) => `${start}      <nav class="budget-card budget-contents" aria-labelledby="contentsTitle">
        <h2 id="contentsTitle">Auf dieser Seite</h2>
        <ul role="list">
${items.join("\n")}
        </ul>
      </nav>

`
  );
}

export function createYearPage(budget, year) {
  const years = budget.documents.map((document) => document.year);
  const document = budget.documents.find((entry) => entry.year === year);
  const { kind } = latestEntry(budget, year);
  const isNewest = year === budget.year;
  const newest = budget.documents.at(-1);
  const pager = [
    [year - 1, `← Haushalt ${year - 1}`],
    [year + 1, `Haushalt ${year + 1} →`]
  ]
    .filter(([value]) => years.includes(value))
    .map(([value, label]) => `      <a href="${value}.html">${label}</a>`)
    .join("\n");

  // Vor 2022 fehlen Einwohnerzahl, Rücklage und Schulden.
  const hasYearEnd = budget.yearEnds.some((entry) => entry.year === year);

  const title = `Haushalt ${year} – Stadtrat Rothenburg`;
  const description =
    `Haushalt ${year} der Stadt Rothenburg ob der Tauber: ` +
    "Einnahmen, Ausgaben, Investitionen und Einrichtungen";

  const page = `<!doctype html>
<html lang="de">
<head>
${HEAD_START}

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1"
  >

  <meta
    name="description"
    content="${description}"
  >

  <title>
    ${title}
  </title>

${createShareTags({ title, description, path: `haushalt/${year}.html` })}

  <link
    rel="stylesheet"
    href="../assets/css/tokens.css"
  >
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
${createHeader({ section: "haushalt.html", prefix: "../" })}

  <main id="inhalt" class="page-shell budget-page" tabindex="-1">
    <p>
      <a href="../haushalt.html">Zurück zur Haushaltsübersicht</a>
    </p>

    <header class="intro">
      <p class="eyebrow">Haushalt der Stadt Rothenburg ob der Tauber</p>
      <h1>Haushalt ${year}</h1>
    </header>

    <nav class="budget-years" aria-label="Haushaltsjahre">
${yearList(years, year)}
    </nav>

    <p class="budget-notice">
      ${[NOTICES[kind](document), COUNCIL_NOTES[year]].filter(Boolean).join("\n      ")}
    </p>

    <noscript>
      <p class="budget-notice">
        Für die Zahlen und Diagramme wird JavaScript benötigt.
      </p>
    </noscript>

    <p id="budgetError" class="budget-notice" role="alert" hidden>
      <strong>Die Haushaltszahlen sind gerade nicht verfügbar.</strong>
      Bitte lade die Seite neu oder versuche es später noch einmal.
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
        </table>${isNewest ? changesTable(year) : ""}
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
          Neun Aufgabenbereiche, sortiert nach Ausgaben. Öffne einen Bereich,
          um alle Beträge und den Verlauf über die Jahre zu sehen.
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
        <p>
          Die Allgemeine Finanzwirtschaft steht getrennt, weil sie keine
          Aufgabe wie Schulen oder Straßen beschreibt. Hier landen die
          Steuern, und von hier gehen die Umlagen an Landkreis und Staat ab.
          Auch Beträge, die nur zwischen den beiden Teilen des Haushalts
          verschoben werden, stehen hier. Deshalb schwankt sie stark.
        </p>
        <ul id="budgetFinance" class="budget-areas" role="list"></ul>
      </section>

${hasYearEnd ? perResidentSection : ""}
      <section class="budget-card" aria-labelledby="facilitiesTitle">
        <h2 id="facilitiesTitle">Was städtische Einrichtungen kosten: <span data-budget-kind></span></h2>
        <p>
          Die Balken zeigen, was im laufenden Betrieb nach Abzug der Einnahmen
          übrig bleibt. Öffne eine Einrichtung, um den Verlauf zu sehen. Investitionen
          sind nicht enthalten. Ob eine Einrichtung ihr Geld wert ist, sagen
          diese Zahlen nicht.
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
          können in einem anderen Jahr eingehen. Öffne ein Vorhaben, um die
          Beträge je Jahr zu sehen.${kind === "result" ? RESULT_NOTE : ""}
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
${isNewest ? projectChangesSection(year) : ""}${kind === "result" ? planResultSection(year) : ""}${createCouncilSection(year)}${isNewest ? outlookSection(year) + grantsSection(year) : ""}
      <section class="budget-card" aria-labelledby="methodTitle">
        <h2 id="methodTitle">Quellen</h2>
        <ul class="budget-notes">
${[sourceItems(budget, document), YEAR_NOTES[year]].filter(Boolean).join("\n")}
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

${createFooter({ prefix: "../" })}

  <script
    src="../assets/js/site.js"
    defer
  ></script>
  <script
    src="../assets/js/budget-common.js"
    defer
  ></script>
${isNewest ? changesScript : ""}${isNewest ? `  <script
    src="../assets/js/budget-grants.js"
    defer
  ></script>
` : ""}  <script
    src="../assets/js/budget-plan-result.js"
    defer
  ></script>
  <script
    src="../assets/js/budget-year.js"
    defer
  ></script>
</body>
</html>
`;

  return insertContents(page, hasYearEnd ? [] : ["yearEndTitle"]);
}

export function insertYearList(html, budget, history) {
  if (!YEARS_BLOCK.test(html) || !EARLIER_YEARS_BLOCK.test(html)) {
    throw new Error("In haushalt.html fehlt der Bereich für die Jahre.");
  }

  return html
    .replace(YEARS_BLOCK, (_, start, end) => start + yearCards(budget) + end)
    .replace(
      EARLIER_YEARS_BLOCK,
      (_, start, end) => start + earlierYearCards(budget, history) + end
    );
}

export async function writeBudgetPages(budget) {
  const overview = new URL("haushalt.html", root);
  const history = JSON.parse(
    await readFile(new URL("data/budget-history.json", root), "utf8")
  );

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
    insertYearList(await readFile(overview, "utf8"), budget, history),
    "utf8"
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeBudgetPages(
    JSON.parse(await readFile(new URL("data/budget.json", root), "utf8"))
  );
}
