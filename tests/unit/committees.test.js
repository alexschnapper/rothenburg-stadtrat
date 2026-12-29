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

test("unterscheidet Sitzungen am selben Tag", () => {
  expect(meetingId("2025-12-08", "council")).toBe("2025-12-08");
  expect(meetingId("2025-12-08", "bau")).toBe("2025-12-08-bau");
});
