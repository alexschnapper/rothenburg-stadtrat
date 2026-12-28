import { describe, expect, test } from "vitest";
import {
  buildBudget,
  parseAmounts,
  parsePlan
} from "../../scripts/import-budget.mjs";

const SOURCE = "https://ratsinfo.rothenburg.de/news";
const toPage = (texts) => texts.map((text) => ({ text }));

// Jeder Einzelplan erhält in allen Spalten denselben Betrag.
function table(name, amount, total = amount * 10) {
  const row = (value) =>
    Array(6).fill(value.toLocaleString("de-DE")).join(" ");

  return [
    ...Array.from(
      { length: 10 },
      (_, area) => `│ ${area} Bereich ${row(amount)} │`
    ),
    `│ Summe ${name} ${row(total)} │`
  ];
}

function plan(year, operatingTotal) {
  const overview = (heading) =>
    toPage([
      "Zusammenfassung Stadt Rothenburg ob der Tauber",
      `│ Gesamtplan ${year} - Modell 1`,
      heading,
      ...table("Verwaltungshaushalt", 1000 + year, operatingTotal),
      ...table("Vermögenshaushalt", 500),
      `erstellt am 17.12.${year - 1}`
    ]);

  return [
    toPage([
      "0030 - Gewerbesteuer 17.386.449 12.000.000 13.000.000 1.000.000",
      "0410 - Schlüsselzuweisungen vom Land 1.969.044 1.407.844 0 -1.407.844",
      "Personalausgaben (HGr 4) 11.457.155 12.301.661 12.000.000 -301.661",
      "Kreisumlagesatz:",
      "Kreisumlage 6.853.548 8.517.000 11.850.000 3.333.000",
      `${year - 1} 5.624.095`,
      `${year} 1.636.090`,
      `${year - 1} 22.639.441,00 11.365 1.998,01`,
      `${year} 22.838.611,00 11.331 2.015,59`
    ]),
    overview(`│ Einzelplan Ansatz ${year} Ansatz ${year - 1} Ergebnis ${year - 2} │`),
    overview(`│ Finanzplanungsjahr ${year + 1} │`),
    toPage([
      "│4 Personalausgaben 12.000.000,00 -2,45 % 12.301.661,00 +8,15 % 11.457.155,32 │"
    ]),
    toPage([
      "│0030 Gewerbesteuer 17.386.449,00 12.000.000 13.000.000 1 2 3 │",
      "│0410 Schlüsselzuweisungen vom Land - 1.407.844 - 0 0 0 │",
      "│8321 Kreisumlage 6.853.547,83 8.517.000 11.850.000 1 2 3 │"
    ])
  ];
}

describe("Import des Haushalts", () => {
  test("liest Beträge mit nachgestelltem Minuszeichen", () => {
    expect(parseAmounts("94.000,00- 2.895.344,36 0")).toEqual([
      -94000, 2895344.36, 0
    ]);
  });

  test("führt mehrere Haushalte zusammen", () => {
    const budget = buildBudget([plan(2027), plan(2026)], SOURCE);

    expect(budget).toMatchObject({
      year: 2027,
      status: "draft",
      asOf: "2026-12-17"
    });
    expect(budget.documents.map(({ year }) => year)).toEqual([2026, 2027]);
    expect(budget.entries.map(({ year, kind }) => `${year} ${kind}`)).toEqual([
      "2024 result",
      "2025 result",
      "2025 plan",
      "2026 plan",
      "2026 draft",
      "2027 draft",
      "2028 forecast",
      "2029 forecast",
      "2030 forecast"
    ]);
    // Das Ergebnis 2024 stammt aus dem Haushalt 2026.
    expect(budget.entries[0].operating.expenses.areas).toEqual(
      Array(10).fill(3026)
    );
  });

  test("übernimmt die Eckwerte mit Seitenzahl", () => {
    const { keyFigures } = buildBudget([plan(2027)], SOURCE);
    const values = Object.fromEntries(
      keyFigures.map(({ id, page, previous, current }) => [
        id,
        [page, previous, current]
      ])
    );

    expect(values).toEqual({
      tradeTax: [1, 12000000, 13000000],
      stateGrants: [1, 1407844, 0],
      districtLevy: [1, 8517000, 11850000],
      personnel: [1, 12301661, 12000000],
      reserves: [1, 5624095, 1636090],
      debtPerResident: [1, 1998.01, 2015.59]
    });
  });

  test("liest Eckwerte je Jahr und Stände am Jahresende", () => {
    const { entries, documents, yearEnds } = buildBudget([plan(2027)], SOURCE);

    expect(entries.slice(0, 3).map(({ figures }) => figures)).toEqual([
      { tradeTax: 17386449, stateGrants: 0, districtLevy: 6853547.83, personnel: 11457155.32 },
      { tradeTax: 12000000, stateGrants: 1407844, districtLevy: 8517000, personnel: 12301661 },
      { tradeTax: 13000000, stateGrants: 0, districtLevy: 11850000, personnel: 12000000 }
    ]);
    expect(documents[0]).toMatchObject({
      page: 2,
      personnelPage: 4,
      financePage: 5
    });
    expect(yearEnds[1]).toEqual({
      year: 2027,
      reserves: 1636090,
      debt: 22838611,
      residents: 11331,
      debtPerResident: 2015.59
    });
  });

  test("bricht bei falschen Summen, Lücken und fremden Dateien ab", () => {
    expect(() => parsePlan(plan(2027, 1))).toThrow("passt nicht");
    expect(() => buildBudget([plan(2025), plan(2027)], SOURCE)).toThrow(
      "lückenlos"
    );
    expect(() => parsePlan([toPage(["Anderes Dokument"])])).toThrow(
      "Keine Übersicht"
    );
    expect(() => buildBudget([plan(2027)], "https://example.org")).toThrow(
      "--source-url"
    );
  });
});
