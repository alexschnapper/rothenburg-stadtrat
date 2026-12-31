import { describe, expect, test } from "vitest";
import {
  joinLines,
  joinSuperscripts,
  parseAgenda,
  possibleAddresses,
  removalsFrom,
  toParagraphs,
  replaceTables
} from "../../scripts/import-agenda.mjs";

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

describe("Aufbereitung", () => {
  test("ersetzt nur Tabellen, die ihre Spalten verloren haben", () => {
    expect(
      replaceTables([
        "Summe I 1.195 1.060 220",
        "Summe II 130 120 120 120",
        "Die Arbeitszeit steigt von 9 auf 16 Stunden, siehe 1.3650.9880.",
        "TSV 2000 4.032,00 € Tennisclub 295,00 €"
      ])
    ).toEqual([
      "[Tabelle im Original]",
      "Die Arbeitszeit steigt von 9 auf 16 Stunden, siehe 1.3650.9880.",
      "TSV 2000 4.032,00 € Tennisclub 295,00 €"
    ]);
  });

  test("entfernt Trennlinien am Ende eines Absatzes", () => {
    const lines = ["Verein Mitglieder", "_".repeat(40)].map((text, index) => ({
      text,
      x: 71,
      end: 300,
      y: 800 - index * 13,
      page: 0
    }));

    expect(toParagraphs(lines)).toEqual(["Verein Mitglieder"]);
  });

  test("setzt hochgestellte Ziffern wieder ein", () => {
    const lines = ["Fläche", "2", "maximal 1 m betragen"].map((text) => ({
      text
    }));

    expect(joinSuperscripts(lines).map(({ text }) => text)).toEqual([
      "Fläche",
      "maximal 1 m² betragen"
    ]);
  });

  test("liest ältere Pakete mit Ergänzungen und Listen im Titel", () => {
    const line = (text, x = 71) => ({ text, x, y: 0, isBroken: false });
    const old = parseAgenda(
      [
        [
          ["17.11.2011"],
          ["Gremium: Sitzung des Stadtrates"],
          ["Sitzungsdatum: Donnerstag, 24.11.2011"],
          ["Sitzungsbeginn: 19:00 Uhr"],
          ["Öffentliche Sitzung"],
          ["1. Bauleitplanung; VL-370/2011 2."],
          ["1. Änderung des Plans Ergänzung", 99],
          ["22.03.2012 Aufstellung", 99],
          ["1.1.Unterpunkt", 99],
          ["1.10Umbau der Schule zum VL-9/2011"],
          [". Studienzentrum"],
          ["2. Anfragen"]
        ].map((entry) => line(...entry)),
        [
          "Beschlussvorlage VL-370/2011 2. Ergänzung zum TOP 1. (aktualisiert: 30.01.2012)",
          "Drucksache: VL-370/2011 2. Ergänzung - öffentlich -",
          "Beratungsfolge Termin Bemerkungen",
          "Stadtrat 24.11.2011",
          "Änderung der Satzung vom 01.01.2011",
          "Anlagen: ---",
          "Sachverhalt:",
          "Text."
        ].map((text) => line(text))
      ],
      SOURCE
    );

    expect(old.items.map(({ number }) => number)).toEqual(["1", "1.1", "1.10", "2"]);
    expect(old.items[2]).toMatchObject({
      title: "Umbau der Schule zum Studienzentrum",
      reference: "VL-9/2011"
    });
    expect(old.items[0]).toMatchObject({
      reference: "VL-370/2011 2. Ergänzung",
      title: "Änderung der Satzung vom 01.01.2011",
      proposal: { background: ["Text."] }
    });
  });
});

describe("Import der Tagesordnung", () => {
  const agenda = parseAgenda(pages, SOURCE);

  test("erkennt Dringlichkeitsentscheidungen als eigene Vorlage", () => {
    const agenda = parseAgenda(
      [
        page(
          "Gremium: Sitzung des Ferienausschusses",
          "Sitzungsdatum: Donnerstag, 23.08.2012",
          "Sitzungsbeginn: 19:00 Uhr",
          "Sitzungsort: Rathaus",
          "Tagesordnung",
          "Öffentliche Sitzung",
          "1. Innenputz MI-83/2012"
        ),
        page(
          "Dringlichkeitsentscheidung MI-83/2012 zum TOP 1. (exportiert: 15.08.2012)",
          "Drucksache: MI-83/2012 - öffentlich -",
          "Beratungsfolge Termin Bemerkungen",
          "Innenputz",
          "Sachverhalt:",
          "Die Arbeiten eilen."
        )
      ],
      SOURCE
    );

    expect(agenda.meeting.committee).toBe("ferien");
    expect(agenda.items[0].proposal).toMatchObject({
      kind: "Dringlichkeitsentscheidung",
      background: ["Die Arbeiten eilen."]
    });
  });

  test("findet Vorlagen auch in umnummerierten Tagesordnungen", () => {
    const line = (text, x = 71) => ({ text, x, y: 0, isBroken: false });
    const proposal = (reference, number, text) =>
      page(
        `Beschlussvorlage ${reference} zum TOP ${number}. (exportiert: 13.12.2013)`,
        `Drucksache: ${reference} - öffentlich -`,
        "Beratungsfolge Termin Bemerkungen",
        "Satzung",
        "Sachverhalt:",
        text
      );
    const agenda = parseAgenda(
      [
        [
          line("Gremium: Sondersitzung des Stadtrates"),
          line("Sitzungsdatum: Donnerstag, 19.12.2013"),
          line("Sitzungsbeginn: 20.30 Uhr"),
          line("Öffentliche Sitzung"),
          line("1. Satzung für ein Fahrzeug (VL 294/2012) VL-340/2013"),
          line("Standplatz 1. Ergänzung", 99),
          line("2. Satzung zum Abfall VL-391/2013")
        ],
        proposal("VL-391/2013", "1.2", "Abfall."),
        proposal("VL-340/2013 1. Ergänzung", "1", "Fahrzeug.")
      ],
      SOURCE
    );

    expect(agenda.meeting).toMatchObject({ committee: "council", time: "20:30" });
    expect(agenda.items.map(({ reference }) => reference)).toEqual([
      "VL-340/2013 1. Ergänzung",
      "VL-391/2013"
    ]);
    expect(agenda.items.map(({ proposal }) => proposal?.background)).toEqual([
      ["Fahrzeug."],
      ["Abfall."]
    ]);
  });

  test("findet Gremium und Ergänzung, die nicht an der üblichen Stelle stehen", () => {
    const { meeting, items } = parseAgenda(
      [
        page(
          "Gremium: a) Ortsbesichtigung zu TOP 2.1., Treffpunkt: Lichthof",
          "b) Sitzung des Bau-, Umwelt-, Liegenschafts- und Stadtentwick-",
          "lungsausschusses mit Baubeirat",
          "Sitzungsdatum: Montag, 16.04.2018",
          "Sitzungsbeginn: 18:00 Uhr",
          "Öffentliche Sitzung",
          "1. Rohbauarbeiten VL-1/2026",
          "2. Dacharbeiten VL-2/2026",
          "3. Titel aus VL-9/2026 VL-8/2026"
        ),
        proposal("VL-1/2026 1. Ergänzung", "1"),
        proposal("VL-9/2026", "3").toSpliced(6, 0, {
          x: 71,
          y: 730,
          text: "legenheiten"
        }),
        proposal("VL-2/2026 1. Ergänzung", "3")
      ],
      SOURCE
    );

    expect(meeting.committee).toBe("bau");
    expect(items[0]).toMatchObject({
      reference: "VL-1/2026 1. Ergänzung",
      proposal: { kind: "Beschlussvorlage" }
    });
    expect(items[1]).toMatchObject({ reference: "VL-2/2026", proposal: null });
    expect(items[2]).toMatchObject({
      reference: "VL-9/2026",
      proposal: { kind: "Beschlussvorlage" }
    });
  });

  test("übernimmt keine Anlagen ohne Kopfzeile", () => {
    const { meeting, items } = parseAgenda(
      [
        page(
          "Gremium: a) Ortsbesichtigungen des Bauausschusses",
          "Sitzungsdatum: Montag, 26.05.2014",
          "Sitzungsbeginn: für a) Ortsbesichtigung: 16:30 Uhr",
          "für b) Sitzung: 18:00 Uhr",
          "Öffentliche Sitzung",
          "1. Plan VL-1/2014"
        ),
        page(
          "Beschlussvorlage VL-1/2014 zum TOP 1. (exportiert: 20.05.2014)",
          "Drucksache: VL-1/2014 - öffentlich -",
          "Beratungsfolge Termin Bemerkungen",
          "Plan",
          "Sachverhalt:",
          "Erste Seite."
        ),
        page("Zweite Seite.", "Beschlussvorlage VL-1/2014 vom 19.05.2014 Seite 2"),
        page("1UQEHUJ", "Gescannte Anlage")
      ],
      SOURCE
    );

    expect(meeting).toMatchObject({ committee: "bau", time: "18:00" });
    expect(items[0].proposal.background.join(" ")).toBe(
      "Erste Seite. Zweite Seite."
    );
  });

  describe("Listen", () => {
    // Zeilen eines Blocks ohne größeren Abstand; 6 Punkte je Zeichen.
    const block = (...texts) =>
      texts.map((text, index) => ({
        text,
        x: 0,
        end: text.length * 6,
        y: 700 - index * 14,
        page: 1
      }));

    test("trennt nummerierte Punkte, auch wenn sie umbrechen", () => {
      expect(
        toParagraphs(
          block(
            "1. Der Bebauungsplan wird in der Fassung vom",
            "2. Mai aufgestellt.",
            "2. Die Verwaltung wird beauftragt:",
            "a) auszulegen und",
            "b) zu beteiligen."
          )
        )
      ).toEqual([
        "1. Der Bebauungsplan wird in der Fassung vom 2. Mai aufgestellt.",
        "2. Die Verwaltung wird beauftragt:",
        "a) auszulegen und",
        "b) zu beteiligen."
      ]);
    });

    test("hält Zahlen außer der Reihe und Geschosse im Satz", () => {
      expect(
        toParagraphs(
          block("Betroffen sind die Räume im", "2. OG und im", "7. Abschnitt")
        )
      ).toEqual(["Betroffen sind die Räume im 2. OG und im 7. Abschnitt"]);
    });

    test("behält gewollte Umbrüche und setzt Fließtext zusammen", () => {
      expect(
        toParagraphs(
          block(
            "Der Stadtrat hat in seiner letzten Sitzung die folgenden",
            "Vorhaben beschlossen:",
            "Schule",
            "Kläranlage"
          )
        )
      ).toEqual([
        "Der Stadtrat hat in seiner letzten Sitzung die folgenden Vorhaben beschlossen:",
        "Schule",
        "Kläranlage"
      ]);
    });

    test("ersetzt Aufzählungszeichen aus Symbolschriften", () => {
      expect(toParagraphs(block("\uf0b7 Strom", "• Wasser", "o Gas"))).toEqual([
        "– Strom",
        "– Wasser",
        "– Gas"
      ]);
    });

    test("erkennt eine Tabelle am ganzen Block", () => {
      expect(toParagraphs(block("Soll 10 20 30", "Holz 5", "Mieten"))).toEqual([
        "[Tabelle im Original]"
      ]);
    });
  });

  test("fasst leere Vordrucke zusammen, aber keine Beschlüsse", () => {
    const decision = "Lampen des Herstellers ………… Typ ……… sind zu installieren.";

    expect(
      replaceTables([
        "SPD-Fraktion: 1. Stellvertreter:………… 2. Stellvertreter:…………..",
        "…..-Fraktion ………...",
        decision
      ])
    ).toEqual(["[Leere Felder im Original]", decision]);
  });

  test("nimmt die Adresse aus den gespeicherten Sitzungen", () => {
    const meetings = [
      { date: "2026-11-26", committee: "council", agendaUrl: SOURCE }
    ];

    expect(parseAgenda(pages, undefined, meetings).sourceUrl).toBe(SOURCE);
    expect(parseAgenda(pages, undefined, []).sourceUrl).toBeNull();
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

  test("trennt Striche ohne Abstand als Listenpunkte", () => {
    const lines = page("Es gelten:", "-Erwachsene 5 €", "-Kinder 3 €");

    expect(toParagraphs(lines)).toEqual([
      "Es gelten:",
      "– Erwachsene 5 €",
      "– Kinder 3 €"
    ]);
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
      parseAgenda([page("Gremium: Bürgerversammlung")], SOURCE)
    ).toThrow("bekannten Gremiums");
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

describe("Private Angaben", () => {
  test("liest mehrere Angaben zum Entfernen mit ihrem Ersatztext", () => {
    expect(
      removalsFrom([
        "a.pdf",
        "--remove-name", "Erika Muster",
        "--remove-address", "Musterweg 1",
        "--remove-address", "Musterweg 2"
      ])
    ).toEqual([
      ["Musterweg 1", "[Anschrift im Original]"],
      ["Musterweg 2", "[Anschrift im Original]"],
      ["Erika Muster", "[Name im Original]"]
    ]);
    expect(removalsFrom(["a.pdf"])).toEqual([]);
  });

  test("findet mögliche Anschriften", () => {
    expect(
      possibleAddresses('"Antrag, Musterweg 1, 12345 Musterstadt"')
    ).toEqual(["Antrag, Musterweg 1, 12345 Musterstadt"]);
    expect(possibleAddresses('"Kosten von 12345 Euro"')).toHaveLength(1);
    expect(possibleAddresses('"Kosten von 12.345 €"')).toEqual([]);
  });
});
