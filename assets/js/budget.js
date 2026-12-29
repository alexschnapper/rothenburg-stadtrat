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

// Laufender Betrieb je Einwohner, soweit Einwohnerzahlen vorliegen
function renderPerResident({ yearEnds, year }, timeline) {
  const points = yearEnds.map(({ year: pointYear, residents }) => {
    const entry = timeline.find((candidate) => candidate.year === pointYear);
    const { total } = netAreas(entry);

    return {
      year: pointYear,
      kind: entry.kind,
      total,
      residents,
      value: total / residents
    };
  });
  const current = points.find((point) => point.year === year);
  const block = createColumnChart(
    "Kosten je Einwohner und Jahr",
    points.map(({ year: pointYear, kind, value }) => ({
      year: pointYear,
      columns: [{ kind, value }]
    })),
    year,
    { unit: "in Euro", divisor: 1, format: formatEuro }
  );

  document.getElementById("budgetPerResidentText").textContent =
    `${KIND_LABELS[current.kind]} ${year}: ${formatEuro(current.value)} ` +
    `je Einwohner im Jahr, das sind ${formatPerDay(current.value, year)} am Tag.`;
  block.append(
    createValueTable(
      "Kosten des laufenden Betriebs nach Abzug der Einnahmen, in Euro",
      ["Jahr", "Gesamt", "Einwohner", "je Einwohner", "am Tag"],
      points.map((point) => [
        kindedYear(point),
        formatNumber(point.total),
        formatNumber(point.residents),
        formatNumber(point.value),
        formatNumber(perDay(point.value, point.year), 2)
      ])
    )
  );
  document
    .getElementById("budgetPerResident")
    .append(createKindLegend(["result", "plan", "draft"]), block);
}

// Jahre, zu denen Plan und Ergebnis vorliegen
function planResultPairs(entries) {
  return entries
    .filter(({ kind }) => kind === "plan")
    .map((plan) => ({
      plan,
      result: entries.find(
        ({ kind, year }) => kind === "result" && year === plan.year
      )
    }))
    .filter(({ result }) => result);
}

function renderTradeTax(pairs) {
  const amounts = pairs.map(({ plan, result }) => ({
    year: plan.year,
    planned: plan.figures.tradeTax,
    actual: result.figures.tradeTax
  }));
  const signed = (value, text) => (value > 0 ? "+" : "") + text;
  const block = createColumnChart(
    "Gewerbesteuer",
    amounts.map(({ year, planned, actual }) => ({
      year,
      columns: [
        { kind: "plan", value: planned },
        { kind: "result", value: actual }
      ]
    })),
    amounts.at(-1).year,
    { ...MILLIONS, unit: "Einnahmen in Mio. Euro" }
  );

  block.append(
    createValueTable(
      "Gewerbesteuer: Einnahmen in Euro",
      ["Jahr", "Plan", "Ergebnis", "Unterschied", "in Prozent"],
      amounts.map(({ year, planned, actual }) => {
        const difference = Math.round(actual) - Math.round(planned);
        const percent = (difference / planned) * 100;

        return [
          String(year),
          formatNumber(planned),
          formatNumber(actual),
          signed(difference, formatNumber(difference)),
          signed(percent, `${formatNumber(percent)}\u00a0%`)
        ];
      })
    )
  );
  document
    .getElementById("budgetTradeTax")
    .append(createKindLegend(["plan", "result"]), block);
}

function renderComparison(pairs) {
  const container = document.getElementById("budgetComparison");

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
  renderPerResident(budget, timeline);

  const pairs = planResultPairs(budget.entries);
  renderTradeTax(pairs);
  renderInvestmentComparison(
    investments,
    pairs.map(({ plan }) => plan.year)
  );
  renderComparison(pairs);
  renderDocuments(budget);
}

loadBudget(renderBudget);
