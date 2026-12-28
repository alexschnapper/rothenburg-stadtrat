/*
 * Gemeinsame Bausteine der Haushaltsseiten: Namen, Zahlenformate, Diagramme
 * und Tabellen. Zu jedem Diagramm gibt es eine Tabelle mit den Werten.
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

// Alle Angaben zu einem Jahr, die aussagekräftigste zuletzt.
function entriesOfYear({ entries }, year) {
  return ["forecast", "draft", "plan", "result"].flatMap((kind) =>
    entries.filter((entry) => entry.year === year && entry.kind === kind)
  );
}

/* Diagramme und Tabellen */

// Kleinste gut lesbare Obergrenze für die Achse.
function niceMaximum(value) {
  const power = 10 ** Math.floor(Math.log10(value));

  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10]
    .map((step) => step * power)
    .find((step) => step >= value);
}

const MILLIONS = {
  unit: "Ausgaben in Mio. Euro",
  divisor: 1e6,
  format: (value) => formatMillions(value)
};

/*
 * Säulen je Jahr. "groups" enthält pro Jahr eine oder mehrere Säulen.
 * Zeigen oder Antippen nennt den Wert in der Zeile über dem Diagramm.
 */
function createColumnChart(title, groups, initialYear, scale = MILLIONS) {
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
        .map(({ kind, value }) => `${KIND_LABELS[kind]} ${scale.format(value)}`)
        .join(" · ");
  };

  const step = maximum / 2;
  const lines = [maximum, step, 0];

  // Auch unter der Nulllinie beschriften, zum Beispiel bei einem Defizit.
  for (let value = -step; value >= minimum; value -= step) {
    lines.push(value);
  }

  for (const value of lines) {
    const line = budgetElement(
      "span",
      "chart-line",
      budgetElement("span", "", formatNumber(value / scale.divisor, value && maximum < 10 * scale.divisor ? 2 : 0))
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
    budgetElement("p", "chart-unit", scale.unit),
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
    ...[...new Set(kinds)]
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

function createTable(caption, headings, rows) {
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

  return wrap;
}

const createDisclosure = (label, content) =>
  budgetElement(
    "details",
    "budget-values",
    budgetElement("summary", "", label),
    content
  );

const createValueTable = (...content) =>
  createDisclosure("Werte als Tabelle", createTable(...content));

// Zeile einer Tabelle, die auf Smartphones untereinander steht. Die Rollen
// bleiben so erhalten, "columns" enthält Spaltenname und Wert.
function createStackedRow(label, note, columns) {
  const heading = budgetElement("th", "", label);
  const row = budgetElement("tr", "", heading);

  if (note) {
    heading.append(budgetElement("small", "", note));
  }

  heading.scope = "row";
  heading.setAttribute("role", "rowheader");
  row.setAttribute("role", "row");

  for (const [columnLabel, value] of columns) {
    const cell = budgetElement("td", "", value);
    cell.setAttribute("role", "cell");
    // Auf Smartphones steht die Spalte vor dem Wert.
    cell.dataset.label = columnLabel;
    row.append(cell);
  }

  return row;
}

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

// Kopf eines Bereichs oder Vorhabens. Ohne "maximum" entfällt der Balken.
function createAreaHead({
  name,
  examples,
  income,
  expenses,
  maximum,
  mainText = `Ausgaben ${formatMillions(expenses)}`,
  incomeText = ` · Einnahmen ${formatMillions(income)}`
}) {
  return budgetElement(
    "span",
    "area-head",
    budgetElement("span", "area-name", name),
    " ",
    ...(examples ? [budgetElement("span", "area-examples", examples), " "] : []),
    budgetElement(
      "span",
      "area-amounts",
      budgetElement("strong", "", mainText),
      incomeText
    ),
    ...(maximum ? [createAreaBar(income, expenses, maximum)] : [])
  );
}

const createAreaSummary = (content) =>
  budgetElement("summary", "", createAreaHead(content));

// Nummern der Aufgabenbereiche nach Ausgaben, ohne die Finanzwirtschaft.
function sortedAreas(areas) {
  return areas
    .map((_, area) => area)
    .filter((area) => area !== FINANCE_AREA)
    .sort((first, second) => areas[second] - areas[first]);
}

/* Einrichtungen */

/*
 * Verteilt Einrichtungen nach dem Saldo eines Jahres auf zwei Listen: was die
 * Stadt trägt und was einen Überschuss bringt, jeweils das Größte zuerst.
 */
function renderFacilityLists({ facilities }, entry, residents, createContent) {
  const rows = facilities
    .filter(({ id }) => entry.values[id])
    .map((facility) => {
      const [income, expenses] = entry.values[facility.id];

      return { ...facility, income, expenses, cost: expenses - income };
    })
    .filter(({ cost }) => Math.round(cost) !== 0)
    .sort((first, second) => Math.abs(second.cost) - Math.abs(first.cost));
  const maximum = Math.max(...rows.map(({ cost }) => Math.abs(cost)));

  for (const [elementId, hasSurplus] of [
    ["budgetFacilities", false],
    ["budgetSurplus", true]
  ]) {
    const list = document.getElementById(elementId);
    const matches = rows.filter(({ cost }) => cost < 0 === hasSurplus);

    list.append(
      ...matches.map((row) => {
        const { name, income, expenses, cost } = row;
        const amount = Math.abs(cost);
        const perResident = residents
          ? ` · ${formatNumber(amount / residents, 2)}\u00a0€ je Einwohner`
          : "";

        return budgetElement(
          "li",
          "",
          budgetElement(
            "details",
            "area",
            createAreaSummary({
              name,
              examples: `Ausgaben ${formatEuro(expenses)}, Einnahmen ${formatEuro(income)}`,
              // Ein einfarbiger Balken in Höhe des Saldos
              income: amount,
              expenses: amount,
              maximum,
              mainText: `${hasSurplus ? "Überschuss" : "Die Stadt trägt"} ${formatEuro(amount)}`,
              incomeText: perResident
            }),
            budgetElement("div", "area-content", ...createContent(row, hasSurplus))
          )
        );
      })
    );
    // Ohne Einträge entfällt auch die Überschrift.
    list.parentElement.hidden = matches.length === 0;
  }
}

/* Investitionen */

const INVESTMENT_COUNT = 10;

/*
 * Vorhaben mit Summen über die angegebenen Spalten, die teuersten zuerst.
 * Nummern gelten nur innerhalb eines Haushalts, weil die Stadt sie später
 * für andere Vorhaben wieder verwendet.
 */
function rankProjects(projects, columns) {
  const sum = (values) =>
    columns.reduce((result, column) => result + values[column], 0);

  return projects
    .map((project) => ({
      ...project,
      expenses: sum(project.spending),
      income: sum(project.grants)
    }))
    .filter(({ expenses }) => Math.round(expenses) !== 0)
    .sort((first, second) => second.expenses - first.expenses);
}

const sumExpenses = (projects) =>
  projects.reduce((sum, { expenses }) => sum + expenses, 0);

const describeGrants = (income) =>
  Math.round(income) === 0
    ? " · keine Zuschüsse"
    : ` · Zuschüsse ${formatMillions(income)}`;

function describeRemaining(projects) {
  const remaining = projects.slice(INVESTMENT_COUNT);
  const hasNegative = remaining.some(({ expenses }) => expenses < 0);

  return (
    `Dazu kommen ${remaining.length} weitere Vorhaben mit zusammen ` +
    `${formatMillions(sumExpenses(remaining))}.` +
    (hasNegative
      ? " Einzelne Beträge sind im Original negativ und verringern die Summe."
      : "")
  );
}

// Alle Vorhaben, auch die kleinen, mit Fundstelle.
function createProjectTable(caption, projects, documentYear) {
  const table = createTable(
    caption,
    ["Vorhaben", "Ausgaben", "Zuschüsse", `Seite im PDF ${documentYear}`],
    projects.map(({ name, expenses, income, page }) => [
      name,
      formatNumber(expenses),
      formatNumber(income),
      String(page)
    ])
  );

  return createDisclosure("Alle Vorhaben als Tabelle", table);
}

/*
 * Lädt die Daten und zeigt die Seite an. Der Pfad ist relativ, damit die
 * Seite auch in einem Unterverzeichnis wie bei GitHub Pages funktioniert.
 */
async function loadBudget(directory, render) {
  try {
    const [budget, investments, facilities] = await Promise.all(
      ["budget.json", "investments.json", "facilities.json"].map(async (file) => {
        const response = await fetch(`${directory}/${file}`);

        if (!response.ok) {
          throw new Error(`${file}: ${response.status}`);
        }

        return response.json();
      })
    );

    render(budget, investments, facilities);
    document.getElementById("budgetContent").hidden = false;
  } catch (error) {
    console.error("Haushaltsdaten konnten nicht geladen werden:", error);
    document.getElementById("budgetError").hidden = false;
  }
}
