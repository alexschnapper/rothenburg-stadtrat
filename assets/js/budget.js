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

/*
 * Bietet einen Abschnitt für zwei Zeiträume an. "create" liefert den Inhalt:
 * ohne "history" die Jahre aus den Haushaltsplänen, sonst auch die davor.
 */
function addRangeSwitch(id, title, firstYear, history, create) {
  const container = document.getElementById(id);
  const content = createElement("div");

  container.append(content);
  content.append(...create(null));

  if (!history) {
    return;
  }

  const show = (range) => () => content.replaceChildren(...create(range));
  const { group, select } = createViewSwitch(
    title,
    [
      [`Ab ${firstYear}`, []],
      [`Alle Jahre ab ${history.years[0].year}`, []]
    ],
    "Zeitraum"
  );

  [show(null), show(history)].forEach((listener, index) =>
    group.querySelectorAll("button")[index].addEventListener("click", listener)
  );
  select(`Ab ${firstYear}`);
  content.before(group);
}

// Vor 2019 gibt es nur Eckwerte. Ohne Ergebnis gilt der Plan.
function historyTimeline(history) {
  return (history?.years ?? []).map((entry) => ({
    ...entry,
    kind: entry.result ? "result" : "plan"
  }));
}

const historyFigure = ({ figures, kind }, id) => figures[id]?.[kind] ?? null;
const formatOptional = (value) =>
  value === null ? "fehlt noch" : formatNumber(value);

// Drei Größen in einem Diagramm: gleiche Einheit, ähnliche Höhe.
function createFigures(timeline, year, history) {
  const points = [
    ...historyTimeline(history).map((entry) => ({
      year: entry.year,
      kind: entry.kind,
      values: TREND_FIGURES.map(([, id]) => historyFigure(entry, id))
    })),
    ...timeline
      .filter(({ figures }) => figures)
      .map(({ year: pointYear, kind, figures }) => ({
        year: pointYear,
        kind,
        values: TREND_FIGURES.map(([, id]) => figures[id])
      }))
  ];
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
        ...point.values.map(formatOptional)
      ])
    )
  );

  return history
    ? [
        block,
        createElement(
          "p",
          "budget-range-note",
          "Die Kreisumlage ist vor 2019 noch nicht eingepflegt. Die Gewerbesteuer ist 2013 im Original gerundet und enthält 2017 einen Tippfehler, hier steht sie auf Tausend Euro."
        )
      ]
    : [block];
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
      points.map((point) => [kindedYear(point), formatOptional(point.value)])
    )
  );

  return block;
}

// Vermerkt fehlende Zahlen nur, wenn es welche gibt.
function createChartGroup(kinds, charts) {
  const hasGaps = charts.some((chart) => chart.querySelector(".bar-missing"));

  return [
    createKindLegend(hasGaps ? [...kinds, "missing"] : kinds),
    createElement("div", "budget-charts", ...charts)
  ];
}

function createTrends(timeline, investments, year, history) {
  const older = historyTimeline(history);
  const points = (value, olderValue, entries = timeline) => [
    ...older.map((entry) => ({
      year: entry.year,
      kind: entry.kind,
      ...olderValue(entry)
    })),
    ...entries.map((entry) => ({
      year: entry.year,
      kind: entry.kind,
      value: value(entry)
    }))
  ];
  const content = createChartGroup(
    ["result", "plan", "draft", "forecast"],
    [
      createTrend(
        "Laufender Betrieb (Verwaltungshaushalt)",
        points(
          ({ operating }) => operating.expenses.total,
          (entry) => ({ value: entry[entry.kind].operating })
        ),
        year
      ),
      createTrend(
        "Vermögenshaushalt",
        points(
          ({ capital }) => capital.expenses.total,
          (entry) => ({ value: entry[entry.kind].capital })
        ),
        year
      ),
      createTrend(
        "Davon Investitionen",
        points(
          (entry) => sumExpenses(projectsOfEntry(investments, entry)),
          (entry) => ({ value: historyFigure(entry, "investments") })
        ),
        year
      ),
      createTrend(
        "Schlüsselzuweisungen vom Freistaat",
        points(
          ({ figures }) => figures.stateGrants,
          // Vor 2019 ist fast nur der Plan bekannt.
          ({ figures: { stateGrants } }) => ({
            kind: stateGrants.result === null ? "plan" : "result",
            value: stateGrants.result ?? stateGrants.plan
          }),
          timeline.filter(({ figures }) => figures)
        ),
        year,
        { ...MILLIONS, unit: "Einnahmen in Mio. Euro" }
      )
    ]
  );

  return history
    ? [
        ...content,
        createElement(
          "p",
          "budget-range-note",
          "Investitionen bis 2018 sind die Summe der Ausgaben für Käufe, Bau und Zuschüsse laut Jahresrechnung, ab 2019 gilt das Investitionsprogramm. Beides ist nicht ganz gleich abgegrenzt. Schlüsselzuweisungen vor 2018 sind bis auf 2014 Planzahlen. Für 2012 war keine geplant, 2014 gab es keine."
        )
      ]
    : content;
}

/*
 * Der Vorbericht zum neuesten Haushalt reicht nicht so weit zurück. Ältere
 * Werte stehen in budget-history.json, dazwischen bleiben Lücken sichtbar.
 */
function createDebt({ yearEnds, year }, timeline, history, recent) {
  const known = [
    ...(history?.years ?? []),
    ...recent.map((entry) => ({ ...entry, debtPerResident: null })),
    ...yearEnds
  ];
  const first = known[0].year;
  const years = Array.from({ length: year - first + 1 }, (_, index) => first + index);
  const points = (id, from = years) =>
    from.map((pointYear) => ({
      year: pointYear,
      kind:
        timeline.find((entry) => entry.year === pointYear)?.kind ?? "result",
      value: known.find((entry) => entry.year === pointYear)?.[id] ?? null
    }));
  const scale = { ...MILLIONS, unit: "am Jahresende in Mio. Euro" };

  return createChartGroup(
    ["result", "plan", "draft"],
    [
      createTrend("Schulden", points("debt"), year, scale),
      createTrend("Allgemeine Rücklage", points("reserves"), year, scale),
      createTrend(
        "Schulden je Einwohner",
        points("debtPerResident", yearEnds.map((entry) => entry.year)),
        year,
        {
          unit: "am Jahresende in Euro",
          divisor: 1,
          format: formatEuro
        }
      )
    ]
  );
}

// Laufender Betrieb je Einwohner, soweit Einwohnerzahlen vorliegen
function renderPerResident({ yearEnds, year }, timeline, recent) {
  const points = [
    ...recent.filter(({ residents }) => residents),
    ...yearEnds
  ].map(({ year: pointYear, residents }) => {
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

function createTradeTax(pairs, history) {
  const amounts = [
    ...(history?.years ?? []).map(({ year, figures: { tradeTax } }) => ({
      year,
      planned: tradeTax.plan,
      actual: tradeTax.result,
      isRounded: tradeTax.rounded
    })),
    // 2019 liegt nur das Ergebnis vor.
    ...(history?.results ?? []).map(({ year, figures }) => ({
      year,
      planned: null,
      actual: figures.tradeTax
    })),
    ...pairs.map(({ plan, result }) => ({
      year: plan.year,
      planned: plan.figures.tradeTax,
      actual: result.figures.tradeTax
    }))
  ];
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
      amounts.map(({ year, planned, actual, isRounded }) => {
        if (planned === null || actual === null) {
          return [
            String(year),
            formatOptional(planned),
            formatOptional(actual),
            "–",
            "–"
          ];
        }

        const difference = Math.round(actual) - Math.round(planned);
        const percent = (difference / planned) * 100;

        return [
          String(year),
          formatNumber(planned),
          `${isRounded ? "rund " : ""}${formatNumber(actual)}`,
          signed(difference, formatNumber(difference)),
          signed(percent, `${formatNumber(percent)}\u00a0%`)
        ];
      })
    )
  );

  return [
    createKindLegend(["plan", "result", ...(history ? ["missing"] : [])]),
    block
  ];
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
      createElement(
        "li",
        "",
        `Haushalt ${year}, Stand ${formatBudgetDate(createdAt)}, ` +
        `Übersicht ab PDF-Seite ${page}`
      )
    )
  );
}

async function renderBudget(budget, investments) {
  const timeline = createTimeline(budget);
  const history = await budgetHistory;
  const recent = history?.yearEnds ?? [];
  const pairs = planResultPairs(budget.entries);
  const firstPair = pairs[0].plan.year;
  const { operating, capital } = timeline.find(
    ({ year }) => year === budget.year
  );

  document.getElementById("budgetCurrentTotal").textContent =
    formatMillions(operating.expenses.total + capital.expenses.total, 1);
  document.getElementById("budgetSource").href = budget.sourceUrl;

  addRangeSwitch(
    "budgetFigures",
    "Gewerbesteuer, Kreisumlage und Personal",
    timeline[0].year,
    history,
    (range) => createFigures(timeline, budget.year, range)
  );
  addRangeSwitch(
    "budgetTrends",
    "Ausgaben und Zuweisungen je Jahr",
    timeline[0].year,
    history,
    (range) => createTrends(timeline, investments, budget.year, range)
  );
  addRangeSwitch(
    "budgetDebt",
    "Schulden und Rücklage",
    (recent[0] ?? budget.yearEnds[0]).year,
    history,
    (range) => createDebt(budget, timeline, range, recent)
  );
  renderPerResident(budget, timeline, recent);
  addRangeSwitch(
    "budgetTradeTax",
    "Gewerbesteuer nach Plan und Ergebnis",
    firstPair,
    history && {
      ...history,
      results: timeline.filter(({ year }) => year < firstPair)
    },
    (range) => createTradeTax(pairs, range)
  );
  renderInvestmentComparison(
    investments,
    pairs.map(({ plan }) => plan.year)
  );
  renderComparison(pairs);
  renderDocuments(budget);

  if (history) {
    renderBudgetHistory(history);
  }
}

loadBudget(renderBudget);
