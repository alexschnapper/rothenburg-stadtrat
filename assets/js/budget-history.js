/*
 * Haushalte vor 2019 aus den Sitzungsunterlagen. Die Haushaltspläne selbst
 * liegen erst ab 2021 vor, mit Ergebnissen ab 2019. Fehlt etwas, steht in den
 * Daten null und hier ein Platzhalter.
 */
const HISTORY_PARTS = [
  ["Verwaltungshaushalt", (entry, kind) => entry[kind]?.operating],
  ["Vermögenshaushalt", (entry, kind) => entry[kind]?.capital],
  ["Davon Investitionen", (entry, kind) => entry.figures.investments?.[kind]]
];

// Fehlt die Datei, entfallen nur die Jahre vor 2019.
const budgetHistory = loadOptionalJson("data/budget-history.json");
const HISTORY_MISSING = "noch nicht eingepflegt";

const historyValue = (value) =>
  value === null || value === undefined ? "fehlt noch" : formatNumber(value);

function createHistoryLink({ meeting, item }, text) {
  const link = createElement("a", "", text);

  link.href = `sitzungen.html?sitzung=${meeting}#top-${item}`;

  return link;
}

function createHistoryChart(years, title, valueOf) {
  const rows = years.map((entry) => ({
    year: entry.year,
    plan: valueOf(entry, "plan") ?? null,
    result: valueOf(entry, "result") ?? null
  }));
  const block = createColumnChart(
    title,
    rows.map(({ year, plan, result }) => ({
      year,
      columns: [
        { kind: "plan", value: plan },
        { kind: "result", value: result }
      ]
    })),
    rows.findLast(({ result }) => result !== null).year
  );

  block.append(
    createValueTable(
      `${title} vor 2019: Ausgaben in Euro`,
      ["Jahr", "Plan", "Ergebnis", "Unterschied"],
      rows.map(({ year, plan, result }) => {
        const difference = plan !== null && result !== null
          ? Math.round(result) - Math.round(plan)
          : null;

        return [
          String(year),
          historyValue(plan),
          historyValue(result),
          (difference > 0 ? "+" : "") + historyValue(difference)
        ];
      })
    )
  );

  return block;
}

function createHistoryEntry({ year, adopted, changes, result }) {
  if (!adopted) {
    return createElement(
      "li",
      "",
      createElement("strong", "", `Haushalt ${year}`),
      `: ${HISTORY_MISSING}.`
    );
  }

  const entry = createElement(
    "li",
    "",
    createElement("strong", "", `Haushalt ${year}`),
    ": ",
    createHistoryLink(
      adopted,
      `verabschiedet am ${formatBudgetDate(adopted.meeting)}`
    )
  );

  for (const change of changes) {
    entry.append(
      ", ",
      createHistoryLink(change, `geändert am ${formatBudgetDate(change.meeting)}`)
    );
  }

  entry.append(
    ". ",
    ...changes.flatMap(({ text }) => [text, " "]),
    ...(result
      ? [
          "Ergebnis: ",
          createHistoryLink(
            result,
            `Jahresrechnung vom ${formatBudgetDate(result.meeting)}`
          ),
          `, PDF-Seite\u00a0${result.page}.`
        ]
      : [`Ergebnis: ${HISTORY_MISSING}.`])
  );

  return entry;
}

function renderBudgetHistory({ years }) {
  const charts = HISTORY_PARTS.map(([title, valueOf]) =>
    createHistoryChart(years, title, valueOf)
  );
  const hasGaps = charts.some((chart) => chart.querySelector(".bar-missing"));

  document.getElementById("budgetHistoryCharts").append(...charts);
  document
    .getElementById("budgetHistoryCharts")
    .before(createKindLegend(["plan", "result", ...(hasGaps ? ["missing"] : [])]));
  document.getElementById("budgetHistoryDetails").append(
    createValueTable(
      "Geplante neue Kredite, Schulden und Rücklage am 31.12. in Euro, Hebesatz der Gewerbesteuer",
      [
        "Jahr",
        "Kredite",
        "Schulden",
        "Rücklage",
        "Hebesatz"
      ],
      years.map(({ year, plan, debt, reserves, tradeTaxRate }) => [
        String(year),
        historyValue(plan?.loans),
        historyValue(debt),
        historyValue(reserves),
        tradeTaxRate === null ? "fehlt noch" : `${tradeTaxRate}\u00a0%`
      ])
    )
  );
  document
    .getElementById("budgetHistoryDecisions")
    .append(...years.map(createHistoryEntry));
  document.getElementById("budgetHistory").hidden = false;
}
