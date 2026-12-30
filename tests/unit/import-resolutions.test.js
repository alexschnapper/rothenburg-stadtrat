import { describe, expect, test } from "vitest";
import {
  cleanResult,
  findItem,
  parseResolution
} from "../../scripts/import-resolutions.mjs";

const agendas = {
  "2026-10-29": {
    items: [
      { number: "1", title: "Genehmigung der Niederschrift", reference: null },
      { number: "3", title: "Neue Gebühren für den Rathausturm", reference: "VL-7/2026" }
    ]
  }
};

const line = (text, x = 71) => ({ x, text });

function pages(body, { committee = "öffentliche Sitzung des Stadtrates", title } = {}) {
  let y = 800;

  return [
    [
      line("B E S C H L U S S"),
      line(`Gremium: ${committee}`),
      line("Sitzungsdatum: Donnerstag, 29.10.2026"),
      line("_".repeat(40)),
      ...(title ?? [
        line("3. VL-7/2026 Neue Gebühren für den"),
        line("Rathausturm", 99)
      ]),
      ...body,
      line("Der Vorsitzende:", 264),
      line("gez. Muster", 264)
    ].map((entry) => ({ ...entry, end: 500, y: (y -= 13) }))
  ];
}

describe("Import der Beschlusstexte", () => {
  test("trennt Wortlaut und Ergebnis", () => {
    expect(
      parseResolution(
        pages([
          line("Die Gebühren werden beschlossen."),
          line("Abstimmungsergebnis:"),
          line("22 Ja-Stimme(n), 1 Gegenstimme(n),"),
          line("Abstimmung ohne Stadtrat Muster")
        ]),
        agendas
      )
    ).toEqual({
      id: "2026-10-29",
      number: "3",
      votes: [
        {
          text: ["Die Gebühren werden beschlossen."],
          result: ["22 Ja-Stimmen, 1 Gegenstimme", "Abstimmung ohne Stadtrat Muster"]
        }
      ]
    });
  });

  test("hält mehrere Abstimmungen auseinander", () => {
    const { votes } = parseResolution(
      pages([
        line("1. Erwachsene zahlen 6 €."),
        line("Abstimmungsergebnis: einstimmig"),
        line("2. Kinder zahlen 2 €."),
        line("Abstimmungsergebnis: 23 Ja-Stimmen, 1 Gegenstimme"),
        // Leerer Vordruck am Ende
        line("Abstimmungsergebnis:")
      ]),
      agendas
    );

    expect(votes).toEqual([
      { text: ["1. Erwachsene zahlen 6 €."], result: ["Einstimmig"] },
      { text: ["2. Kinder zahlen 2 €."], result: ["23 Ja-Stimmen, 1 Gegenstimme"] }
    ]);
  });

  test("hält einen eingerückten Beschluss nicht für den Titel", () => {
    const { votes } = parseResolution(
      pages([
        line("1. Dem Antrag wird zugestimmt.", 89),
        line("Abstimmungsergebnis:"),
        line("Einstimmig")
      ]),
      agendas
    );

    expect(votes[0].text).toEqual(["1. Dem Antrag wird zugestimmt."]);
  });

  test("lehnt Nichtöffentliches und Unbekanntes ab", () => {
    const parse = (options) => () => parseResolution(pages([], options), agendas);

    expect(parse({ committee: "nichtöffentliche Sitzung des Stadtrates" }))
      .toThrow("öffentlichen Sitzung");
    expect(parse({ committee: "öffentliche Sitzung des Schulverbandes" }))
      .toThrow("Unbekanntes Gremium");
    expect(parse({ committee: "öffentliche Sitzung des Bauausschusses" }))
      .toThrow("nicht eingepflegt");
    expect(parse({ title: [line("9. VL-9/2026 Anderes")] }))
      .toThrow("passt zu keinem Punkt");
  });
});

test("ordnet umnummerierte Punkte über die Vorlage zu", () => {
  const { items } = agendas["2026-10-29"];

  expect(
    findItem(items, { number: "5", reference: "VL-7/2026", title: "" }).number
  ).toBe("3");
  // Eine Ergänzung zählt nur beim selben Punkt.
  expect(
    findItem(items, {
      number: "3",
      reference: "VL-7/2026 1. Ergänzung",
      title: ""
    }).number
  ).toBe("3");
  expect(
    findItem(items, {
      number: "5",
      reference: "VL-7/2026 1. Ergänzung",
      title: ""
    })
  ).toBeUndefined();
  // Ohne Vorlage müssen Nummer und Titel passen.
  expect(
    findItem(items, { number: "1", reference: null, title: "Anfragen" })
  ).toBeUndefined();
});

test("nimmt getrennte Titelsilben nicht in den Beschluss auf", () => {
  const { votes } = parseResolution(
    pages([line("Der Bericht wird beschlossen.")], {
      title: [line("3. VL-7/2026 Neue Gebühren für den Rathaus-"), line("turm", 99)]
    }),
    agendas
  );

  expect(votes[0].text).toEqual(["Der Bericht wird beschlossen."]);
});

test("lehnt leere Vordrucke ab", () => {
  expect(() =>
    parseResolution(pages([line("Abstimmungsergebnis:")]), agendas)
  ).toThrow("weder Beschluss noch Ergebnis");
});

test("erkennt „Ohne Abstimmung“ zwischen zwei Beschlüssen", () => {
  const { votes } = parseResolution(
    pages([
      line("Vorschlag."),
      line("Abstimmungsergebnis:"),
      line("Ohne Abstimmung"),
      line("Neuer Beschluss."),
      line("Abstimmungsergebnis: Einstimmig")
    ]),
    agendas
  );

  expect(votes).toEqual([
    { text: ["Vorschlag."], result: ["Ohne Abstimmung"] },
    { text: ["Neuer Beschluss."], result: ["Einstimmig"] }
  ]);
});

test("liest Punktnummern, die an die Vorlagennummer stoßen", () => {
  const { number, votes } = parseResolution(
    pages([line("Der Auftrag wird erteilt.")], {
      title: [
        line("11.10VL-9/2026 Umbau der Schule zum Studien-"),
        line(". zentrum")
      ]
    }),
    {
      "2026-10-29": {
        items: [
          { number: "11.10", title: "Umbau der Schule zum Studienzentrum", reference: "VL-9/2026" }
        ]
      }
    }
  );

  expect(number).toBe("11.10");
  expect(votes[0].text).toEqual(["Der Auftrag wird erteilt."]);
});

test.each([
  ["1 Ja-Stimme(n), 0 Gegenstimme(n),", "1 Ja-Stimme, 0 Gegenstimmen"],
  ["einstimmig", "Einstimmig"],
  ["Zurückverwiesen", "Zurückverwiesen"]
])("bereinigt das Ergebnis %s", (text, expected) => {
  expect(cleanResult(text)).toBe(expected);
});
