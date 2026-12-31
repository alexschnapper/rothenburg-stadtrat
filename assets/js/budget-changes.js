/*
 * Nur zum neuesten Haushalt: Was sich an den Vorhaben gegenüber dem Haushalt
 * davor geändert hat. Verglichen werden die Beträge für dieselben Jahre, zum
 * Beispiel 2027 in der Finanzplanung von 2026 und im Entwurf 2027.
 */
const CHANGE_COUNT = 10;

// Spalten der drei gemeinsamen Jahre im Haushalt davor und im neuesten
const PREVIOUS_COLUMNS = [3, 4, 5];
const CURRENT_COLUMNS = [2, 3, 4];

const pickAmounts = ({ spending }, columns) =>
  columns.map((column) => spending[column]);

const sumAmounts = (amounts) => amounts.reduce((sum, value) => sum + value, 0);

const signedNumber = (value) => (value > 0 ? "+" : "") + formatNumber(value);

/*
 * Ordnet die Vorhaben beider Haushalte einander zu. Nummern werden
 * wiederverwendet, deshalb muss auch der Name genau übereinstimmen.
 */
function compareProjects({ documents }) {
  const [previousProjects, currentProjects] = documents
    .slice(-2)
    .map(({ projects }) => new Map(projects.map((item) => [item.id, item])));
  const matched = [];
  const renamed = [];
  const added = [];

  for (const current of currentProjects.values()) {
    const previous = previousProjects.get(current.id);

    if (!previous) {
      added.push(current);
    } else if (previous.name === current.name) {
      const before = pickAmounts(previous, PREVIOUS_COLUMNS);
      const after = pickAmounts(current, CURRENT_COLUMNS);

      matched.push({
        name: current.name,
        pages: [previous.page, current.page],
        before,
        after,
        change: after[0] - before[0]
      });
    } else {
      renamed.push({ previous, current });
    }
  }

  return {
    matched: matched.sort(
      (first, second) => Math.abs(second.change) - Math.abs(first.change)
    ),
    renamed,
    added,
    removed: [...previousProjects.values()].filter(
      ({ id }) => !currentProjects.has(id)
    )
  };
}

/*
 * Jede Gruppe mit ihrer Summe. Zusammen ergeben sie die Investitionen, deshalb
 * gibt es dazu auch einen Ring mit den Beträgen des neuesten Entwurfs.
 */
function renderChangeGroups({ matched, renamed, added, removed }, year) {
  const pairs = matched.map(({ name, before, after }) => ({
    name,
    before: before[0],
    after: after[0]
  }));
  const groups = [
    ["Höherer Betrag", pairs.filter(({ before, after }) => after > before)],
    ["Niedrigerer Betrag", pairs.filter(({ before, after }) => after < before)],
    ["Gleicher Betrag", pairs.filter(({ before, after }) => after === before)],
    [
      `Nur im Entwurf ${year}`,
      added.map(({ name, spending }) => ({
        name,
        before: 0,
        after: spending[CURRENT_COLUMNS[0]]
      }))
    ],
    [
      `Nur im Entwurf ${year - 1}`,
      removed.map(({ name, spending }) => ({
        name,
        before: spending[PREVIOUS_COLUMNS[0]],
        after: 0
      }))
    ],
    [
      "Gleiche Nummer, anderer Name",
      renamed.map(({ previous, current }) => ({
        name: current.name,
        before: previous.spending[PREVIOUS_COLUMNS[0]],
        after: current.spending[CURRENT_COLUMNS[0]]
      }))
    ]
  ].map(([label, projects]) => [
    label,
    // Vorhaben ohne Geld für dieses Jahr zählen nicht mit.
    projects.filter(({ before, after }) => before !== 0 || after !== 0)
  ]);
  const sumOf = (projects, key) =>
    sumAmounts(projects.map((project) => project[key]));
  const body = document.getElementById("budgetChangeGroups");

  body.append(
    ...[
      ...groups,
      ["Alle Vorhaben", groups.flatMap(([, projects]) => projects)]
    ].map(([label, projects]) => {
      const before = sumOf(projects, "before");
      const after = sumOf(projects, "after");

      return createStackedRow(label, `${projects.length} Vorhaben`, [
        [`Entwurf ${year - 1}`, formatEuro(before)],
        [`Entwurf ${year}`, formatEuro(after)],
        ["Unterschied", formatChange(after - before)]
      ]);
    })
  );

  const createProjects = (projects) => [
    createTable(
      `Ausgaben ${year} in Euro`,
      ["Vorhaben", `Entwurf ${year - 1}`, `Entwurf ${year}`, "Unterschied"],
      projects
        .filter(({ after }) => after !== 0)
        .sort((first, second) => second.after - first.after)
        .map(({ name, before, after }) => [
          name,
          formatNumber(before),
          formatNumber(after),
          signedNumber(after - before)
        ])
    )
  ];
  // Die kleinen Gruppen wären einzeln nicht zu erkennen.
  const rest = groups.slice(2).filter(([, projects]) => sumOf(projects, "after") > 0);
  const slices = [
    ...groups.slice(0, 2).map(([label, projects], index) => ({
      name: label,
      value: sumOf(projects, "after"),
      className: `slice-${index}`,
      createContent: () => createProjects(projects)
    })),
    {
      name: "Gleich, neu oder umbenannt",
      note: rest.map(([label]) => label).join(" · "),
      value: sumAmounts(rest.map(([, projects]) => sumOf(projects, "after"))),
      className: "slice-rest",
      createContent: () => createProjects(rest.flatMap(([, projects]) => projects))
    }
  ].filter(({ value }) => value !== 0);

  addRingView(body.closest("table"), "Investitionen: bisher und jetzt geplant", {
    values: groups.flatMap(([, projects]) => projects.map(({ after }) => after)),
    createSlices: () => slices,
    note:
      `100 Prozent sind die Ausgaben für ${year} im Entwurf ${year}. Der Ring ` +
      `zeigt, wie viel davon auf Vorhaben entfällt, für die jetzt mehr oder ` +
      `weniger geplant ist als im Entwurf ${year - 1}.`,
    listName: "Tabelle"
  });
}

// Ohne Betrag bleibt der Balken weg.
function createChangeBar(kind, value, maximum) {
  const bar = createElement("span", `change-bar bar-${kind}`);

  bar.style.width = `${(Math.max(value, 0) / maximum) * 100}%`;
  bar.classList.toggle("is-empty", value <= 0);
  bar.setAttribute("aria-hidden", "true");

  return bar;
}

function createChange({ name, pages, before, after, change }, year, maximum) {
  const total = sumAmounts(before);
  const newTotal = sumAmounts(after);

  return createElement(
    "li",
    "",
    createElement(
      "details",
      "area",
      createElement(
        "summary",
        "",
        createElement(
          "span",
          "area-head",
          createElement("span", "area-name", name),
          createElement(
            "span",
            "",
            createElement("strong", "", formatChange(change)),
            ` · bisher ${formatEuro(before[0])}, jetzt ${formatEuro(after[0])}`
          ),
          createChangeBar("forecast", before[0], maximum),
          createChangeBar("draft", after[0], maximum)
        )
      ),
      createElement(
        "div",
        "area-content",
        createTable(
          `${name}: Ausgaben in Euro, PDF-Seite ${pages[0]} im Entwurf ` +
          `${year - 1} und ${pages[1]} im Entwurf ${year}`,
          ["Jahr", `Entwurf ${year - 1}`, `Entwurf ${year}`, "Unterschied"],
          [
            ...before.map((value, index) => [
              String(year + index),
              value,
              after[index]
            ]),
            ["Zusammen", total, newTotal]
          ].map(([label, first, second]) => [
            label,
            formatNumber(first),
            formatNumber(second),
            signedNumber(second - first)
          ])
        )
      )
    )
  );
}

// Vorhaben, für die es keinen zweiten Betrag zum Vergleichen gibt
function createUnmatchedTables({ renamed, added, removed }, year) {
  const years = [0, 1, 2].map((offset) => String(year + offset));
  const singleTable = (title, projects, columns, documentYear) => {
    const rows = projects
      .map((project) => ({ project, amounts: pickAmounts(project, columns) }))
      .filter(({ amounts }) => amounts.some((value) => value !== 0));

    return createDisclosure(
      `${title} (${rows.length})`,
      createTable(
        `${title}: Ausgaben in Euro`,
        ["Vorhaben", ...years, `Seite im PDF ${documentYear}`],
        rows.map(({ project: { name, page }, amounts }) => [
          name,
          ...amounts.map((value) => formatNumber(value)),
          String(page)
        ])
      )
    );
  };

  return [
    singleTable(`Nur im Entwurf ${year}`, added, CURRENT_COLUMNS, year),
    singleTable(
      `Nur im Entwurf ${year - 1}`,
      removed,
      PREVIOUS_COLUMNS,
      year - 1
    ),
    createDisclosure(
      `Gleiche Nummer, anderer Name (${renamed.length})`,
      createTable(
        `Gleiche Nummer, anderer Name: Ausgaben ${year} in Euro`,
        ["Nummer und Namen", `Entwurf ${year - 1}`, `Entwurf ${year}`],
        renamed.map(({ previous, current }) => [
          `${current.id}: bisher „${previous.name}“, jetzt „${current.name}“`,
          formatNumber(previous.spending[PREVIOUS_COLUMNS[0]]),
          formatNumber(current.spending[CURRENT_COLUMNS[0]])
        ])
      )
    )
  ];
}

function renderProjectChanges(investments, year) {
  const comparison = compareProjects(investments);
  const changed = comparison.matched.filter(({ change }) => change !== 0);
  const largest = changed.slice(0, CHANGE_COUNT);
  const maximum = Math.max(
    ...largest.flatMap(({ before, after }) => [before[0], after[0]])
  );
  const list = document.getElementById("budgetChanges");

  renderChangeGroups(comparison, year);
  list.append(...largest.map((item) => createChange(item, year, maximum)));
  addBarsOnlyNote(list, "Je Vorhaben stehen zwei Entwürfe im Vergleich.");
  list.after(
    createDisclosure(
      `Alle ${changed.length} geänderten Beträge als Tabelle`,
      createTable(
        `Geänderte Beträge für ${year} in Euro`,
        ["Vorhaben", `Entwurf ${year - 1}`, `Entwurf ${year}`, "Unterschied"],
        changed.map(({ name, before, after, change }) => [
          name,
          formatNumber(before[0]),
          formatNumber(after[0]),
          signedNumber(change)
        ])
      )
    )
  );
  document
    .getElementById("budgetChangesUnmatched")
    .append(...createUnmatchedTables(comparison, year));
}
