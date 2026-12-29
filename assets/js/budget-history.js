/*
 * Haushalte 2011 bis 2016 aus den Sitzungsunterlagen. Die Haushaltspläne
 * selbst liegen erst ab 2021 vor, mit Ergebnissen ab 2019.
 */
const HISTORY_PARTS = [
  ["operating", "Verwaltungshaushalt 2011 bis 2016"],
  ["capital", "Vermögenshaushalt 2011 bis 2016"]
];

const historyValue = (value) =>
  value === null || value === undefined ? "nicht bekannt" : formatNumber(value);

function createHistoryLink({ meeting, item }, text) {
  const link = budgetElement("a", "", text);

  link.href = `sitzungen.html?sitzung=${meeting}#top-${item}`;

  return link;
}

function createHistoryChart(years, part, title) {
  const block = createColumnChart(
    title,
    years.map(({ year, plan, result }) => ({
      year,
      columns: [
        { kind: "plan", value: plan[part] },
        ...(result ? [{ kind: "result", value: result[part] }] : [])
      ]
    })),
    years.findLast(({ result }) => result).year
  );

  block.append(
    createValueTable(
      `${title}: Ausgaben in Euro`,
      ["Jahr", "Plan", "Ergebnis", "Unterschied"],
      years.map(({ year, plan, result }) => {
        const difference = result
          ? Math.round(result[part]) - Math.round(plan[part])
          : null;

        return [
          String(year),
          formatNumber(plan[part]),
          historyValue(result?.[part]),
          (difference > 0 ? "+" : "") + historyValue(difference)
        ];
      })
    )
  );

  return block;
}

function createHistoryEntry({ year, adopted, changes, result }) {
  const entry = budgetElement(
    "li",
    "",
    budgetElement("strong", "", `Haushalt ${year}`),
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
      : ["Das Ergebnis liegt hier nicht vor."])
  );

  return entry;
}

function renderBudgetHistory({ years }) {
  document
    .getElementById("budgetHistoryCharts")
    .append(
      ...HISTORY_PARTS.map(([part, title]) =>
        createHistoryChart(years, part, title)
      )
    );
  document
    .getElementById("budgetHistoryCharts")
    .before(createKindLegend(["plan", "result"]));
  document.getElementById("budgetHistoryDetails").append(
    createValueTable(
      "Geplante neue Kredite und Schulden am 31.12. in Euro, Hebesatz der Gewerbesteuer",
      [
        "Jahr",
        "Kredite",
        "Schulden",
        "Hebesatz"
      ],
      years.map(({ year, plan, debt, tradeTaxRate }) => [
        String(year),
        formatNumber(plan.loans),
        historyValue(debt),
        `${tradeTaxRate}\u00a0%`
      ])
    )
  );
  document
    .getElementById("budgetHistoryDecisions")
    .append(...years.map(createHistoryEntry));
  document.getElementById("budgetHistory").hidden = false;
}

// Fehlt die Datei, entfällt nur dieser Abschnitt.
loadJson("data/budget-history.json")
  .then(renderBudgetHistory)
  .catch((error) =>
    console.error("Ältere Haushalte konnten nicht geladen werden:", error)
  );
