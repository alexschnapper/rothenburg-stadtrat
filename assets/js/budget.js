/*
 * Haushaltsseite: zeichnet Eckwerte, Aufgabenbereiche und Vergleiche aus
 * data/budget.json. Zu jedem Diagramm gibt es eine Tabelle mit den Werten.
 */
const FINANCE_AREA = 9;

const AREAS = [
  ["Allgemeine Verwaltung", "zum Beispiel Rathaus, Stadtrat und Kämmerei"],
  ["Öffentliche Sicherheit und Ordnung", "zum Beispiel Brandschutz"],
  ["Schulen", "zum Beispiel die Grundschule"],
  ["Wissenschaft, Forschung, Kulturpflege", "zum Beispiel Museum, Musikschule und Stadtbücherei"],
  ["Soziale Sicherung", "zum Beispiel Kindertagesstätten und Jugendpflege"],
  ["Gesundheit, Sport, Erholung", "zum Beispiel Sportanlagen"],
  ["Bau- und Wohnungswesen, Verkehr", "zum Beispiel Straßen, Straßenreinigung und Parkplätze"],
  ["Öffentliche Einrichtungen, Wirtschaftsförderung", "zum Beispiel Abwasser, Friedhof, Märkte und Hallen"],
  ["Wirtschaftliche Unternehmen, Grund- und Sondervermögen", "zum Beispiel Forst und städtische Gebäude"],
  ["Allgemeine Finanzwirtschaft", "zum Beispiel Steuern, Umlagen und Kredite"]
];

const KIND_LABELS = {
  result: "Ergebnis",
  plan: "Plan",
  draft: "Entwurf",
  forecast: "Finanzplanung"
};

const KEY_FIGURES = {
  tradeTax: ["Gewerbesteuer", "Einnahme"],
  stateGrants: ["Schlüsselzuweisungen vom Freistaat", "Einnahme"],
  districtLevy: ["Kreisumlage an den Landkreis", "Ausgabe"],
  personnel: ["Personal", "Ausgabe"],
  reserves: ["Allgemeine Rücklage", "voraussichtlich am Jahresende"],
  debtPerResident: ["Schulden je Einwohner", "voraussichtlich am Jahresende"]
};

/* Hilfen */

function budgetElement(name, className, ...children) {
  const element = document.createElement(name);

  if (className) {
    element.className = className;
  }

  element.append(...children);

  return element;
}

// Verhindert "-0" und nutzt das typografische Minuszeichen.
function formatNumber(value, digits = 0) {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor || 0;

  return rounded
    .toLocaleString("de-DE", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })
    .replace("-", "\u2212");
}

const formatEuro = (value) => `${formatNumber(value)}\u00a0€`;
const formatMillions = (value, digits = 2) =>
  `${formatNumber(value / 1e6, digits)}\u00a0Mio.\u00a0€`;
const formatBudgetDate = (value) => value.split("-").reverse().join(".");

function formatChange(value) {
  return value > 0 ? `+${formatEuro(value)}` : formatEuro(value);
}

/* Diagramme und Tabellen */

// Kleinste gut lesbare Obergrenze für die Achse.
function niceMaximum(value) {
  const power = 10 ** Math.floor(Math.log10(value));

  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10]
    .map((step) => step * power)
    .find((step) => step >= value);
}

/*
 * Säulen je Jahr. "groups" enthält pro Jahr eine oder mehrere Säulen.
 * Zeigen oder Antippen nennt den Wert in der Zeile über dem Diagramm.
 */
function createColumnChart(title, groups, initialYear) {
  const values = groups.flatMap(({ columns }) =>
    columns.map(({ value }) => value)
  );
  const maximum = niceMaximum(Math.max(...values, 1));
  const minimum = Math.min(0, ...values);
  const range = maximum - minimum;
  const percent = (value) => `${(value / range) * 100}%`;
  const readout = budgetElement("p", "chart-readout");
  const plot = budgetElement("div", "chart-plot");

  const select = (group, element) => {
    plot.querySelector(".is-active")?.classList.remove("is-active");
    element.classList.add("is-active");
    readout.textContent =
      `${group.year}: ` +
      group.columns
        .map(({ kind, value }) => `${KIND_LABELS[kind]} ${formatMillions(value)}`)
        .join(" · ");
  };

  for (const value of [maximum, maximum / 2, 0]) {
    const line = budgetElement(
      "span",
      "chart-line",
      budgetElement("span", "", formatNumber(value / 1e6, value && maximum < 1e7 ? 2 : 0))
    );
    line.style.bottom = percent(value - minimum);
    plot.append(line);
  }

  const bars = budgetElement("div", "chart-groups");

  for (const group of groups) {
    const element = budgetElement("div", "chart-group");

    for (const { kind, value } of group.columns) {
      const slot = budgetElement("span", "chart-slot");
      const bar = budgetElement("span", `chart-bar bar-${kind}`);

      bar.style.height = percent(Math.abs(value));
      bar.style.bottom = percent(Math.min(value, 0) - minimum);
      slot.append(bar);
      element.append(slot);
    }

    const year = String(group.year);
    element.append(
      budgetElement(
        "span",
        "chart-year",
        budgetElement("span", "", year.slice(0, 2)),
        year.slice(2)
      )
    );
    element.addEventListener("pointerenter", () => select(group, element));
    element.addEventListener("click", () => select(group, element));
    bars.append(element);

    if (group.year === initialYear) {
      select(group, element);
    }
  }

  plot.append(bars);

  // Die Tabelle darunter enthält dieselben Werte für Screenreader.
  const chart = budgetElement("div", "chart", readout, plot);
  chart.setAttribute("aria-hidden", "true");

  return budgetElement(
    "div",
    "chart-block",
    budgetElement("h3", "", title),
    budgetElement("p", "chart-unit", "Ausgaben in Mio. Euro"),
    chart
  );
}

function createKindLegend(kinds) {
  const labels = {
    ...KIND_LABELS,
    plan: kinds.includes("draft") ? "Plan und Entwurf" : "Plan"
  };
  const legend = budgetElement(
    "ul",
    "budget-legend",
    ...kinds
      .filter((kind) => kind !== "draft")
      .map((kind) => {
        const swatch = budgetElement("span", `budget-swatch bar-${kind}`);
        swatch.setAttribute("aria-hidden", "true");

        return budgetElement("li", "", swatch, labels[kind]);
      })
  );
  legend.setAttribute("role", "list");

  return legend;
}

function createValueTable(caption, headings, rows) {
  const header = budgetElement("tr");
  const body = budgetElement("tbody");

  for (const heading of headings) {
    const cell = budgetElement("th", "", heading);
    cell.scope = "col";
    header.append(cell);
  }

  for (const [first, ...cells] of rows) {
    const heading = budgetElement("th", "", first);
    heading.scope = "row";
    body.append(
      budgetElement(
        "tr",
        "",
        heading,
        ...cells.map((cell) => budgetElement("td", "", cell))
      )
    );
  }

  const table = budgetElement(
    "table",
    "budget-table",
    budgetElement("caption", "", caption),
    budgetElement("thead", "", header),
    body
  );
  const wrap = budgetElement("div", "budget-table-wrap", table);
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", caption);
  wrap.tabIndex = 0;

  return budgetElement(
    "details",
    "budget-values",
    budgetElement("summary", "", "Werte als Tabelle"),
    wrap
  );
}

/* Abschnitte */

function renderTotals(entry) {
  const { operating, capital } = entry;
  const totals = [
    ["Gesamthaushalt", operating.expenses.total + capital.expenses.total, "beide Teile zusammen"],
    ["Verwaltungshaushalt", operating.expenses.total, "laufender Betrieb"],
    ["Vermögenshaushalt", capital.expenses.total, "vor allem Investitionen"]
  ];

  document.getElementById("budgetTotals").append(
    ...totals.map(([label, value, note]) =>
      budgetElement(
        "div",
        "",
        budgetElement("dt", "", label),
        budgetElement("dd", "budget-total", formatMillions(value, 1)),
        budgetElement("dd", "", note)
      )
    )
  );
}

function renderKeyFigures(figures) {
  document.getElementById("budgetKeyFigures").append(
    ...figures.map(({ id, page, previous, current }) => {
      const [label, note] = KEY_FIGURES[id];
      const heading = budgetElement(
        "th",
        "",
        label,
        budgetElement("small", "", `${note}, PDF-Seite ${page}`)
      );
      heading.scope = "row";
      heading.setAttribute("role", "rowheader");

      const cells = [
        ["Plan 2026", formatEuro(previous)],
        ["Entwurf 2027", formatEuro(current)],
        ["Änderung", formatChange(Math.round(current) - Math.round(previous))]
      ].map(([columnLabel, value]) => {
        const cell = budgetElement("td", "", value);
        cell.setAttribute("role", "cell");
        // Auf Smartphones steht die Spalte vor dem Wert.
        cell.dataset.label = columnLabel;

        return cell;
      });
      const row = budgetElement("tr", "", heading, ...cells);
      row.setAttribute("role", "row");

      return row;
    })
  );
}

function createAreaBar(income, expenses, maximum) {
  const bar = budgetElement("span", "area-bar");
  const covered = Math.min(Math.max(income, 0), expenses);

  bar.setAttribute("aria-hidden", "true");
  bar.style.width = `${(expenses / maximum) * 100}%`;

  for (const [className, value] of [
    ["swatch-covered", covered],
    ["swatch-open", expenses - covered]
  ]) {
    if (value > 0) {
      const part = budgetElement("span", className);
      part.style.flexGrow = value / expenses;
      bar.append(part);
    }
  }

  return bar;
}

function createArea(area, timeline, budget, maximum) {
  const [name, examples] = AREAS[area];
  const current = timeline.find(({ year }) => year === budget.year);
  const amount = (entry, part, side) => entry[part][side].areas[area];
  const income = amount(current, "operating", "income");
  const expenses = amount(current, "operating", "expenses");
  const chart = (title, part) =>
    createColumnChart(
      title,
      timeline.map((entry) => ({
        year: entry.year,
        columns: [{ kind: entry.kind, value: amount(entry, part, "expenses") }]
      })),
      budget.year
    );

  const details = budgetElement(
    "details",
    "area",
    budgetElement(
      "summary",
      "",
      budgetElement(
        "span",
        "area-head",
        budgetElement("span", "area-name", name),
        " ",
        budgetElement("span", "area-examples", examples),
        " ",
        budgetElement(
          "span",
          "area-amounts",
          budgetElement("strong", "", `Ausgaben ${formatMillions(expenses)}`),
          ` · Einnahmen ${formatMillions(income)}`
        ),
        ...(maximum ? [createAreaBar(income, expenses, maximum)] : [])
      )
    ),
    budgetElement(
      "div",
      "area-content",
      createKindLegend(["result", "plan", "draft", "forecast"]),
      budgetElement(
        "div",
        "budget-charts",
        chart("Laufender Betrieb", "operating"),
        chart(
          area === FINANCE_AREA
            ? "Vermögenshaushalt"
            : "Vermögenshaushalt, vor allem Investitionen",
          "capital"
        )
      ),
      createValueTable(
        `${name}: Beträge in Euro`,
        [
          "Jahr",
          "Betrieb: Einnahmen",
          "Betrieb: Ausgaben",
          "Vermögen: Einnahmen",
          "Vermögen: Ausgaben"
        ],
        timeline.map((entry) => [
          `${entry.year} (${KIND_LABELS[entry.kind]})`,
          ...["operating", "capital"].flatMap((part) =>
            ["income", "expenses"].map((side) =>
              formatNumber(amount(entry, part, side))
            )
          )
        ])
      )
    )
  );

  return budgetElement("li", "", details);
}

function renderAreas(timeline, budget) {
  const current = timeline.find(({ year }) => year === budget.year);
  const { areas } = current.operating.expenses;
  const sorted = areas
    .map((_, area) => area)
    .filter((area) => area !== FINANCE_AREA)
    .sort((first, second) => areas[second] - areas[first]);
  const maximum = areas[sorted[0]];

  document
    .getElementById("budgetAreas")
    .append(...sorted.map((area) => createArea(area, timeline, budget, maximum)));
  document
    .getElementById("budgetFinance")
    .append(createArea(FINANCE_AREA, timeline, budget));
}

function renderComparison(entries) {
  const container = document.getElementById("budgetComparison");
  const pairs = entries
    .filter(({ kind }) => kind === "plan")
    .map((plan) => ({
      plan,
      result: entries.find(
        ({ kind, year }) => kind === "result" && year === plan.year
      )
    }))
    .filter(({ result }) => result);

  container.before(createKindLegend(["plan", "result"]));

  for (const [part, title] of [
    ["operating", "Verwaltungshaushalt"],
    ["capital", "Vermögenshaushalt"]
  ]) {
    const block = createColumnChart(
      title,
      pairs.map(({ plan, result }) => ({
        year: plan.year,
        columns: [plan, result].map((entry) => ({
          kind: entry.kind,
          value: entry[part].expenses.total
        }))
      })),
      pairs.at(-1).plan.year
    );

    block.append(
      createValueTable(
        `${title}: Ausgaben in Euro`,
        ["Jahr", "Plan", "Ergebnis", "Unterschied"],
        pairs.map(({ plan, result }) => {
          const amounts = [plan, result].map((entry) =>
            Math.round(entry[part].expenses.total)
          );
          const difference = amounts[1] - amounts[0];

          return [
            String(plan.year),
            ...amounts.map((value) => formatNumber(value)),
            (difference > 0 ? "+" : "") + formatNumber(difference)
          ];
        })
      )
    );
    container.append(block);
  }
}

function renderDocuments({ documents }) {
  document.getElementById("budgetDocuments").append(
    ...documents.map(({ year, createdAt, page }) =>
      budgetElement(
        "li",
        "",
        `Haushalt ${year}, Stand ${formatBudgetDate(createdAt)}, ` +
        `Übersicht ab PDF-Seite ${page}`
      )
    )
  );
}

function renderBudget(budget) {
  // Je Jahr ein Wert: Ergebnis, sonst Plan, Entwurf oder Finanzplanung.
  const results = budget.entries.filter(({ kind }) => kind === "result");
  const timeline = budget.entries
    .filter(
      ({ kind, year }) =>
        kind !== "plan" || !results.some((entry) => entry.year === year)
    )
    .sort((first, second) => first.year - second.year);

  document.getElementById("budgetAsOf").textContent =
    formatBudgetDate(budget.asOf);
  document.getElementById("budgetSource").href = budget.sourceUrl;

  renderTotals(timeline.find(({ year }) => year === budget.year));
  renderKeyFigures(budget.keyFigures);
  renderAreas(timeline, budget);
  renderComparison(budget.entries);
  renderDocuments(budget);
  document.getElementById("budgetContent").hidden = false;
}

async function initBudget() {
  try {
    const response = await fetch("data/budget.json");

    if (!response.ok) {
      throw new Error(`data/budget.json: ${response.status}`);
    }

    renderBudget(await response.json());
  } catch (error) {
    console.error("Haushaltsdaten konnten nicht geladen werden:", error);
    document.getElementById("budgetError").hidden = false;
  }
}

initBudget();
