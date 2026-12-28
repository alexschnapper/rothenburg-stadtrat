import { describe, expect, test } from "vitest";
import { buildFacilities } from "../../scripts/budget-facilities.mjs";

const toPage = (header, rows) =>
  [
    "EAU - Zus.fass. Einnahmen/Ausgaben Stadt Rothenburg ob der Tauber",
    "│ Zusammenfassung - Verwaltungshaushalt nach Unterabschnitten │",
    `│ Unterabschnitt ${header} │`,
    ...rows
  ].map((text) => ({ text }));

const pages = [
  toPage("Ansatz 2027 Ansatz 2026 Ergebnis 2025", [
    "│3210 Museen, Sammlungen 70 500 60 400 50,50 300,25 │",
    "│ ab 2019 RothenburgMuseum │",
    "│32 Museen 70 500 60 400 50,50 300,25 │",
    "│4641 Tageseinrichtung für 10 20 - 5 1,00 2,00 │",
    "│4642 Tageseinrichtung für 1 2 - - 1,00 2,00 │"
  ]),
  toPage("Finanzplanungsjahr 2028 Finanzplanungsjahr 2029", [
    "│3210 Museen, Sammlungen 1 2 3 4 5 6 │"
  ])
];

function entry(year, kind, museum, childcare = [0, 0]) {
  const side = (index) => ({
    areas: Array.from({ length: 10 }, (_, area) =>
      area === 3 ? museum[index] : area === 4 ? childcare[index] : 0
    )
  });

  return { year, kind, operating: { income: side(0), expenses: side(1) } };
}

const entries = [
  entry(2025, "result", [50.5, 300.25], [2, 4]),
  entry(2026, "plan", [60, 400], [0, 5]),
  entry(2027, "draft", [70, 500], [11, 22]),
  entry(2028, "forecast", [1, 2]),
  entry(2029, "forecast", [3, 4]),
  entry(2030, "forecast", [5, 6])
];

describe("Einrichtungen", () => {
  test("ordnet Beträge zu und fasst Unterabschnitte zusammen", () => {
    const result = buildFacilities([{ year: 2027, pages }], entries);

    expect(result.entries.map(({ values }) => values)).toEqual([
      { 3210: [50.5, 300.25], 464: [2, 4] },
      { 3210: [60, 400], 464: [0, 5] },
      { 3210: [70, 500], 464: [11, 22] },
      { 3210: [1, 2] },
      { 3210: [3, 4] },
      { 3210: [5, 6] }
    ]);
  });

  test("bricht ab, wenn die Summe nicht zum Einzelplan passt", () => {
    const wrong = [entry(2025, "result", [50, 300.25], [2, 4]), ...entries.slice(1)];

    expect(() => buildFacilities([{ year: 2027, pages }], wrong)).toThrow(
      "2025 (result): Unterabschnitte passen nicht zum Einzelplan 3"
    );
  });
});
