/*
 * Seite zu einem Haushaltsjahr. Das Jahr steht in data-budget-year am body,
 * die Seiten erzeugt scripts/generate-budget-pages.mjs.
 */

// Nur zum aktuellen Haushalt: Vergleich mit dem Plan des Vorjahrs
function renderKeyFigures({ year, keyFigures }) {
  document.getElementById("budgetKeyFigures").append(
    ...keyFigures.map(({ id, page, previous, current }) => {
      const [label, note] = KEY_FIGURES[id];

      return createStackedRow(label, `${note}, PDF-Seite ${page}`, [
        [`Plan ${year - 1}`, formatEuro(previous)],
        [`Entwurf ${year}`, formatEuro(current)],
        ["Änderung", formatChange(Math.round(current) - Math.round(previous))]
      ]);
    })
  );
}

const YEAR_FIGURES = ["tradeTax", "stateGrants", "districtLevy", "personnel"];

// Verlauf einer Einrichtung über alle Jahre, das Jahr der Seite hervorgehoben
function createFacilityHistory({ id, name }, timeline, year, hasSurplus) {
  const entries = timeline.filter(({ values }) => values[id]);
  const balance = ([income, expenses]) =>
    hasSurplus ? income - expenses : expenses - income;
  const label = hasSurplus
    ? "Einnahmen minus Ausgaben"
    : "Ausgaben minus Einnahmen";

  return [
    createKindLegend(entries.map(({ kind }) => kind)),
    createColumnChart(
      `Verlauf: ${label}`,
      entries.map(({ year: entryYear, kind, values }) => ({
        year: entryYear,
        columns: [{ kind, value: balance(values[id]) }]
      })),
      year,
      { unit: "in Tausend Euro", divisor: 1000, format: formatEuro }
    ),
    createValueTable(
      `${name}: Verlauf in Euro`,
      ["Jahr", "Einnahmen", "Ausgaben", label],
      entries.map(({ year: entryYear, kind, values }) => [
        `${entryYear} (${KIND_LABELS[kind]})`,
        ...[...values[id], balance(values[id])].map((value) =>
          formatNumber(value)
        )
      ])
    )
  ];
}

function renderYearFacilities(facilities, year, residents) {
  const timeline = createTimeline(facilities);
  const entries = entriesOfYear(facilities, year).filter(
    ({ kind }) => kind !== "forecast"
  );

  renderFacilityLists(
    facilities,
    entries.at(-1),
    residents,
    (facility, hasSurplus) => {
      const { id, name } = facility;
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
        ),
        ...createFacilityHistory(facility, timeline, year, hasSurplus)
      ];
    }
  );
}

// Einzelne Posten sind nur zum neuesten Haushalt gespeichert, sonst Summen.
function projectRows({ items, spending, grants }) {
  const rows = items
    ? ["spending", "grant"].flatMap((type) =>
        items
          .filter((item) => item.type === type)
          .map(({ label, amounts }) => [
            `${type === "grant" ? "Zuschuss" : "Ausgabe"}: ${label}`,
            amounts
          ])
      )
    : [["Ausgaben", spending], ["Zuschüsse", grants]];

  return rows.map(([label, amounts]) => [
    label,
    ...amounts.map((amount) => formatNumber(amount))
  ]);
}

// Führt zum Abschnitt "Vorhaben im Stadtrat", wenn es dort Punkte gibt.
function createCouncilLink(id) {
  if (!document.getElementById(`vorhaben-${id}`)) {
    return [];
  }

  const link = budgetElement("a", "", "Dieses Vorhaben im Stadtrat");
  link.href = `#vorhaben-${id}`;

  return [budgetElement("p", "project-council", link)];
}

function createProject(project, columns, year, maximum) {
  const { id, name, expenses, income, page } = project;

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
          columns.map(({ year: columnYear, kind }, column) => ({
            year: columnYear,
            columns: [{ kind, value: project.spending[column] }]
          })),
          year
        ),
        createTable(
          `${name}: Beträge in Euro, PDF-Seite ${page}`,
          ["Posten", ...columns.map(({ year: columnYear, kind }) => `${columnYear} (${KIND_LABELS[kind]})`)],
          projectRows(project)
        ),
        ...createCouncilLink(id)
      )
    )
  );
}

// Spalten eines Haushaltsplans, vom vorletzten Jahr bis zur Finanzplanung
const PROJECT_KINDS = ["result", "plan", "draft", "forecast", "forecast", "forecast"];

function renderProjects(listId, restId, projects, { year, documentYear, caption }) {
  const columns = PROJECT_KINDS.map((kind, index) => ({
    kind,
    year: documentYear - 2 + index
  }));
  const largest = projects.slice(0, INVESTMENT_COUNT);
  const remaining = document.getElementById(restId);

  document.getElementById(listId).append(
    ...largest.map((project) =>
      createProject(project, columns, year, largest[0].expenses)
    )
  );
  remaining.textContent = describeRemaining(projects);
  remaining.after(createProjectTable(caption, projects, documentYear));
}

function renderYearInvestments(investments, { year, kind }) {
  renderProjects(
    "budgetInvestments",
    "budgetInvestmentsRest",
    projectsOfEntry(investments, { year, kind }),
    {
      year,
      documentYear: year + DOCUMENT_OFFSETS[kind],
      caption: `Alle Vorhaben ${year}: Beträge in Euro`
    }
  );
}

// Nur zum aktuellen Haushalt: Summe bis zum Ende der Finanzplanung
function renderOutlook({ documents }, year) {
  renderProjects(
    "budgetOutlook",
    "budgetOutlookRest",
    rankProjects(documents.at(-1).projects, [2, 3, 4, 5]),
    {
      year,
      documentYear: year,
      caption: `Alle Vorhaben ${year} bis ${year + 3}: Beträge in Euro`
    }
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
      (entry) => sumExpenses(projectsOfEntry(investments, entry))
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

// Verlauf eines Bereichs über alle Jahre, das Jahr der Seite hervorgehoben
function createAreaHistory(area, timeline, year) {
  const [name] = AREAS[area];
  const amount = (entry, part, side) => entry[part][side].areas[area];
  const chart = (title, part) =>
    createColumnChart(
      title,
      timeline.map((entry) => ({
        year: entry.year,
        columns: [{ kind: entry.kind, value: amount(entry, part, "expenses") }]
      })),
      year
    );

  return [
    createKindLegend(["result", "plan", "draft", "forecast"]),
    budgetElement(
      "div",
      "budget-charts",
      chart("Verlauf: laufender Betrieb", "operating"),
      chart(
        area === FINANCE_AREA
          ? "Verlauf: Vermögenshaushalt"
          : "Verlauf: Vermögenshaushalt, vor allem Investitionen",
        "capital"
      )
    ),
    createValueTable(
      `${name}: Verlauf in Euro`,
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
  ];
}

function createYearArea(area, entries, timeline, maximum) {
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
        ),
        ...createAreaHistory(area, timeline, entries.at(-1).year)
      )
    )
  );
}

function renderYearAreas(entries, timeline) {
  const { areas } = entries.at(-1).operating.expenses;
  const sorted = sortedAreas(areas);

  document
    .getElementById("budgetAreas")
    .append(
      ...sorted.map((area) =>
        createYearArea(area, entries, timeline, areas[sorted[0]])
      )
    );
  document
    .getElementById("budgetFinance")
    .append(createYearArea(FINANCE_AREA, entries, timeline));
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

// Kosten je Einwohner und Bereich, nur mit Einwohnerzahl (ab 2022)
function renderAreasPerResident(entry, residents) {
  const list = document.getElementById("budgetPerResident");

  if (!list || !residents) {
    return;
  }

  const { areas, total } = netAreas(entry);
  const perYear = total / residents;

  document.getElementById("budgetPerResidentText").textContent =
    `Zusammen ${formatEuro(perYear)} je Einwohner im Jahr, ` +
    `das sind ${formatPerDay(perYear, entry.year)} am Tag.`;
  list.append(
    ...areas.map(({ area, cost }) => {
      const amount = Math.abs(cost) / residents;

      return budgetElement(
        "li",
        "area-static",
        createAreaHead({
          name: AREAS[area][0],
          income: amount,
          expenses: amount,
          // Ein Überschuss ist keine Ausgabe und bekommt keinen Balken.
          maximum: cost > 0 ? areas[0].cost / residents : undefined,
          mainText: `${cost > 0 ? "" : "Überschuss "}${formatEuro(amount)}`,
          incomeText:
            cost > 0
              ? ` · am Tag ${formatPerDay(amount, entry.year)}`
              : ", mindert die Summe"
        })
      );
    })
  );
  list.after(
    createValueTable(
      "Laufender Betrieb nach Aufgabenbereichen, in Euro",
      ["Bereich", "Einnahmen", "Ausgaben", "Ausgaben minus Einnahmen", "je Einwohner"],
      areas.map(({ area, income, expenses, cost }) => [
        AREAS[area][0],
        ...[income, expenses, cost, cost / residents].map((value) =>
          formatNumber(value)
        )
      ])
    )
  );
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
  renderYearAreas(entries, createTimeline(budget));

  const residents = budget.yearEnds.find(
    (entry) => entry.year === year
  )?.residents;

  renderAreasPerResident(latest, residents);
  renderYearFacilities(facilities, year, residents);
  renderYearInvestments(investments, latest);
  renderYearPlanResult(investments, year);
  renderYearEnd(budget, year);

  if (year === budget.year) {
    renderKeyFigures(budget);
    renderOutlook(investments, year);
    renderGrants(investments, year);
    renderProjectChanges(investments, year);
  }
}

loadBudget(renderBudgetYear);
