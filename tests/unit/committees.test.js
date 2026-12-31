import { expect, test } from "vitest";
import { committeeOf, meetingId } from "../../scripts/committees.mjs";

test.each([
  ["Stadtrat – 1. Lesung Haushalt", "council"],
  ["Sitzung des Stadtrates", "council"],
  ["Sondersitzung des Stadtrates", "council"],
  ["Sitzung des Ferienausschusses", "ferien"],
  ["a) Sitzung des Ausschusses für Bau, Umwelt und Klimaschutz sowie", "bau"],
  ["Bau-, Umwelt-, Liegenschafts- und Stadtentwicklungsausschuss", "bau"],
  ["Ausschuss für Finanz-, Wirtschafts-, Personalangelegenheiten", "finanz"],
  ["Ausschuss für Kultur und Tourismus", "kultur"],
  ["Schulverband Valentin-Ickelsamer-Mittelschule", null],
  ["a) Ortsbesichtigungen des Bauausschusses", "bau"],
  ["a) Ortsbesichtigung des Bau-, Umwelt-, Liegenschafts- und", "bau"],
  ["a.) Sitzung des Bau-, Umwelt-, Liegenschafts- und Stadtentwick-", "bau"],
  ["Konstituierende Sitzung des Stadtrates", "council"],
  ["Schulverband Valentin-Ickelsamer-Mittelschule", null],
  ["Bürgerversammlung", null]
])("ordnet „%s“ zu", (name, committee) => {
  expect(committeeOf(name)).toBe(committee);
});

// Namen, wie sie andere Kommunen in ihren Kalendern verwenden
test.each([
  ["12. Sitzung des Stadtrates", "council"],
  ["Sitzung des Marktgemeinderates", "council"],
  ["Gemeinderat", "council"],
  ["Gemeinderatsausflug", null],
  ["2. Gemeinderat Muster", null],
  ["3. Sitzung des Bau-, Grundstücks- und Umweltausschusses", "bau"],
  ["Sitzung des Haupt-, Finanz- und Wirtschaftsausschusses", "haupt"],
  ["Sitzung des Werkausschusses", "werk"],
  ["Sitzung des Jugendhilfeausschusses", null]
])("ordnet „%s“ mit anderer Konfiguration zu", (name, committee) => {
  const committees = [
    {
      id: "council",
      words: ["Stadtrates", "Gemeinderat", "Marktgemeinderates"],
      prefixes: []
    },
    { id: "bau", words: [], prefixes: ["Bau"] },
    { id: "haupt", words: [], prefixes: ["Haupt"] },
    { id: "werk", words: [], prefixes: ["Werkausschuss"] }
  ];

  expect(committeeOf(name, committees)).toBe(committee);
});

test("unterscheidet Sitzungen am selben Tag", () => {
  expect(meetingId("2025-12-08", "council")).toBe("2025-12-08");
  expect(meetingId("2025-12-08", "bau")).toBe("2025-12-08-bau");
});
