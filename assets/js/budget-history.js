/*
 * Haushalte vor 2019 aus den Sitzungsunterlagen. Die Haushaltspläne selbst
 * liegen erst ab 2021 vor, mit Ergebnissen ab 2019. Fehlt etwas, steht in den
 * Daten null und hier ein Platzhalter.
 */
const HISTORY_PARTS = [
  ["operating", "Verwaltungshaushalt"],
  ["capital", "Vermögenshaushalt"]
];
const HISTORY_MISSING = "noch nicht eingepflegt";

const historyValue = (value) =>
  value === null || value === undefined ? "fehlt noch" : formatNumber(value);

function createHistoryLink({ meeting, item }, text) {
  const link = createElement("a", "", text);

  link.href = `sitzungen.html?sitzung=${meeting}#top-${item}`;

  return link;
}

function createHistoryChart(years, part, title) {
  const block = createColumnChart(
    title,
    years.map(({ year, plan, result }) => ({
      year,
      columns: [
        { kind: "plan", value: plan?.[part] ?? null },
        { kind: "result", value: result?.[part] ?? null }
      ]
    })),
    years.findLast(({ result }) => result).year
  );

  block.append(
    createValueTable(
      `${title} vor 2019: Ausgaben in Euro`,
      ["Jahr", "Plan", "Ergebnis", "Unterschied"],
      years.map(({ year, plan, result }) => {
        const difference = plan && result
          ? Math.round(result[part]) - Math.round(plan[part])
          : null;

        return [
          String(year),
          historyValue(plan?.[part]),
          historyValue(result?.[part]),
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
  document
    .getElementById("budgetHistoryCharts")
    .append(
      ...HISTORY_PARTS.map(([part, title]) =>
        createHistoryChart(years, part, title)
      )
    );
  document
    .getElementById("budgetHistoryCharts")
    .before(createKindLegend(["plan", "result", "missing"]));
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
        historyValue(plan?.loans),
        historyValue(debt),
        tradeTaxRate === null ? "fehlt noch" : `${tradeTaxRate}\u00a0%`
      ])
    )
  );
  document
    .getElementById("budgetHistoryDecisions")
    .append(...years.map(createHistoryEntry));

  const section = document.getElementById("budgetHistory");

  section.hidden = false;

  // Beim Laden war das Ziel noch ausgeblendet.
  if (location.hash === "#budgetHistory") {
    section.scrollIntoView();
  }
}

// Fehlt die Datei, entfällt nur dieser Abschnitt.
loadJson("data/budget-history.json")
  .then(renderBudgetHistory)
  .catch((error) =>
    console.error("Ältere Haushalte konnten nicht geladen werden:", error)
  );
