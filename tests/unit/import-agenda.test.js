import { describe, expect, test } from "vitest";
import { joinLines, parseAgenda } from "../../scripts/import-agenda.mjs";

const SOURCE = "https://ratsinfo.rothenburg.de/tops/?__=abc";

// Baut eine PDF-Seite nach: "+" am Anfang bedeutet einen größeren Abstand.
function page(...texts) {
  let y = 800;

  return texts.map((entry) => {
    const [text, options = {}] = Array.isArray(entry) ? entry : [entry];
    y -= text.startsWith("+") ? 25 : 13;

    return { x: 71, y, text: text.replace(/^\+/, ""), ...options };
  });
}

const cover = page(
  "Große Kreisstadt 20.11.2026",
  "Gremium: Sitzung des Stadtrates",
  "Sitzungsdatum: Donnerstag, 26.11.2026",
  "Sitzungsbeginn: 19:00 Uhr",
  "Sitzungsort: Rathaus, Sitzungssaal",
  "Tagesordnung",
  "Öffentliche Sitzung",
  "1. Genehmigung der Niederschrift",
  ["2. Neukalkulation der Friedhofs VL-1/2026", { isBroken: true }],
  ["gebühren", { x: 99 }],
  "3. Vergaben",
  "3.1. Malerarbeiten VL-2/2026",
  "Nichtöffentliche Sitzung",
  "4. Geheimer Punkt VL-3/2026"
);

function proposal(reference, number, visibility = "öffentlich") {
  return page(
    `Beschlussvorlage ${reference} zum TOP ${number}. (exportiert: 20.11.2026)`,
    "AL/SG: III/1 Kämmerei Rothenburg, den 17.11.2026",
    "B E S C H L U S S V O R L A G E",
    `Drucksache: ${reference} - ${visibility} -`,
    "Beratungsfolge Termin Bemerkungen",
    "Stadtrat 26.11.2026",
    `Titel aus ${reference}`,
    "Anlagen:",
    "Kalkulation",
    "Sachverhalt:",
    "Erster Absatz mit Tren-",
    "nung.",
    "+Zweiter Absatz.",
    "Finanzielle Auswirkungen:",
    "Beschlussvorschlag:",
    "Der Stadtrat stimmt"
  );
}

const pages = [
  cover,
  proposal("VL-1/2026", "2"),
  page("den Gebühren zu.", "Beschlussvorlage VL-1/2026 vom 17.11.2026 Seite 2"),
  page("Max Muster", "Anlage 1 zum TOP 2. (exportiert: 20.11.2026)"),
  page("Fortsetzung der Anlage"),
  proposal("VL-2/2026", "3.1", "nichtöffentlich")
];

describe("Import der Tagesordnung", () => {
  const agenda = parseAgenda(pages, SOURCE);

  test("nimmt die Adresse aus den gespeicherten Sitzungen", () => {
    const meetings = [{ date: "2026-11-26", agendaUrl: SOURCE }];

    expect(parseAgenda(pages, undefined, meetings).sourceUrl).toBe(SOURCE);
    expect(() => parseAgenda(pages, undefined, [])).toThrow("--source-url");
  });

  test("liest Sitzung, Stand und Quelle", () => {
    expect(agenda).toMatchObject({
      meeting: {
        date: "2026-11-26",
        time: "19:00",
        location: "Rathaus, Sitzungssaal"
      },
      exportedAt: "2026-11-20",
      sourceUrl: SOURCE
    });
  });

  test("übernimmt nur den öffentlichen Teil", () => {
    expect(agenda.items.map(({ number }) => number)).toEqual([
      "1", "2", "3", "3.1"
    ]);
    expect(JSON.stringify(agenda)).not.toMatch(/Geheim|VL-3/);
  });

  test("ordnet Vorlagen über Seiten hinweg zu", () => {
    expect(agenda.items[1]).toEqual({
      number: "2",
      title: "Titel aus VL-1/2026",
      reference: "VL-1/2026",
      proposal: {
        kind: "Beschlussvorlage",
        department: "Kämmerei",
        background: ["Erster Absatz mit Trennung.", "Zweiter Absatz."],
        costs: [],
        decision: ["Der Stadtrat stimmt den Gebühren zu."]
      }
    });
  });

  test("lässt Anlagen und nichtöffentliche Vorlagen weg", () => {
    expect(JSON.stringify(agenda)).not.toMatch(/Muster|Fortsetzung/);
    expect(agenda.items[3]).toMatchObject({
      title: "Malerarbeiten",
      proposal: null
    });
  });

  test("setzt getrennte Titel ohne Vorlage zusammen", () => {
    expect(parseAgenda([cover], SOURCE).items[1].title).toBe(
      "Neukalkulation der Friedhofsgebühren"
    );
  });

  test("lehnt fremde Quellen und andere Gremien ab", () => {
    expect(() => parseAgenda(pages, "https://example.com")).toThrow(
      "--source-url"
    );
    expect(() =>
      parseAgenda([page("Gremium: Ausschuss für Kultur")], SOURCE)
    ).toThrow("Stadtratssitzung");
  });
});

test.each([
  ["voll-", "ständig", false, "vollständig"],
  ["Kfz-", "Kosten", false, "Kfz-Kosten"],
  ["VL-", "197/2026", false, "VL-197/2026"],
  ["öffentlich-", "rechtlich", false, "öffentlich-rechtlich"],
  ["Bestattungs-", "und Friedhof", false, "Bestattungs- und Friedhof"],
  ["da", "maligen", true, "damaligen"],
  ["der", "Stadt", true, "der Stadt"],
  ["in", "der", false, "in der"]
])("verbindet %s und %s", (first, second, isBroken, expected) => {
  expect(joinLines(first, second, isBroken)).toBe(expected);
});
