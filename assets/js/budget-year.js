/*
 * Seite zu einem Haushaltsjahr. Das Jahr steht in data-budget-year am body,
 * die Seiten erzeugt scripts/generate-budget-pages.mjs.
 */

const YEAR_FIGURES = ["tradeTax", "stateGrants", "districtLevy", "personnel"];

function renderYearFacilities(facilities, year, residents) {
  const entries = entriesOfYear(facilities, year).filter(
    ({ kind }) => kind !== "forecast"
  );

  renderFacilityLists(
    facilities,
    entries.at(-1),
    residents,
    ({ id, name }, hasSurplus) => {
      const rows = [
        ["Einnahmen", ([income]) => income],
        ["Ausgaben", ([, expenses]) => expenses],
        hasSurplus
          ? ["Einnahmen minus Ausgaben", ([income, expenses]) => income - expenses]
          : ["Ausgaben minus Einnahmen", ([income, expenses]) => expenses - income]
      ];

      return [
        createTable(
          `${name}: Beträge in Euro`,
          ["Angabe", ...entries.map(({ kind }) => KIND_LABELS[kind])],
          rows.map(([label, value]) => [
            label,
            // Neue Einrichtungen fehlen in älteren Haushalten.
            ...entries.map(({ values }) =>
              values[id] ? formatNumber(value(values[id])) : "keine Angabe"
            )
          ])
        )
      ];
    }
  );
}

const DOCUMENT_OFFSETS = { draft: 0, plan: 1, result: 2 };

/*
 * Vorhaben eines Jahres. Entwurf, Plan und Ergebnis stehen in drei
 * aufeinanderfolgenden Haushalten jeweils in einer anderen Spalte.
 */
function yearProjects({ documents }, year, kind) {
  const offset = DOCUMENT_OFFSETS[kind];
  const { projects } = documents.find(
    (document) => document.year === year + offset
  );

  return rankProjects(projects, [2 - offset]);
}

function renderYearInvestments(projects, documentYear) {
  const largest = projects.slice(0, INVESTMENT_COUNT);
  const remaining = document.getElementById("budgetInvestmentsRest");

  document.getElementById("budgetInvestments").append(
    ...largest.map(({ name, income, expenses }) =>
      budgetElement(
        "li",
        "area project",
        createAreaHead({
          name,
          income,
          expenses,
          maximum: largest[0].expenses,
          incomeText: describeGrants(income)
        })
      )
    )
  );
  remaining.textContent = describeRemaining(projects);
  remaining.after(
    createProjectTable(
      "Alle Vorhaben: Beträge in Euro",
      projects,
      documentYear
    )
  );
}

function renderComparisonTable(entries, investments) {
  const header = document.getElementById("budgetYearHead");
  const body = document.getElementById("budgetYearRows");
  const total = (entry, part) => entry[part].expenses.total;
  const rows = [
    ["Gesamthaushalt", "beide Teile zusammen", (entry) => total(entry, "operating") + total(entry, "capital")],
    ["Verwaltungshaushalt", "laufender Betrieb", (entry) => total(entry, "operating")],
    ["Vermögenshaushalt", "vor allem Investitionen", (entry) => total(entry, "capital")],
    [
      "Investitionen",
      "bauen, kaufen und Zuschüsse dafür",
      ({ year, kind }) => sumExpenses(yearProjects(investments, year, kind))
    ],
    ...YEAR_FIGURES.map((id) => [...KEY_FIGURES[id], ({ figures }) => figures[id]])
  ];

  for (const { kind } of entries) {
    const cell = budgetElement("th", "", KIND_LABELS[kind]);
    cell.scope = "col";
    cell.setAttribute("role", "columnheader");
    header.append(cell);
  }

  body.append(
    ...rows.map(([label, note, value]) =>
      createStackedRow(
        label,
        note,
        entries.map((entry) => [KIND_LABELS[entry.kind], formatEuro(value(entry))])
      )
    )
  );
}

function createYearArea(area, entries, maximum) {
  const [name, examples] = AREAS[area];
  const { operating } = entries.at(-1);
  const income = operating.income.areas[area];
  const expenses = operating.expenses.areas[area];

  return budgetElement(
    "li",
    "",
    budgetElement(
      "details",
      "area",
      createAreaSummary({ name, examples, income, expenses, maximum }),
      budgetElement(
        "div",
        "area-content",
        createTable(
          `${name}: Beträge in Euro`,
          ["Angabe", ...entries.map(({ kind }) => KIND_LABELS[kind])],
          [
            ["Betrieb: Einnahmen", "operating", "income"],
            ["Betrieb: Ausgaben", "operating", "expenses"],
            ["Vermögen: Einnahmen", "capital", "income"],
            ["Vermögen: Ausgaben", "capital", "expenses"]
          ].map(([label, part, side]) => [
            label,
            ...entries.map((entry) => formatNumber(entry[part][side].areas[area]))
          ])
        )
      )
    )
  );
}

function renderYearAreas(entries) {
  const { areas } = entries.at(-1).operating.expenses;
  const sorted = sortedAreas(areas);

  document
    .getElementById("budgetAreas")
    .append(
      ...sorted.map((area) => createYearArea(area, entries, areas[sorted[0]]))
    );
  document
    .getElementById("budgetFinance")
    .append(createYearArea(FINANCE_AREA, entries));
}

function renderYearEnd({ yearEnds }, year) {
  const yearEnd = yearEnds.find((entry) => entry.year === year);

  if (!yearEnd) {
    return;
  }

  const values = [
    ["Allgemeine Rücklage", formatMillions(yearEnd.reserves)],
    ["Schulden", formatMillions(yearEnd.debt)],
    ["Schulden je Einwohner", formatEuro(yearEnd.debtPerResident)]
  ];

  document.getElementById("budgetYearEndValues").append(
    ...values.map(([label, value]) =>
      budgetElement(
        "div",
        "",
        budgetElement("dt", "", label),
        budgetElement("dd", "budget-total", value)
      )
    )
  );
  document.getElementById("budgetYearEnd").hidden = false;
}

function renderBudgetYear(budget, investments, facilities) {
  const year = Number(document.body.dataset.budgetYear);
  // Von links nach rechts: Entwurf, Plan, Ergebnis
  const entries = entriesOfYear(budget, year).filter(
    ({ kind }) => kind !== "forecast"
  );
  const latest = entries.at(-1);

  for (const element of document.querySelectorAll("[data-budget-kind]")) {
    element.textContent = KIND_LABELS[latest.kind];
  }

  renderTotals(latest);
  renderComparisonTable(entries, investments);
  renderYearAreas(entries);
  renderYearFacilities(
    facilities,
    year,
    budget.yearEnds.find((entry) => entry.year === year)?.residents
  );
  renderYearInvestments(
    yearProjects(investments, year, latest.kind),
    year + DOCUMENT_OFFSETS[latest.kind]
  );
  renderYearEnd(budget, year);
}

loadBudget("../data", renderBudgetYear);
