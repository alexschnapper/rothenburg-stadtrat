/*
 * Seite zu einem Haushalt vor 2019. Tabellen und Balken stehen schon im HTML,
 * hier kommt nur der Ring dazu.
 */
function createHistoryAreaContent(area, { income, expenses }) {
  const [received, spent] = [income, expenses].map(({ areas }) =>
    Math.round(areas[area])
  );

  return [
    createTable(
      `${AREAS[area][0]}: Beträge in Euro`,
      ["Angabe", "Ergebnis"],
      [
        ["Einnahmen", formatNumber(received)],
        ["Ausgaben", formatNumber(spent)],
        ["Unterschied", formatNumber(spent - received)]
      ]
    )
  ];
}

function addHistoryRing(titleId, title, part, note) {
  const table = document.querySelector(`table[aria-labelledby="${titleId}"]`);
  const { income, expenses } = part;
  const { areas } = expenses;
  const sorted = sortedAreas(areas);
  const total = sorted.reduce((sum, area) => sum + areas[area], 0);

  addRingView(table, title, {
    values: sorted.map((area) => areas[area]),
    createSlices: () =>
      createAreaSlices(
        areas,
        (area) => createHistoryAreaContent(area, part),
        (area) =>
          createElement(
            "li",
            "area-static",
            createAreaHead({
              name: AREAS[area][0],
              income: income.areas[area],
              expenses: areas[area],
              maximum: areas[sorted[0]],
              mainText: expensesWithShare(areas[area], total)
            })
          )
      ),
    note
  });
}

async function renderHistoryYear() {
  const year = Number(document.body.dataset.budgetYear);
  const history = await loadOptionalJson("data/budget-history.json");
  const areas = history?.years.find((entry) => entry.year === year)?.areas;

  if (!areas) {
    return;
  }

  addHistoryRing(
    "operatingAreasTitle",
    "Laufender Betrieb nach Aufgaben",
    areas.operating,
    "100 Prozent sind die Ausgaben im laufenden Betrieb ohne Allgemeine Finanzwirtschaft."
  );
  addHistoryRing(
    "capitalAreasTitle",
    "Vermögenshaushalt nach Aufgaben",
    areas.capital,
    "100 Prozent sind die Ausgaben im Vermögenshaushalt ohne Allgemeine Finanzwirtschaft."
  );
}

renderHistoryYear();
