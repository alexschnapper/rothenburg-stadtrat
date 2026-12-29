/*
 * Startseite zum Haushalt: aktueller Stand und Entwicklung über die Jahre.
 * Die einzelnen Haushalte stehen auf den Jahresseiten (budget-year.js).
 */
const TREND_FIGURES = [
  ["Gewerbesteuer", "tradeTax"],
  ["Kreisumlage", "districtLevy"],
  ["Personal", "personnel"]
];

const kindedYear = ({ year, kind }) => `${year} (${KIND_LABELS[kind]})`;

// Drei Größen in einem Diagramm: gleiche Einheit, ähnliche Höhe.
function renderFigures(timeline, year) {
  const points = timeline
    .filter(({ figures }) => figures)
    .map(({ year: pointYear, kind, figures }) => ({
      year: pointYear,
      kind,
      values: TREND_FIGURES.map(([, id]) => figures[id])
    }));
  const names = TREND_FIGURES.map(([label]) => label);
  const block = createLineChart(
    "Gewerbesteuer, Kreisumlage und Personal",
    points,
    names,
    year,
    { ...MILLIONS, unit: "in Mio. Euro" }
  );

  block.classList.add("chart-wide");
  block.querySelector(".chart").before(createLineLegend(names));
  block.append(
    createValueTable(
      "Gewerbesteuer, Kreisumlage und Personal: Beträge in Euro",
      ["Jahr", ...names],
      points.map((point) => [
        kindedYear(point),
        ...point.values.map((value) => formatNumber(value))
      ])
    )
  );
  document.getElementById("budgetFigures").append(block);
}

// Ein Diagramm mit einer Säule je Jahr und derselben Reihe als Tabelle
function createTrend(title, points, year, scale) {
  const block = createColumnChart(
    title,
    points.map((point) => ({
      year: point.year,
      columns: [{ kind: point.kind, value: point.value }]
    })),
    year,
    scale
  );

  block.append(
    createValueTable(
      `${title}: Beträge in Euro`,
      ["Jahr", "Betrag"],
      points.map((point) => [kindedYear(point), formatNumber(point.value)])
    )
  );

  return block;
}

function renderTrends(timeline, investments, year) {
  const container = document.getElementById("budgetTrends");
  const points = (value, entries = timeline) =>
    entries.map((entry) => ({
      year: entry.year,
      kind: entry.kind,
      value: value(entry)
    }));

  container.before(createKindLegend(["result", "plan", "draft", "forecast"]));
  container.append(
    createTrend(
      "Laufender Betrieb (Verwaltungshaushalt)",
      points(({ operating }) => operating.expenses.total),
      year
    ),
    createTrend(
      "Vermögenshaushalt",
      points(({ capital }) => capital.expenses.total),
      year
    ),
    createTrend(
      "Davon Investitionen",
      points((entry) => sumExpenses(projectsOfEntry(investments, entry))),
      year
    ),
    createTrend(
      "Schlüsselzuweisungen vom Freistaat",
      points(
        ({ figures }) => figures.stateGrants,
        timeline.filter(({ figures }) => figures)
      ),
      year,
      { ...MILLIONS, unit: "Einnahmen in Mio. Euro" }
    )
  );
}

function renderDebt({ yearEnds, year }, timeline) {
  const container = document.getElementById("budgetDebt");
  const points = (id) =>
    yearEnds.map((yearEnd) => ({
      year: yearEnd.year,
      kind: timeline.find((entry) => entry.year === yearEnd.year).kind,
      value: yearEnd[id]
    }));
  const scale = { ...MILLIONS, unit: "am Jahresende in Mio. Euro" };

  container.before(createKindLegend(["result", "plan", "draft"]));
  container.append(
    createTrend("Schulden", points("debt"), year, scale),
    createTrend("Allgemeine Rücklage", points("reserves"), year, scale),
    createTrend("Schulden je Einwohner", points("debtPerResident"), year, {
      unit: "am Jahresende in Euro",
      divisor: 1,
      format: formatEuro
    })
  );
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

function renderBudget(budget, investments) {
  const timeline = createTimeline(budget);
  const { operating, capital } = timeline.find(
    ({ year }) => year === budget.year
  );

  document.getElementById("budgetCurrentTotal").textContent =
    formatMillions(operating.expenses.total + capital.expenses.total, 1);
  document.getElementById("budgetSource").href = budget.sourceUrl;

  renderFigures(timeline, budget.year);
  renderTrends(timeline, investments, budget.year);
  renderDebt(budget, timeline);
  renderComparison(budget.entries);
  renderDocuments(budget);
}

loadBudget(renderBudget);
