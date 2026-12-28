import { describe, expect, test } from "vitest";
import {
  parseInvestments,
  projectName
} from "../../scripts/budget-investments.mjs";

const toPage = (...texts) =>
  ["IP Stadt Rothenburg ob der Tauber", "│Investitionsprogramm 2027 - Modell 1 │", ...texts]
    .map((text) => ({ text }));
const line = "├────┤";

function program(total = "130 0 100 0 0 0") {
  return [
    toPage(
      "│Unterabschnitt: 6350 Gemeindestraße -050- │",
      "│ Durchfahrt Rödertor │",
      line,
      "│ E i n n a h m e n │",
      "│3619 Sonstige Investitions- 0 0 50 25 0 0 │",
      "│ zuweisungen vom Land │",
      "│ Einnahmen UA 6350 0 0 50 25 0 0 │",
      "│ A u s g a b e n │",
      "│9328 Erschließungsbeiträge 0 0 40 0 0 0 │",
      "│9400 Hochbaumaßnahme -a- 30 - 60 0 0 0 │"
    ),
    // Fortsetzung auf der nächsten Seite
    toPage(
      "│Unterabschnitt: 6350 Gemeindestraße -050- │",
      "│ Durchfahrt Rödertor │",
      line,
      "│ A u s g a b e n │",
      "│9510 Straßen, Plätze 100 0 0 0 0 0 │",
      `│ Ausgaben UA 6350 ${total} │`
    ),
    // Stiftungen gehören nicht zum Haushalt der Stadt.
    [
      { text: "IP Hospitalstiftung" },
      { text: "│Investitionsprogramm 2027 │" },
      { text: "│Unterabschnitt: 8801 Grundbesitz │" }
    ]
  ];
}

describe("Investitionsprogramm", () => {
  test("fasst Vorhaben über Seiten zusammen", () => {
    expect(parseInvestments(program(), 2027, true)).toEqual([
      {
        id: "6350",
        name: "Straße: Durchfahrt Rödertor",
        page: 1,
        spending: [130, 0, 60, 0, 0, 0],
        grants: [0, 0, 50, 25, 0, 0],
        items: [
          {
            type: "grant",
            label: "Sonstige Investitionszuweisungen vom Land",
            amounts: [0, 0, 50, 25, 0, 0]
          },
          {
            type: "spending",
            label: "Hochbaumaßnahme",
            amounts: [30, 0, 60, 0, 0, 0]
          },
          {
            type: "spending",
            label: "Straßen, Plätze",
            amounts: [100, 0, 0, 0, 0, 0]
          }
        ]
      }
    ]);
  });

  test("bricht bei falschen Summen ab", () => {
    expect(() => parseInvestments(program("9 0 100 0 0 0"), 2027)).toThrow(
      "6350: Ausgaben passen nicht"
    );
    expect(() => parseInvestments(program(), 2026)).toThrow("nicht gefunden");
  });

  test.each([
    ["7621", ["Gemeinschaftshaus,"], "Reichsstadthalle"],
    ["4648", ["Tageseinrichtung für", "Kinder -8- Wolffstr."], "Kinderbetreuung: Wolffstr."],
    ["7047", ["Abwasserbeseitigung -047-"], "Abwasser: ohne Namen (7047)"],
    ["1300", ["Brandschutz"], "Brandschutz"]
  ])("benennt %s verständlich", (id, lines, name) => {
    expect(projectName(id, lines)).toBe(name);
  });
});
