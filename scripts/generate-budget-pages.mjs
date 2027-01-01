import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { createCouncilSection } from "./budget-council.mjs";
import {
  createFooter,
  createHeader,
  createShareTags,
  HEAD_START
} from "./site-layout.mjs";

/*
 * Erzeugt eine Seite je Haushaltsjahr (haushalt/*.html) und in haushalt.html
 * die Karten der Jahre und die Liste, was noch fehlt. Ab 2019 kommen die
 * Zahlen aus data/budget.json, davor Eckwerte aus data/budget-history.json, 2018
 * auch das Ergebnis nach Aufgabenbereichen.
 * Die Seiten nicht von Hand ändern.
 */
const root = new URL("../", import.meta.url);
// Namen der Aufgabenbereiche stehen nur einmal, im Skript der Seiten.
const { AREAS, FINANCE_AREA, sortedAreas } = runInNewContext(
  `${readFileSync(new URL("assets/js/budget-common.js", root), "utf8")}
  ({ AREAS, FINANCE_AREA, sortedAreas });`,
  {}
);
const YEARS_BLOCK =
  /(<!-- Jahre: erzeugt [^\n]*-->\n)[\s\S]*?(\n *<!-- Ende Jahre -->)/;
const MISSING_BLOCK =
  /(<!-- Fehlende Angaben: erzeugt [^\n]*-->\n)[\s\S]*?(\n *<!-- Ende fehlende Angaben -->)/;

const germanDate = (value) => value.split("-").reverse().join(".");

const agendaLink = (date, item, label) =>
  `<a href="../sitzungen.html?sitzung=${date}#top-${item}">${label}</a>`;

/*
 * Beratung im Stadtrat, soweit die Tagesordnungen eingepflegt sind. Von Hand
 * gepflegt: beim Beschluss des Haushalts und bei neuen Terminen anpassen.
 */
const COUNCIL_NOTES = {
  2019: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2019-03-28", "2", "28.03.2019")} verabschiedet. Geplant waren
      37.981.882&nbsp;€ im Verwaltungshaushalt und 10.271.523&nbsp;€ im
      Vermögenshaushalt, dazu 4.099.190&nbsp;€ neue Kredite.`,
  2020: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2020-02-20", "2", "20.02.2020")} beschlossen, mit
      38.085.400&nbsp;€ im Verwaltungshaushalt und 12.821.140&nbsp;€ im
      Vermögenshaushalt. Wegen der Corona-Pandemie folgte am
      ${agendaLink("2020-09-24", "5", "24.09.2020")} ein Nachtragshaushalt mit
      niedrigeren Summen. Laut Vorlage stiegen die geplanten neuen Kredite
      dadurch von 251.042&nbsp;€ auf 3.330.426&nbsp;€. Die Planzahlen auf
      dieser Seite enthalten den Nachtrag.`,
  2021: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2021-03-25", "3", "25.03.2021")} beschlossen.`,
  2022: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2022-04-07", "1", "07.04.2022")} beschlossen.`,
  2023: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2023-03-30", "3", "30.03.2023")} beschlossen.`,
  2024: `Der Stadtrat hat den Haushalt am
      ${agendaLink("2024-03-21", "3", "21.03.2024")} beschlossen.`,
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
  2014: `          <li>
            In der Jahresrechnung passt die Plansumme (42.937.739&nbsp;€) nicht
            zu ihren Teilen (zusammen 42.393.739&nbsp;€). Hier stehen die Teile.
          </li>`,
  2018: `          <li>
            Bei der Rücklage passen die Unterlagen der Stadt nicht ganz
            zusammen: Die Jahresrechnung 2017 endet mit 592.142&nbsp;€, die von
            2018 beginnt mit 544.142&nbsp;€. Für Ende 2018 nennt der
            Nachtragshaushalt 2020 477.303&nbsp;€. Hier steht der Wert aus der
            Jahresrechnung.
          </li>`,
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

// Alle Jahre mit eigener Seite: ab 2019 ausführlich, davor nur Eckwerte
export function pageYears(budget, history) {
  const detailed = budget.entries
    .filter(({ year }) => year <= budget.year)
    .map(({ year }) => year);
  const older = history.years
    .filter(({ plan, result }) => plan || result)
    .map(({ year }) => year);

  return [...new Set([...older, ...detailed])].sort();
}

const historyEntry = (history, year) =>
  history.years.find((entry) => entry.year === year);

// Karten der Startseite, das neueste Jahr zuerst
function yearCards(budget, history) {
  const items = pageYears(budget, history)
    .map((year) => {
      const older = historyEntry(history, year);

      if (older) {
        const { operating, capital } = older.result ?? older.plan;

        return {
          year,
          kind: older.result ? "result" : "plan",
          total: operating + capital,
          note: `
          <span class="year-card-note">${older.areas ? "Eckwerte und Bereiche" : "nur Eckwerte"}</span>`
        };
      }

      const { kind, operating, capital } = latestEntry(budget, year);
      const total = operating.expenses.total + capital.expenses.total;

      return { year, kind, total, note: "" };
    })
    .reverse();
  const maximum = Math.max(...items.map(({ total }) => total));
  const cards = items.map(({ year, kind, total, note }) =>
    `        <li class="overview-card year-card">
          <a href="haushalt/${year}.html">Haushalt ${year}</a>
          <span class="year-card-total">${formatTotal(total)}</span>
          <span class="year-card-kind">${KIND_NAMES[kind]}</span>${note}
          <span class="year-card-bar bar-${kind}" style="width: ${((total / maximum) * 100).toFixed(1)}%" aria-hidden="true"></span>
        </li>`
  );

  return `      <ul class="year-cards" role="list">\n${cards.join("\n")}\n      </ul>`;
}

// "2011, 2018 bis 2021"
function formatYears(years) {
  const ranges = [];

  for (const year of [...years].sort()) {
    const last = ranges.at(-1);

    if (last && year === last.at(-1) + 1) {
      last.push(year);
    } else {
      ranges.push([year]);
    }
  }

  return ranges
    .flatMap((range) =>
      range.length > 2 ? [`${range[0]} bis ${range.at(-1)}`] : range
    )
    .join(", ");
}

/*
 * Was zu den vergangenen Haushalten noch fehlt. Kommen Daten dazu, wird die
 * Liste beim nächsten Erzeugen kürzer.
 */
function missingData(budget, history) {
  const past = budget.year - 1;
  const has = (year, kind) =>
    budget.entries.some((entry) => entry.year === year && entry.kind === kind);
  const older = history.years;
  const detailed = [
    ...new Set(budget.entries.map(({ year }) => year).filter((year) => year < past))
  ];

  return [
    ["Haushalt", older.filter(({ plan, result }) => !plan && !result)],
    [
      "Ergebnis",
      [
        ...older.filter(({ plan, result }) => plan && !result),
        ...detailed.filter((year) => !has(year, "result"))
      ]
    ],
    [
      "Schulden und Rücklage am Jahresende",
      [
        ...older.filter(({ debt, reserves }) => debt === null || reserves === null),
        ...detailed.filter(
          (year) =>
            ![...budget.yearEnds, ...history.yearEnds].some(
              (entry) => entry.year === year
            )
        )
      ]
    ],
    ["Kreisumlage", older.filter(({ figures }) => !figures?.districtLevy)],
    [
      "Plan nach Aufgabenbereichen",
      [
        ...older.filter(({ areas }) => areas),
        ...detailed.filter(
          (year) =>
            !has(year, "plan") &&
            !history.plans?.some((plan) => plan.year === year)
        )
      ]
    ],
    [
      "Plan der Einrichtungen und Vorhaben",
      detailed.filter((year) => !has(year, "plan"))
    ],
    ["Aufgabenbereiche", older.filter(({ areas }) => !areas)],
    ["Einrichtungen und einzelne Vorhaben", older]
  ]
    .map(([label, entries]) => [
      label,
      entries.map((entry) => entry.year ?? entry)
    ])
    .filter(([, years]) => years.length > 0);
}

function missingList(budget, history) {
  const items = missingData(budget, history).map(
    ([label, years]) => `        <li>
          <strong>${label}</strong>
          <span>${formatYears(years)}</span>
        </li>`
  );

  return `      <ul class="missing-data" role="list">\n${items.join("\n")}\n      </ul>`;
}

function sourceItems(budget, history, year) {
  const document = budget.documents.find((entry) => entry.year === year);
  const byYear = (value) =>
    budget.documents.find((entry) => entry.year === value);
  const pages = ({ page, financePage, personnelPage }) =>
    `PDF-Seiten ${[page, personnelPage, financePage].join(", ")}`;
  const archive = `<a href="${budget.sourceUrl}" target="_blank" rel="noopener">Ratsinformationssystem</a>`;
  const items = [];

  if (document) {
    const link = document.url
      ? `<a href="${document.url}" target="_blank" rel="noopener">Original der Stadt als PDF</a>`
      : `das Original steht im
            ${archive}`;

    items.push(
      `Entwurf: Haushalt ${year}, Stand ${germanDate(document.createdAt)},
            ${pages(document)}; ${link}`
    );
  } else {
    items.push(
      `Der Haushaltsplan ${year} selbst liegt hier nicht vor. Die Zahlen stehen
            in späteren Haushaltsplänen im ${archive}.`
    );
  }

  if (budget.entries.some((entry) => entry.year === year && entry.kind === "plan")) {
    items.push(
      `Plan: Vorjahresspalte im Haushalt ${year + 1}, ${pages(byYear(year + 1))}`
    );
  } else {
    items.push(
      ...(history.plans ?? [])
        .filter((plan) => plan.year === year)
        .map(
          ({ source }) =>
            `Plan: Vorjahresspalte im ${source.title}, Sitzungspaket vom
            ${germanDate(source.meeting)}, PDF-Seiten ${source.pages.join(", ")}`
        )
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
      <section class="budget-card is-wide-text" aria-labelledby="perResidentTitle">
        <h2 id="perResidentTitle">Was die Stadt pro Person einsetzt: <span data-budget-kind></span></h2>
        <p id="budgetPerResidentText"></p>
        <p>
          So viel steckt die Stadt rechnerisch pro Einwohnerin und
          Einwohner<span id="residentsCount"></span> in
          ihre Aufgaben: die Ausgaben im laufenden Betrieb minus Einnahmen wie
          Gebühren und Zuschüsse. Das Geld kommt vor allem aus Steuern. Beträge,
          die Bereiche untereinander verrechnen, sind enthalten.
        </p>
        <ul id="budgetPerResident" class="budget-areas" role="list"></ul>
        <p class="chart-source">
          <a href="../haushalt.html#residentsSource">Woher die Einwohnerzahl
          stammt</a>
        </p>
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

/*
 * Rahmen aller Jahresseiten. "content" steht zwischen Jahresauswahl und
 * Blättern, "scripts" nennt die Dateien nach site.js.
 */
function createPage({ years, year, title, description, notice, content, scripts }) {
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
  <link
    rel="stylesheet"
    href="../assets/css/ring-chart.css"
  >
</head>

<!-- Erzeugt von scripts/generate-budget-pages.mjs, nicht von Hand ändern -->
<body data-budget-year="${year}">
${createHeader({ section: "haushalt.html", prefix: "../" })}

  <main id="inhalt" class="page-shell budget-page" tabindex="-1">
    <p class="budget-back">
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
      ${notice}
    </p>

${content}

    <nav class="budget-pager" aria-label="Vorheriges und nächstes Jahr">
${pager}
    </nav>
  </main>

${createFooter({ prefix: "../" })}

  <script
    src="../assets/js/site.js"
    defer
  ></script>
${scripts
  .map(
    (file) => `  <script
    src="../assets/js/${file}"
    defer
  ></script>
`
  )
  .join("")}</body>
</html>
`;
}

const formatEuro = (value) =>
  `${Math.round(value).toLocaleString("de-DE").replace("-", "−")}&nbsp;€`;

function historyRow(label, note, plan, result, maximum) {
  const difference = plan !== null && result !== null
    ? Math.round(result) - Math.round(plan)
    : null;
  const cells = [
    ["Plan", plan === null ? "fehlt noch" : formatEuro(plan)],
    ["Ergebnis", result === null ? "fehlt noch" : formatEuro(result)],
    [
      "Unterschied",
      difference === null
        ? "–"
        : `${difference > 0 ? "+" : ""}${formatEuro(difference)}`
    ]
  ];
  const bars = [["plan", plan], ["result", result]]
    .filter(([, value]) => value !== null)
    .map(
      ([kind, value]) =>
        `<span class="plan-result-bar bar-${kind}" style="width: ${((value / maximum) * 100).toFixed(1)}%"></span>`
    )
    .join("");

  return `            <tr role="row">
              <th scope="row" role="rowheader">${label}<small>${note}</small><span class="history-bars" aria-hidden="true">${bars}</span></th>
${cells
  .map(([name, value]) => `              <td role="cell" data-label="${name}">${value}</td>`)
  .join("\n")}
            </tr>`;
}

// Die Rollen bleiben so auch in der Smartphone-Ansicht erhalten.
const historyTable = (
  labelId,
  heading,
  rows,
  columns = ["Plan", "Ergebnis", "Unterschied"]
) => `      <table
        class="budget-table budget-changes"
        role="table"
        aria-labelledby="${labelId}"
      >
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">${heading}</th>
${columns.map((name) => `            <th scope="col" role="columnheader">${name}</th>`).join("\n")}
          </tr>
        </thead>
        <tbody role="rowgroup">
${rows.join("\n")}
        </tbody>
      </table>`;

const ROUNDED_NOTES = {
  2013: "ist im Original gerundet",
  2017: "enthält im Original einen Tippfehler"
};

const HISTORY_FIGURES = [
  ["tradeTax", "Gewerbesteuer", "Einnahme"],
  ["stateGrants", "Schlüsselzuweisung vom Freistaat", "Einnahme"],
  ["districtLevy", "Kreisumlage an den Landkreis", "Ausgabe"],
  ["personnel", "Personal", "Ausgabe"],
  ["investments", "Investitionen", "Ausgabe"]
];

function figureRows(figures) {
  const known = HISTORY_FIGURES.filter(([id]) => figures[id]);
  const maximum = Math.max(
    ...known.flatMap(([id]) => [figures[id].plan, figures[id].result ?? 0])
  );

  return known.map(([id, label, note]) =>
    historyRow(label, note, figures[id].plan, figures[id].result, maximum)
  );
}

// Einnahmen und Ausgaben je Bereich, die Allgemeine Finanzwirtschaft am Ende
function areaTable(labelId, { income, expenses }) {
  const order = sortedAreas(expenses.areas);
  const maximum = expenses.areas[order[0]];
  const rows = [...order, FINANCE_AREA].map((area) => {
    const [received, spent] = [income, expenses].map(({ areas }) =>
      Math.round(areas[area])
    );
    const cells = [
      ["Einnahmen", received],
      ["Ausgaben", spent],
      ["Unterschied", spent - received]
    ];
    // Die Finanzwirtschaft ist keine Aufgabe und bekommt keinen Balken.
    const bar = area === FINANCE_AREA
      ? ""
      : `<span class="history-bars" aria-hidden="true"><span class="plan-result-bar bar-result" style="width: ${((spent / maximum) * 100).toFixed(1)}%"></span></span>`;

    return `            <tr role="row">
              <th scope="row" role="rowheader">${AREAS[area][0]}<small>${AREAS[area][1]}</small>${bar}</th>
${cells
  .map(([name, value]) => `              <td role="cell" data-label="${name}">${formatEuro(value)}</td>`)
  .join("\n")}
            </tr>`;
  });

  return historyTable(labelId, "Bereich", rows, [
    "Einnahmen",
    "Ausgaben",
    "Unterschied"
  ]);
}

const historyAreasSection = ({ operating, capital, meeting, page }) => `

    <section class="budget-card" aria-labelledby="areasTitle">
      <h2 id="areasTitle">Ergebnis nach Aufgaben</h2>
      <p>
        Sortiert nach Ausgaben, die Balken zeigen die Ausgaben. Der Unterschied
        ist Ausgaben minus Einnahmen. Die Allgemeine
        Finanzwirtschaft steht am Ende, weil sie keine Aufgabe wie Schulen oder
        Straßen beschreibt: Hier landen vor allem Steuern, Umlagen und Kredite.
        Der Plan je Bereich fehlt noch.
      </p>

      <h3 id="operatingAreasTitle">Laufender Betrieb (Verwaltungshaushalt)</h3>
${areaTable("operatingAreasTitle", operating)}

      <h3 id="capitalAreasTitle">Vermögenshaushalt</h3>
      <p>
        Vor allem Investitionen. Einzelne Einnahmen sind negativ, so stehen sie
        im Original.
      </p>
${areaTable("capitalAreasTitle", capital)}
      <p>
        Quelle: Nachtragshaushalt 2020, Sitzungspaket vom ${germanDate(meeting)},
        PDF-Seite&nbsp;${page}.
      </p>
    </section>`;

// "Aus den Sitzungsunterlagen vom 31.01.2019 (PDF-Seiten 22, 23 und 24)."
function historySources(figures) {
  const pages = {};

  for (const { meeting, page } of Object.values(figures).filter(Boolean)) {
    (pages[meeting] ??= new Set()).add(page);
  }

  const sources = Object.entries(pages)
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([meeting, numbers]) => {
      const list = [...numbers].sort((first, second) => first - second);

      return `${germanDate(meeting)} (PDF-${list.length > 1 ? "Seiten" : "Seite"} ${list.join(", ")})`;
    });

  return `Aus den Sitzungsunterlagen vom ${sources.join(" und vom ")}.`;
}

// Vor 2019 gibt es nur Eckwerte. Diese Seiten kommen ohne eigenes Skript aus.
function createHistoryPage(budget, history, year) {
  const {
    plan,
    result,
    debt,
    reserves,
    figures,
    areas,
    tradeTaxRate,
    adopted,
    changes
  } = historyEntry(history, year);
  const sum = (values) => values && values.operating + values.capital;
  const maximum = Math.max(sum(plan), sum(result) ?? 0);
  const details = [
    ["Geplante neue Kredite", formatEuro(plan.loans), "nicht immer oder erst später aufgenommen"],
    [
      "Schulden am 31.12.",
      debt === null ? "fehlt noch" : formatEuro(debt),
      "ohne genehmigte und noch nicht genutzte Kredite"
    ],
    [
      "Allgemeine Rücklage am 31.12.",
      reserves === null ? "fehlt noch" : formatEuro(reserves),
      "das Ersparte der Stadt"
    ],
    ["Hebesatz der Gewerbesteuer", `${tradeTaxRate}&nbsp;%`, "bestimmt, wie viel Gewerbesteuer Betriebe zahlen"]
  ];
  const decisions = [
    `${agendaLink(adopted.meeting, adopted.item, `Verabschiedet am ${germanDate(adopted.meeting)}`)}`,
    ...changes.map(
      ({ meeting, item, text }) =>
        `${agendaLink(meeting, item, `Geändert am ${germanDate(meeting)}`)}: ${text}`
    ),
    ...(result
      ? [
          `${agendaLink(result.meeting, result.item, `Jahresrechnung vom ${germanDate(result.meeting)}`)}, PDF-Seite&nbsp;${result.page} im Sitzungspaket`
        ]
      : [])
  ];
  const content = `    <section class="budget-card" aria-labelledby="overviewTitle">
      <h2 id="overviewTitle">Plan und Ergebnis</h2>
      <p>
        Gesamte Ausgaben. Der Plan ist der zuletzt geänderte Stand.${
          result ? RESULT_NOTE : ""
        }
      </p>
      <ul class="budget-legend" role="list">
        <li><span class="budget-swatch bar-plan" aria-hidden="true"></span>Plan</li>${
          result
            ? `
        <li><span class="budget-swatch bar-result" aria-hidden="true"></span>Ergebnis</li>`
            : ""
        }
      </ul>
${historyTable("overviewTitle", "Ausgaben", [
  historyRow("Gesamthaushalt", "beide Teile zusammen", sum(plan), sum(result), maximum),
  historyRow("Verwaltungshaushalt", "laufender Betrieb", plan.operating, result?.operating ?? null, maximum),
  historyRow("Vermögenshaushalt", "vor allem Investitionen", plan.capital, result?.capital ?? null, maximum)
])}
    </section>

    <section class="budget-card" aria-labelledby="figuresTitle">
      <h2 id="figuresTitle">${figures.districtLevy ? "Steuern, Kreisumlage, Personal und Investitionen" : "Steuern, Personal und Investitionen"}</h2>
      <p>
        ${historySources(figures)} Investitionen sind die Summe der Ausgaben für
        Käufe, Bau und Zuschüsse.${
          figures.tradeTax.rounded
            ? ` Das Ergebnis der Gewerbesteuer ${ROUNDED_NOTES[year]}, hier steht es auf Tausend Euro.`
            : ""
        }
      </p>
${historyTable("figuresTitle", "Angabe", figureRows(figures))}
    </section>${areas ? historyAreasSection(areas) : ""}

    <section class="budget-card" aria-labelledby="debtTitle">
      <h2 id="debtTitle">Kredite, Schulden und Rücklage</h2>
      <dl class="budget-totals">
${details
  .map(
    ([label, value, note]) => `        <div>
          <dt>${label}</dt>
          <dd class="budget-total">${value}</dd>
          <dd>${note}</dd>
        </div>`
  )
  .join("\n")}
      </dl>
    </section>

    <section class="budget-card" aria-labelledby="decisionsTitle">
      <h2 id="decisionsTitle">Beschlüsse und Quellen</h2>
      <ul class="budget-notes">
${[...decisions.map((item) => `          <li>${item}</li>`), YEAR_NOTES[year]].filter(Boolean).join("\n")}
      </ul>
      <p>
        Dies ist kein offizielles Angebot der Stadt. Den Vergleich mit anderen
        Jahren zeigen <a href="../haushalt.html#historyTitle">Ältere Haushalte</a>.
      </p>
    </section>`;

  return createPage({
    years: pageYears(budget, history),
    year,
    title: `Haushalt ${year} – Stadtrat Rothenburg`,
    description:
      `Haushalt ${year} der Stadt Rothenburg ob der Tauber: ` +
      "Plan, Ergebnis, Kredite und Beschlüsse",
    notice: `<strong>${areas ? "Hier gibt es Eckwerte und das Ergebnis nach Aufgaben." : "Hier gibt es nur Eckwerte."}</strong>
      Sie stammen aus den Sitzungsunterlagen des Stadtrats. Der Haushaltsplan
      liegt hier nicht vor, deshalb fehlen ${areas ? "" : "Aufgabenbereiche, "}Einrichtungen und
      einzelne Vorhaben.${result ? "" : " Auch das Ergebnis ist noch nicht eingepflegt."}`,
    content,
    scripts: areas
      ? ["ring-chart.js", "budget-common.js", "budget-history-year.js"]
      : []
  });
}

export function createYearPage(budget, history, year) {
  if (historyEntry(history, year)) {
    return createHistoryPage(budget, history, year);
  }

  const document = budget.documents.find((entry) => entry.year === year);
  const { kind } = latestEntry(budget, year);
  const isNewest = year === budget.year;
  const newest = budget.documents.at(-1);
  const hasPlanAndResult = ["plan", "result"].every((value) =>
    budget.entries.some((entry) => entry.year === year && entry.kind === value)
  );

  // Vor 2022 fehlen Einwohnerzahl, Rücklage und Schulden.
  const hasYearEnd = budget.yearEnds.some((entry) => entry.year === year);

  const title = `Haushalt ${year} – Stadtrat Rothenburg`;
  const description =
    `Haushalt ${year} der Stadt Rothenburg ob der Tauber: ` +
    "Einnahmen, Ausgaben, Investitionen und Einrichtungen";

  const content = `    <noscript>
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

      <section class="budget-card" aria-labelledby="investmentAreasTitle">
        <h2 id="investmentAreasTitle">Vermögenshaushalt nach Aufgaben: <span data-budget-kind></span></h2>
        <p>
          Vor allem Investitionen. Die Allgemeine Finanzwirtschaft, zum Beispiel
          mit der Tilgung von Krediten, ist nicht enthalten. In Ergebnissen sind
          einzelne Beträge im Original negativ; sie bekommen keinen Balken.
        </p>

        <ul class="budget-legend" role="list">
          <li>
            <span class="budget-swatch swatch-covered" aria-hidden="true"></span>
            durch Einnahmen des Bereichs gedeckt, zum Beispiel Zuschüsse
          </li>
          <li>
            <span class="budget-swatch swatch-open" aria-hidden="true"></span>
            übrige Ausgaben
          </li>
        </ul>

        <ul id="budgetInvestmentAreas" class="budget-areas" role="list"></ul>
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
${isNewest ? projectChangesSection(year) : ""}${hasPlanAndResult ? planResultSection(year) : ""}${createCouncilSection(year)}${isNewest ? outlookSection(year) + grantsSection(year) : ""}
      <section class="budget-card" aria-labelledby="methodTitle">
        <h2 id="methodTitle">Quellen</h2>
        <ul class="budget-notes">
${[sourceItems(budget, history, year), YEAR_NOTES[year]].filter(Boolean).join("\n")}
        </ul>
        <p>
          Dies ist kein offizielles Angebot der Stadt. Begriffe und Hinweise
          zu den Zahlen stehen in der
          <a href="../haushalt.html#termsTitle">Haushaltsübersicht</a>.
        </p>
      </section>
    </div>`;
  const page = createPage({
    years: pageYears(budget, history),
    year,
    title,
    description,
    notice: [NOTICES[kind](document), COUNCIL_NOTES[year]]
      .filter(Boolean)
      .join("\n      "),
    content,
    scripts: [
      "ring-chart.js",
      "budget-common.js",
      ...(isNewest ? ["budget-changes.js", "budget-grants.js"] : []),
      "budget-plan-result.js",
      "budget-year.js"
    ]
  });

  return insertContents(page, hasYearEnd ? [] : ["yearEndTitle"]);
}

export function insertYearList(html, budget, history) {
  if (!YEARS_BLOCK.test(html) || !MISSING_BLOCK.test(html)) {
    throw new Error("In haushalt.html fehlt der Bereich für die Jahre.");
  }

  return html
    .replace(YEARS_BLOCK, (_, start, end) => start + yearCards(budget, history) + end)
    .replace(
      MISSING_BLOCK,
      (_, start, end) => start + missingList(budget, history) + end
    );
}

export async function writeBudgetPages(budget) {
  const overview = new URL("haushalt.html", root);
  const history = JSON.parse(
    await readFile(new URL("data/budget-history.json", root), "utf8")
  );

  await mkdir(new URL("haushalt/", root), { recursive: true });

  for (const year of pageYears(budget, history)) {
    await writeFile(
      new URL(`haushalt/${year}.html`, root),
      createYearPage(budget, history, year),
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
