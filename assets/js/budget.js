/*
 * Übersicht zum Haushalt: Eckwerte des aktuellen Haushalts, Verlauf der
 * Aufgabenbereiche und Vergleich von Plan und Ergebnis.
 */

function renderKeyFigures(figures) {
  document.getElementById("budgetKeyFigures").append(
    ...figures.map(({ id, page, previous, current }) => {
      const [label, note] = KEY_FIGURES[id];

      return createStackedRow(label, `${note}, PDF-Seite ${page}`, [
        ["Plan 2026", formatEuro(previous)],
        ["Entwurf 2027", formatEuro(current)],
        ["Änderung", formatChange(Math.round(current) - Math.round(previous))]
      ]);
    })
  );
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
    createAreaSummary({ name, examples, income, expenses, maximum }),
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
  const sorted = sortedAreas(areas);
  const maximum = areas[sorted[0]];

  document
    .getElementById("budgetAreas")
    .append(...sorted.map((area) => createArea(area, timeline, budget, maximum)));
  document
    .getElementById("budgetFinance")
    .append(createArea(FINANCE_AREA, timeline, budget));
}

function createProject(project, columns, budget, maximum) {
  const { name, expenses, income, items, page } = project;

  return budgetElement(
    "li",
    "",
    budgetElement(
      "details",
      "area",
      createAreaSummary({
        name,
        income,
        expenses,
        maximum,
        incomeText: describeGrants(income)
      }),
      budgetElement(
        "div",
        "area-content",
        createKindLegend(columns.map(({ kind }) => kind)),
        createColumnChart(
          "Ausgaben je Jahr",
          columns.map(({ year, kind }, column) => ({
            year,
            columns: [{ kind, value: project.spending[column] }]
          })),
          budget.year
        ),
        createTable(
          `${name}: Beträge in Euro, PDF-Seite ${page}`,
          ["Posten", ...columns.map(({ year, kind }) => `${year} (${KIND_LABELS[kind]})`)],
          ["spending", "grant"].flatMap((type) =>
            items
              .filter((item) => item.type === type)
              .map(({ label, amounts }) => [
                `${type === "grant" ? "Zuschuss" : "Ausgabe"}: ${label}`,
                ...amounts.map((amount) => formatNumber(amount))
              ])
          )
        )
      )
    )
  );
}

function renderFacilities(budget, facilities) {
  // Dieselbe Auswahl wie im Verlauf der Bereiche, je Jahr ein Wert
  const years = [...new Set(facilities.entries.map(({ year }) => year))].sort();
  const timeline = years.map((year) => entriesOfYear(facilities, year).at(-1));
  const { residents } = budget.yearEnds.find(({ year }) => year === budget.year);

  renderFacilityLists(
    facilities,
    timeline.find(({ year }) => year === budget.year),
    residents,
    ({ id, name }, hasSurplus) => {
      const entries = timeline.filter(({ values }) => values[id]);
      const balance = ([income, expenses]) =>
        hasSurplus ? income - expenses : expenses - income;
      const label = hasSurplus
        ? "Einnahmen minus Ausgaben"
        : "Ausgaben minus Einnahmen";

      return [
        createKindLegend(entries.map(({ kind }) => kind)),
        createColumnChart(
          label,
          entries.map(({ year, kind, values }) => ({
            year,
            columns: [{ kind, value: balance(values[id]) }]
          })),
          budget.year,
          { unit: "in Tausend Euro", divisor: 1000, format: formatEuro }
        ),
        createValueTable(
          `${name}: Beträge in Euro`,
          ["Jahr", "Einnahmen", "Ausgaben", label],
          entries.map(({ year, kind, values }) => [
            `${year} (${KIND_LABELS[kind]})`,
            ...[...values[id], balance(values[id])].map((value) =>
              formatNumber(value)
            )
          ])
        )
      ];
    }
  );
}

function renderInvestments(budget, { documents }) {
  const { projects } = documents.at(-1);
  const columns = ["result", "plan", "draft", "forecast", "forecast", "forecast"]
    .map((kind, index) => ({ kind, year: budget.year - 2 + index }));
  // Ab dem aktuellen Haushalt bis zum Ende der Finanzplanung
  const ranked = rankProjects(projects, [2, 3, 4, 5]);
  const largest = ranked.slice(0, INVESTMENT_COUNT);

  document
    .getElementById("budgetInvestments")
    .append(
      ...largest.map((project) =>
        createProject(project, columns, budget, largest[0].expenses)
      )
    );
  document.getElementById("budgetInvestmentsRest").textContent =
    describeRemaining(ranked);
  document
    .getElementById("budgetInvestmentsRest")
    .after(
      createProjectTable(
        `Alle Vorhaben ${budget.year} bis ${budget.year + 3}: Beträge in Euro`,
        ranked,
        budget.year
      )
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

function renderBudget(budget, investments, facilities) {
  // Je Jahr ein Wert: Ergebnis, sonst Plan, Entwurf oder Finanzplanung.
  const years = [...new Set(budget.entries.map(({ year }) => year))].sort();
  const timeline = years.map((year) => entriesOfYear(budget, year).at(-1));

  document.getElementById("budgetAsOf").textContent =
    formatBudgetDate(budget.asOf);
  document.getElementById("budgetSource").href = budget.sourceUrl;

  renderTotals(timeline.find(({ year }) => year === budget.year));
  renderKeyFigures(budget.keyFigures);
  renderAreas(timeline, budget);
  renderFacilities(budget, facilities);
  renderInvestments(budget, investments);
  renderComparison(budget.entries);
  renderDocuments(budget);
}

loadBudget("data", renderBudget);
