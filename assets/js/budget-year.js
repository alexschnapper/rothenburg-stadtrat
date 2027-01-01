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
      /** @type {[string, (values: number[]) => number][]} */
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

  const link = createElement("a", "", "Dieses Vorhaben im Stadtrat");
  link.href = `#vorhaben-${id}`;

  return [createElement("p", "project-council", link)];
}

// Verlauf und Posten eines Vorhabens, in der Balkenliste und neben dem Ring
function createProjectContent(project, columns, year) {
  const { id, name, page } = project;

  return [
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
  ];
}

function createProject(project, columns, year, maximum, total) {
  const { name, expenses, income } = project;

  return createElement(
    "li",
    "",
    createElement(
      "details",
      "area",
      createAreaSummary({
        name,
        income,
        expenses,
        maximum,
        mainText: expensesWithShare(expenses, total),
        incomeText: describeGrants(income)
      }),
      createElement(
        "div",
        "area-content",
        ...createProjectContent(project, columns, year)
      )
    )
  );
}

// Spalten eines Haushaltsplans, vom vorletzten Jahr bis zur Finanzplanung
const PROJECT_KINDS = ["result", "plan", "draft", "forecast", "forecast", "forecast"];

const RING_PROJECT_COUNT = 5;

function renderProjects(listId, restId, projects, { year, documentYear, caption, title }) {
  const columns = PROJECT_KINDS.map((kind, index) => ({
    kind,
    year: documentYear - 2 + index
  }));
  const largest = projects.slice(0, INVESTMENT_COUNT);
  const list = document.getElementById(listId);
  const remaining = document.getElementById(restId);
  const total = projects.every(({ expenses }) => expenses >= 0)
    ? sumExpenses(projects)
    : undefined;
  const createItem = (project) =>
    createProject(project, columns, year, largest[0].expenses, total);

  list.append(...largest.map(createItem));
  remaining.textContent = describeRemaining(projects);
  remaining.after(createProjectTable(caption, projects, documentYear));
  addRingView(list, title, {
    values: projects.map(({ expenses }) => expenses),
    createSlices: () => {
      const rest = projects.slice(RING_PROJECT_COUNT);

      return [
        ...projects.slice(0, RING_PROJECT_COUNT).map((project, index) => ({
          name: project.name,
          value: project.expenses,
          className: `slice-${index}`,
          createContent: () => createProjectContent(project, columns, year)
        })),
        createRestSlice(
          `Übrige ${rest.length} Vorhaben`,
          "",
          sumExpenses(rest),
          () => projects.slice(RING_PROJECT_COUNT, INVESTMENT_COUNT).map(createItem),
          createElement(
            "p",
            "ring-note",
            "Hier stehen die nächstgrößeren. Alle nennt die Tabelle unter dem Diagramm."
          )
        )
      ];
    },
    note: `100 Prozent sind die Ausgaben aller ${projects.length} Vorhaben.`,
    barsOnly: [remaining]
  });
}

function renderYearInvestments(investments, { year, kind }) {
  renderProjects(
    "budgetInvestments",
    "budgetInvestmentsRest",
    projectsOfEntry(investments, { year, kind }),
    {
      year,
      documentYear: year + DOCUMENT_OFFSETS[kind],
      caption: `Alle Vorhaben ${year}: Beträge in Euro`,
      title: "Die größten Investitionen"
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
      caption: `Alle Vorhaben ${year} bis ${year + 3}: Beträge in Euro`,
      title: "Ausblick"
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
      (entry) => {
        const projects = projectsOfEntry(investments, entry);

        return projects && sumExpenses(projects);
      }
    ],
    ...YEAR_FIGURES.map((id) => [...KEY_FIGURES[id], ({ figures }) => figures[id]])
  ];

  for (const { kind } of entries) {
    const cell = createElement("th", "", KIND_LABELS[kind]);
    cell.scope = "col";
    cell.setAttribute("role", "columnheader");
    header.append(cell);
  }

  body.append(
    ...rows.map(([label, note, value]) =>
      createStackedRow(
        label,
        note,
        entries.map((entry) => {
          const amount = value(entry);

          return [
            KIND_LABELS[entry.kind],
            amount === null ? "fehlt noch" : formatEuro(amount)
          ];
        })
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
    createElement(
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

// Vermögenshaushalt je Aufgabe. Negative Beträge bekommen keinen Balken.
function renderInvestmentAreas(entries, timeline) {
  const { income, expenses } = entries.at(-1).capital;
  const { areas } = expenses;
  const sorted = sortedAreas(areas);
  const list = document.getElementById("budgetInvestmentAreas");
  // Mit negativen Beträgen ergeben Anteile kein Ganzes.
  const total = sorted.every((area) => areas[area] >= 0)
    ? sorted.reduce((sum, area) => sum + areas[area], 0)
    : undefined;
  const createContent = (area) => createAreaContent(area, entries, timeline);
  const createItem = (area) =>
    createElement(
      "li",
      "",
      createElement(
        "details",
        "area",
        createAreaSummary({
          name: AREAS[area][0],
          income: income.areas[area],
          expenses: areas[area],
          maximum: areas[area] > 0 ? areas[sorted[0]] : undefined,
          mainText: expensesWithShare(areas[area], total)
        }),
        createElement("div", "area-content", ...createContent(area))
      )
    );

  list.append(...sorted.map(createItem));
  addRingView(list, "Vermögenshaushalt nach Aufgaben", {
    values: sorted.map((area) => areas[area]),
    createSlices: () => createAreaSlices(areas, createContent, createItem),
    note: "100 Prozent sind die Ausgaben im Vermögenshaushalt ohne Allgemeine Finanzwirtschaft."
  });
}

// Beträge und Verlauf eines Bereichs, in der Balkenliste und neben dem Ring
function createAreaContent(area, entries, timeline) {
  return [
    createTable(
      `${AREAS[area][0]}: Beträge in Euro`,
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
  ];
}

function createYearArea(area, entries, timeline, maximum, total) {
  const [name, examples] = AREAS[area];
  const { operating } = entries.at(-1);
  const income = operating.income.areas[area];
  const expenses = operating.expenses.areas[area];

  return createElement(
    "li",
    "",
    createElement(
      "details",
      "area",
      createAreaSummary({
        name,
        examples,
        income,
        expenses,
        maximum,
        mainText: expensesWithShare(expenses, total)
      }),
      createElement(
        "div",
        "area-content",
        ...createAreaContent(area, entries, timeline)
      )
    )
  );
}

function renderYearAreas(entries, timeline) {
  const { areas } = entries.at(-1).operating.expenses;
  const sorted = sortedAreas(areas);
  const total = sorted.reduce((sum, area) => sum + areas[area], 0);
  const list = document.getElementById("budgetAreas");
  const createItem = (area) =>
    createYearArea(area, entries, timeline, areas[sorted[0]], total);

  list.append(...sorted.map(createItem));
  addRingView(list, "Laufender Betrieb nach Aufgaben", {
    values: sorted.map((area) => areas[area]),
    createSlices: () =>
      createAreaSlices(
        areas,
        (area) => createAreaContent(area, entries, timeline),
        createItem
      ),
    note: "100 Prozent sind die Ausgaben im laufenden Betrieb ohne Allgemeine Finanzwirtschaft."
  });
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
    ["Schulden pro Person", formatEuro(yearEnd.debtPerResident)]
  ];

  document.getElementById("budgetYearEndValues").append(
    ...values.map(([label, value]) =>
      createElement(
        "div",
        "",
        createElement("dt", "", label),
        createElement("dd", "budget-total", value)
      )
    )
  );
  document.getElementById("budgetYearEnd").hidden = false;
}

/*
 * Der Ring zeigt nur Bereiche, in die Geld fließt. Überschüsse stehen im Text
 * darunter, damit die Summe zu den Balken passt.
 */
function addPerResidentRing(list, areas, residents, createItem) {
  const perPerson = AREAS.map((_, area) => {
    const cost = areas.find((entry) => entry.area === area)?.cost ?? 0;

    return Math.max(cost, 0) / residents;
  });
  const sum = perPerson.reduce((total, value) => total + value, 0);
  const surplus = areas
    .filter(({ cost }) => cost < 0)
    .reduce((total, { cost }) => total - cost / residents, 0);

  // Mit Cent, weil gerundete Beträge nicht immer aufgehen
  const exact = (value) => `${formatNumber(value, 2)}\u00a0€`;

  addRingView(list, "Einsatz pro Person nach Aufgaben", {
    values: perPerson,
    createSlices: () =>
      createAreaSlices(
        perPerson,
        (area) => {
          const { income, expenses, cost } = areas.find(
            (entry) => entry.area === area
          );

          return [
            createTable(
              `${AREAS[area][0]}: Beträge in Euro`,
              ["Angabe", "pro Person"],
              [
                ["Ausgaben", expenses],
                ["Einnahmen", income],
                ["Ausgaben minus Einnahmen", cost]
              ].map(([label, value]) => [
                label,
                formatNumber(value / residents)
              ])
            )
          ];
        },
        (area) => createItem(areas.find((entry) => entry.area === area))
      ),
    note:
      `100 Prozent sind ${exact(sum)} pro Person.` +
      (surplus > 0
        ? ` Davon geht noch der Überschuss anderer Bereiche ab: ${exact(surplus)}. ` +
          `Zusammen bleiben ${exact(sum - surplus)}.`
        : ""),
    format: {
      formatValue: formatEuro,
      formatTotal: (total) => [formatNumber(total), "€ pro Person"]
    }
  });
}

// Kosten pro Person und Bereich, nur mit Einwohnerzahl (ab 2022)
function renderAreasPerResident(entry, residents) {
  const list = document.getElementById("budgetPerResident");

  if (!list || !residents) {
    return;
  }

  const { areas, total } = netAreas(entry);
  const perYear = total / residents;

  showResidentsCount(entry, residents);
  document.getElementById("budgetPerResidentText").textContent =
    `Zusammen ${formatEuro(perYear)} pro Person im Jahr, ` +
    `das sind ${formatPerDay(perYear, entry.year)} am Tag.`;
  const createItem = ({ area, cost }) => {
    const amount = Math.abs(cost) / residents;

    return createElement(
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
  };

  list.append(...areas.map(createItem));
  list.after(
    createValueTable(
      "Laufender Betrieb nach Aufgabenbereichen, in Euro",
      ["Bereich", "Einnahmen", "Ausgaben", "Ausgaben minus Einnahmen", "pro Person"],
      areas.map(({ area, income, expenses, cost }) => [
        AREAS[area][0],
        ...[income, expenses, cost, cost / residents].map((value) =>
          formatNumber(value)
        )
      ])
    )
  );
  addPerResidentRing(list, areas, residents, createItem);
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
  const timeline = createTimeline(budget);

  renderYearAreas(entries, timeline);
  renderInvestmentAreas(entries, timeline);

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
