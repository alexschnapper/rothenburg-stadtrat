import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import {
  loadData,
  validateData
} from "../../scripts/validate-data.mjs";

function errorsAfter(change) {
  const data = loadData();
  change(data);

  return validateData(data).errors;
}

describe("Datenprüfung", () => {
  test("akzeptiert die aktiven Daten", () => {
    expect(validateData(loadData()).errors).toEqual([]);
  });

  test.each([
    [
      "doppelte Tagesordnungspunkte",
      (data) => { data.agendas["2026-11-26"].items[1].number = "1"; },
      "Punkt 1 ist mehrfach vorhanden"
    ],
    [
      "Adressen der Kommune ohne Schrägstrich am Ende",
      (data) => { data.municipality.siteUrl = "https://example.org/stadtrat"; },
      "siteUrl muss mit https:// beginnen und mit / enden"
    ],
    [
      "Ausschussmitglieder, die nicht im Stadtrat sind",
      (data) => { data.committeeMembers.committees[0].members[0] = "person-x"; },
      'finanz: "person-x" ist nicht im Stadtrat'
    ],
    [
      "doppelte Ausschussmitglieder",
      ({ committeeMembers: { committees: [{ members }] } }) => members.push(members[0]),
      "finanz: Person ist doppelt"
    ],
    [
      "Vertretungen aus einer anderen Fraktion",
      ({ committeeMembers: { committees: [{ deputies }] } }) => {
        [deputies.csu, deputies.spd] = [deputies.spd, deputies.csu];
      },
      "finanz: Vertretung gehört nicht zur Fraktion csu"
    ],
    [
      "Ausschüsse ohne Beschluss",
      (data) => { data.committeeMembers.item = "99"; },
      "Beschluss zu Punkt 99 vom 2026-05-12 gibt es nicht"
    ],
    [
      "eine falsche Zahl von Frauen und Männern",
      (data) => { data.committeeMembers.composition.women += 1; },
      "ergeben nicht die Zahl der Mitglieder"
    ],
    [
      "fehlendes Hauptorgan",
      (data) => data.municipality.committees.shift(),
      'das Gremium "council" fehlt'
    ],
    [
      "Gremien ohne Stichwort",
      (data) => { data.municipality.committees[1].prefixes = []; },
      "Gremium ferien ist unvollständig"
    ],
    [
      "geänderte Titel im Zeitstrahl des Quiz",
      (data) => { data.quizTimeline[0].title += " 2011"; },
      "gibt es mit diesem Titel nicht"
    ],
    [
      "Titel im Zeitstrahl, die in mehreren Jahren vorkommen",
      (data) => {
        const { title } = data.quizTimeline[0];
        data.agendas["2026-11-26"].items[1].title = title;
      },
      "stand in mehreren Jahren auf der Tagesordnung"
    ],
    [
      "Neuigkeiten in falscher Reihenfolge",
      (data) => data.news.reverse(),
      "steht nicht nach Datum sortiert"
    ],
    [
      "Neuigkeiten mit unbekanntem Abschnitt",
      (data) => { data.news[0].href = "haushalt.html#fehlt"; },
      'Abschnitt "fehlt" gibt es nicht'
    ],
    [
      "Neuigkeiten mit fremder Adresse",
      (data) => { data.news[0].href = "https://example.org/"; },
      'Seite "https://example.org/" gibt es nicht'
    ],
    [
      "unvollständige Vorlagen",
      (data) => delete data.agendas["2026-11-26"].items[1].proposal.decision,
      "Vorlage ist unvollständig"
    ],
    [
      "Beschlüsse zu unbekannten Punkten",
      (data) => { data.resolutions["2026-11-26"]["99"] = [{ text: ["x"], result: [] }]; },
      "resolutions/2026-11-26.json: Punkt 99 gibt es nicht"
    ],
    [
      "leere Beschlüsse",
      (data) => { data.resolutions["2026-11-26"]["1"] = []; },
      "Punkt 1 ist unvollständig"
    ],
    [
      "Beschlüsse, die in der Liste fehlen",
      (data) => data.resolutionIndex.pop(),
      "resolutions/index.json passt nicht"
    ],
    [
      "Tagesordnungen, die in der Liste fehlen",
      (data) => data.agendaIndex.pop(),
      "passt nicht zu den Dateien"
    ],
    [
      "Tagesordnungen unter falschem Datum",
      (data) => { data.agendas["2026-11-26"].meeting.date = "2026-11-27"; },
      "passt nicht zum Dateinamen"
    ],
    [
      "Punkte ohne Schlagwort",
      (data) => delete data.agendaTags["2026-11-26"]["2"],
      "2026-11-26: Punkt 2 hat kein Schlagwort"
    ],
    [
      "unbekannte Schlagwörter",
      (data) => { data.agendaTags["2026-11-26"]["2"] = ["kegeln"]; },
      "2026-11-26: Punkt 2 hat ungültige Schlagwörter"
    ],
    [
      "Schlagwörter ohne Punkt",
      (data) => { data.agendaTags["2026-11-26"]["99"] = ["bauen"]; },
      "2026-11-26: Punkt 99 gibt es nicht"
    ],
    [
      "fehlende Fraktionsanträge",
      (data) => delete data.factionMotions["2026-02-26"]["6"],
      "2026-02-26: Punkt 6 nennt einen Antrag"
    ],
    [
      "Anträge unbekannter Fraktionen",
      (data) => { data.factionMotions["2026-02-26"]["6"] = ["kegeln"]; },
      "2026-02-26: Punkt 6 hat ungültige Fraktionen"
    ],
    [
      "Anträge ohne Punkt",
      (data) => { data.factionMotions["2026-02-26"]["99"] = ["csu"]; },
      "2026-02-26: Punkt 99 gibt es nicht"
    ],
    [
      "Anträge mit Beschlusstext, aber ohne Ausgang",
      (data) => delete data.motionOutcomes["2026-02-26"]["6"],
      "2026-02-26: Punkt 6 hat einen Beschlusstext, aber keinen Ausgang"
    ],
    [
      "einen unbekannten Ausgang",
      (data) => { data.motionOutcomes["2026-02-26"]["6"].outcome = "gewonnen"; },
      "2026-02-26: Punkt 6 braucht einen gültigen Ausgang"
    ],
    [
      "fehlende Zuordnung zum Haushalt",
      (data) => delete data.projectLinks.items["2026-01-29"]["9.1"],
      "2026-01-29: Punkt 9.1 nennt die Haushaltsstelle"
    ],
    [
      "unbekannte Vorhaben",
      (data) => { data.projectLinks.items["2026-01-29"]["9.1"] = { 2026: ["9999"] }; },
      "2026-01-29: Punkt 9.1 hat unbekannte Vorhaben"
    ],
    [
      "andere Namen von Vorhaben",
      (data) => { data.projectLinks.projects["2026"]["2110"] = "Kegelbahn"; },
      "Vorhaben 2110 heißt im Haushalt 2026 anders"
    ],
    [
      "unbekannte Gremien",
      (data) => { data.pastMeetings[0].committee = "kegeln"; },
      "2011-01-27 ist unvollständig"
    ],
    [
      "doppelte vergangene Sitzungen",
      (data) => data.pastMeetings.push(data.pastMeetings[0]),
      "2011-01-27 ist mehrfach vorhanden"
    ],
    [
      "falsche Haushaltssummen",
      (data) => { data.budget.entries[0].operating.income.areas[3] += 1; },
      "Summe stimmt nicht"
    ],
    [
      "fehlende Jahreswerte bei Einrichtungen",
      (data) => data.facilities.entries.pop(),
      "Jahreswerte passen nicht"
    ],
    [
      "unbekannte Einrichtungen",
      (data) => {
        data.facilities.entries[0].values["9999"] = [1, 2];
      },
      "2019 (result) ist unvollständig"
    ],
    [
      "falsche Summen bei Investitionen",
      (data) => {
        data.investments.documents.at(-1).projects[0].spending[2] += 1;
      },
      "Summe der Posten stimmt nicht"
    ],
    [
      "fehlende Haushaltsjahre bei Investitionen",
      (data) => data.investments.documents.pop(),
      "Haushaltsjahre passen nicht"
    ],
    [
      "fehlende Eckwerte im Haushalt",
      (data) => delete data.budget.entries[0].figures.personnel,
      "Eckwerte sind unvollständig"
    ],
    [
      "unvollständige Haushaltsjahre",
      (data) => data.budget.entries[0].capital.expenses.areas.pop(),
      "capital.expenses ist unvollständig"
    ],
    [
      "fehlende Felder",
      (data) => delete data.people[0].email,
      "email fehlt"
    ],
    [
      "falsche Typen",
      (data) => { data.councilMembers[0].roles = "Stadtratsmitglied"; },
      "roles hat einen ungültigen Wert"
    ],
    [
      "doppelte IDs",
      (data) => { data.officials[1].id = data.officials[0].id; },
      "ist mehrfach vergeben"
    ],
    [
      "unbekannte Personen",
      (data) => { data.councilMembers[0].personId = "unbekannt"; },
      'unbekannte personId "unbekannt"'
    ],
    [
      "unbekannte Fraktionen in der Raumkonfiguration",
      (data) => { data.room.factionAreas[0].factionId = "unbekannt"; },
      'unbekannte factionId "unbekannt"'
    ],
    [
      "doppelt zugeordnete Personen",
      (data) => {
        data.councilMembers[1].personId = data.councilMembers[0].personId;
      },
      "ist mehrfach zugeordnet"
    ],
    [
      "falsche Reihenfolge der Fraktionen",
      (data) => { data.factions.reverse(); },
      "Reihenfolge nach Sitzen erwartet: csu, spd, frv, gruene, ur"
    ],
    [
      "doppelte Sortierung innerhalb einer Fraktion",
      (data) => { data.councilMembers[1].sortOrder = 1; },
      "sortOrder 1 ist mehrfach vergeben"
    ],
    [
      "fraktionslose Mitglieder ohne Funktionsplatz",
      (data) => { data.councilMembers[0].factionId = null; },
      "ohne Fraktion und ohne Platz in officials.json"
    ],
    [
      "Fraktionen ohne sichtbaren Bereich",
      (data) => { data.room.factionAreas.pop(); },
      "Bereich für Fraktion spd fehlt"
    ],
    [
      "ältere Haushalte ohne Sitzung",
      (data) => { data.budgetHistory.years[0].adopted.item = "99"; },
      "2011: 2011-03-17, Punkt 99 gibt es nicht"
    ],
    [
      "ältere Haushalte ohne Verabschiedung",
      (data) => { data.budgetHistory.years[0].adopted = null; },
      "2011: Plan und Verabschiedung gehören zusammen"
    ],
    [
      "ältere Haushalte mit Lücke",
      (data) => { data.budgetHistory.years.splice(2, 1); },
      "2014: Jahre sind nicht lückenlos sortiert"
    ],
    [
      "ältere Haushalte mit falscher Summe der Bereiche",
      (data) => { data.budgetHistory.plans[0].operating.expenses.areas[0] += 1; },
      "2019 (plan): operating.expenses: Summe stimmt nicht"
    ],
    [
      "Orte außerhalb der Stadt",
      (data) => { data.projectPlaces.places[0].lat = 48; },
      "Koordinaten liegen nicht in Rothenburg"
    ],
    [
      "Orte ohne Quelle",
      (data) => { data.projectPlaces.places[0].osm = []; },
      "Quelle in OpenStreetMap fehlt"
    ],
    [
      "unbekannte Vorhaben und Orte",
      (data) => { data.projectPlaces.projects["2027"]["9999"] = ["nirgendwo"]; },
      "Vorhaben 9999 gibt es nicht"
    ],
    [
      "Orte ohne Vorhaben",
      (data) => { delete data.projectPlaces.projects["2027"]["7621"]; },
      "reichsstadthalle gehört zu keinem Vorhaben"
    ]
  ])("meldet %s", (_description, change, message) => {
    expect(errorsAfter(change).join("\n")).toContain(message);
  });

  test("Mitgliederzahl passt zur Angabe auf der Seite", () => {
    const uiTexts = JSON.parse(
      readFileSync("data/ui-texts.json", "utf8")
    );
    const { councilMembers } = loadData();

    expect(uiTexts.seatmap.summary).toContain(
      `${councilMembers.length} gewählte Stadtratsmitglieder`
    );
  });

  test("meldet Platzhalternamen nur als Warnung", () => {
    const data = loadData();
    data.people[0].name = "Name ergänzen";

    const { errors, warnings } = validateData(data);

    expect(errors).toEqual([]);
    expect(warnings.join("\n")).toContain(data.people[0].id);
  });
});
