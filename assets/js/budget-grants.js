/*
 * Abschnitt "Wer zahlt mit?" auf der Seite des neuesten Haushalts: Zuschüsse
 * nach Geldgeber und je Vorhaben. Zuschüsse gehen oft in anderen Jahren ein
 * als die Ausgaben. Deshalb stehen beide nebeneinander, und die Seite leitet
 * daraus keinen Eigenanteil der Stadt ab.
 */
const GRANT_COLUMNS = [2, 3, 4, 5];
const GRANT_PROJECT_COUNT = 10;
// Der Unterabschnitt 9000 enthält Pauschalen ohne bestimmtes Vorhaben.
const GENERAL_GRANTS_ID = "9000";

const grantTotal = (amounts) =>
  GRANT_COLUMNS.reduce((sum, column) => sum + amounts[column], 0);

/*
 * Geldgeber nach dem Wortlaut des Postens, der erste Treffer gilt. Mittel,
 * die der Freistaat mit oder für den Bund auszahlt, bleiben eigens genannt.
 */
/** @type {[string, RegExp][]} */
const GRANT_SOURCES = [
  ["Europäische Union (EFRE)", /EFRE/],
  ["Freistaat, auch mit Geld vom Bund", /vom Land (\(Bundesmittel\)|u\. ?Bund)/],
  ["Freistaat, pauschal ohne bestimmtes Vorhaben", /^Investitionspauschale/],
  ["Freistaat Bayern", /vom Land/],
  ["Bund und seine Sondervermögen", /vom Bund/],
  ["Gemeinden und Gemeindeverbände", /von Gemeinden/],
  ["Unternehmen, Spenden und Übrige", /von (privatem|übrigen)/]
];

const grantSource = (label) =>
  GRANT_SOURCES.find(([, pattern]) => pattern.test(label))?.[0] ??
  "nicht zugeordnet";

function sumGrantSources(projects) {
  const totals = new Map();

  for (const { type, label, amounts } of projects.flatMap(({ items }) => items)) {
    if (type === "grant" && grantTotal(amounts) !== 0) {
      const source = grantSource(label);

      totals.set(source, (totals.get(source) ?? 0) + grantTotal(amounts));
    }
  }

  return [...totals].sort(([, first], [, second]) => second - first);
}

function createGrantLegend() {
  const legend = createElement(
    "ul",
    "budget-legend",
    ...[
      ["swatch-open", "Ausgaben"],
      ["swatch-covered", "Zuschüsse"]
    ].map(([className, label]) => {
      const swatch = createElement("span", `budget-swatch ${className}`);
      swatch.setAttribute("aria-hidden", "true");

      return createElement("li", "", swatch, label);
    })
  );
  legend.setAttribute("role", "list");

  return legend;
}

// Ausgaben und Zuschüsse je Jahr nebeneinander
function createGrantChart(title, points, initialYear) {
  return createYearChart(title, points, initialYear, {
    values: points.flatMap(({ spending, grants }) => [spending, grants]),
    scale: { ...MILLIONS, unit: "in Mio. Euro" },
    describe: ({ year, kind, spending, grants }) =>
      `${year} (${KIND_LABELS[kind]}): Ausgaben ${formatMillions(spending)} · ` +
      `Zuschüsse ${formatMillions(grants)}`,
    draw: ({ elements, position }) => {
      points.forEach(({ spending, grants }, index) => {
        elements[index].prepend(
          ...[
            ["swatch-open", spending],
            ["swatch-covered", grants]
          ].map(([className, value]) => {
            const bar = createElement("span", `chart-bar ${className}`);

            bar.style.height = `${Math.abs(position(value) - position(0))}%`;
            bar.style.bottom = `${position(Math.min(value, 0))}%`;
            // Ohne Betrag bliebe sonst der Rand sichtbar.
            bar.hidden = value === 0;

            return createElement("span", "chart-slot", bar);
          })
        );
      });
    }
  });
}

function createGrantHead({ name, grants, spending }, maximum) {
  const bars = [
    ["swatch-open", spending],
    ["swatch-covered", grants]
  ].map(([className, value]) => {
    const bar = createElement("span", `grant-bar ${className}`);

    bar.style.width = `${(Math.max(value, 0) / maximum) * 100}%`;
    bar.setAttribute("aria-hidden", "true");
    bar.hidden = value <= 0;

    return bar;
  });

  return createElement(
    "summary",
    "",
    createElement(
      "span",
      "area-head",
      createElement("span", "area-name", name),
      " ",
      createElement(
        "span",
        "",
        createElement("strong", "", `Zuschüsse ${formatMillions(grants)}`),
        ` · Ausgaben ${formatMillions(spending)}`
      ),
      ...(grants > spending
        ? [
            " ",
            createElement(
              "span",
              "area-examples",
              "in diesen Jahren mehr Zuschüsse als Ausgaben"
            )
          ]
        : []),
      ...bars
    )
  );
}

function createGrantProject(row, columns, year, maximum) {
  const { name, project } = row;

  return createElement(
    "li",
    "",
    createElement(
      "details",
      "area",
      createGrantHead(row, maximum),
      createElement(
        "div",
        "area-content",
        createGrantLegend(),
        createGrantChart(
          "Ausgaben und Zuschüsse je Jahr",
          columns.map((column, index) => ({
            ...column,
            spending: project.spending[index],
            grants: project.grants[index]
          })),
          year
        ),
        createTable(
          `${name}: Beträge in Euro, PDF-Seite ${project.page}`,
          ["Posten", ...columns.map(kindedColumn)],
          projectRows(project)
        )
      )
    )
  );
}

// Vorhaben, für die ein Geldgeber zahlt, mit Beträgen je Jahr
function createSourceContent(source, projects, columns) {
  const rows = projects
    .map(({ name, items }) => ({
      name,
      amounts: GRANT_COLUMNS.map((column) =>
        items
          .filter(({ type, label }) => type === "grant" && grantSource(label) === source)
          .reduce((sum, { amounts }) => sum + amounts[column], 0)
      )
    }))
    .map((row) => ({
      ...row,
      total: row.amounts.reduce((sum, amount) => sum + amount, 0)
    }))
    .filter(({ total }) => total !== 0)
    .sort((first, second) => second.total - first.total);

  return [
    createTable(
      `${source}: Zuschüsse in Euro`,
      ["Vorhaben", ...GRANT_COLUMNS.map((column) => String(columns[column].year)), "Zusammen"],
      rows.map(({ name, amounts, total }) => [
        name,
        ...amounts.map((amount) => formatNumber(amount)),
        formatNumber(total)
      ])
    )
  ];
}

function renderGrantSources(projects, sources, columns) {
  const total = sources.reduce((sum, [, amount]) => sum + amount, 0);
  const list = document.getElementById("budgetGrantSources");
  const createContent = (name) => createSourceContent(name, projects, columns);
  const createItem = ([name, amount]) =>
    createElement(
      "li",
      "",
      createElement(
        "details",
        "area",
        createAreaSummary({
          name,
          income: amount,
          expenses: amount,
          maximum: sources[0][1],
          mainText: `${formatMillions(amount)} (${formatShare(amount, total)})`,
          incomeText: ""
        }),
        createElement("div", "area-content", ...createContent(name))
      )
    );
  const single = sources.slice(0, 4);
  const rest = sources.slice(4);

  list.append(...sources.map(createItem));
  addRingView(list, "Wer Geld gibt", {
    values: sources.map(([, amount]) => amount),
    createSlices: () => [
      ...single.map(([name, value], index) => ({
        name,
        value,
        className: `slice-${index}`,
        createContent: () => createContent(name)
      })),
      createRestSlice(
        `Übrige ${rest.length} Geldgeber`,
        rest.map(([name]) => name).join(" · "),
        rest.reduce((sum, [, amount]) => sum + amount, 0),
        () => rest.map(createItem)
      )
    ],
    note: "100 Prozent sind alle geplanten Zuschüsse in diesen vier Jahren."
  });
}

const kindedColumn = ({ year, kind }) => `${year} (${KIND_LABELS[kind]})`;

function renderGrants({ documents }, year) {
  const { projects } = documents.at(-1);
  const columns = PROJECT_KINDS.map((kind, index) => ({
    kind,
    year: year - 2 + index
  }));
  const sum = (field, column) =>
    projects.reduce((total, project) => total + project[field][column], 0);
  const points = GRANT_COLUMNS.map((column) => ({
    ...columns[column],
    spending: sum("spending", column),
    grants: sum("grants", column)
  }));
  const total = (field) =>
    points.reduce((result, point) => result + point[field], 0);
  const rows = projects
    .map((project) => ({
      name: project.name,
      project,
      spending: grantTotal(project.spending),
      grants: grantTotal(project.grants)
    }))
    .filter(({ project, grants }) =>
      project.id !== GENERAL_GRANTS_ID && grants !== 0
    )
    .sort((first, second) => second.grants - first.grants);
  const largest = rows.slice(0, GRANT_PROJECT_COUNT);
  const maximum = Math.max(
    ...largest.flatMap(({ spending, grants }) => [spending, grants])
  );
  const sources = sumGrantSources(projects);
  const overview = createGrantChart("Alle Vorhaben zusammen", points, year);

  document.getElementById("budgetGrantsText").textContent =
    `Von ${year} bis ${year + 3} plant die Stadt ` +
    `${formatMillions(total("grants"))} Zuschüsse ein. Im selben Zeitraum ` +
    `will sie ${formatMillions(total("spending"))} investieren.`;
  overview.append(
    createValueTable(
      "Alle Vorhaben zusammen: Beträge in Euro",
      ["Jahr", "Ausgaben", "Zuschüsse"],
      points.map((point) => [
        kindedColumn(point),
        formatNumber(point.spending),
        formatNumber(point.grants)
      ])
    )
  );
  document
    .getElementById("budgetGrantsOverview")
    .append(createGrantLegend(), overview);
  renderGrantSources(projects, sources, columns);
  document
    .getElementById("budgetGrants")
    .append(
      ...largest.map((row) => createGrantProject(row, columns, year, maximum))
    );
  addBarsOnlyNote(
    document.getElementById("budgetGrants"),
    "Je Vorhaben stehen Ausgaben und Zuschüsse im Vergleich."
  );
  document.getElementById("budgetGrants").after(
    createDisclosure(
      `Alle ${rows.length} Vorhaben mit Zuschüssen als Tabelle`,
      createTable(
        `Vorhaben mit Zuschüssen ${year} bis ${year + 3}: Beträge in Euro`,
        [
          "Vorhaben",
          "Ausgaben",
          "Zuschüsse",
          "Ausgaben minus Zuschüsse in diesen Jahren",
          `Seite im PDF ${year}`
        ],
        rows.map(({ name, project, spending, grants }) => [
          name,
          formatNumber(spending),
          formatNumber(grants),
          formatNumber(spending - grants),
          String(project.page)
        ])
      )
    )
  );
}
