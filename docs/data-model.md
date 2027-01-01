# Datenmodell

Dieses Dokument beschreibt die Daten, mit denen die Anwendung arbeitet. Die
Ansicht zeigt **Fraktionsbereiche** und die Mitglieder je Fraktion, aber keine
Sitzplätze einzelner Ratsmitglieder.

Die Architekturentscheidung dazu steht in
[Fraktionsbereiche im Datenmodell](faction-area-data-model.md).

## Überblick

| Datei | Aufgabe |
|-------|---------|
| `municipality.json` | Name, Adressen und Gremien der Kommune |
| `room.json` | Raumgeometrie, ViewBox und Fraktionsbereiche |
| `factions.json` | Namen, Farben und Info-Link der Fraktionen |
| `people.json` | Stammdaten der Personen |
| `council-members.json` | Zuordnung Person ↔ Fraktion, Funktion und Reihenfolge |
| `committee-members.json` | Besetzung der Ausschüsse mit Beschluss als Quelle |
| `council-duties.json` | weitere Aufgaben der Ratsmitglieder mit Beschluss als Quelle |
| `motion-outcomes.json` | Ausgang der Fraktionsanträge, von Hand zugeordnet |
| `officials.json` | Stadtspitze, Verwaltung und Gäste einschließlich Position |
| `ui-texts.json` | Texte und Beschriftungen der Benutzeroberfläche |

## Beziehungen der Datenquellen

```mermaid
classDiagram
    class Room {
        +Metadata metadata
        +ViewBox viewBox
        +FactionArea[] factionAreas
    }

    class FactionArea {
        +String id
        +String factionId
        +Number order
        +Segment[] segments
    }

    class Faction {
        +String id
        +String name
        +String shortName
        +String color
        +String textColor
        +String informationUrl
    }

    class Person {
        +String id
        +String name
        +String|null partyId
        +String photo
        +String profileUrl
        +String email
        +String phone
    }

    class CouncilMember {
        +String id
        +String personId
        +String|null factionId
        +String office
        +String[] roles
        +Number sortOrder
    }

    class Official {
        +String id
        +String seat
        +String|null personId
        +String shortLabel
        +String office
        +String type
        +String[] roles
        +Number x
        +Number y
        +Number radius
    }

    Room *-- FactionArea
    Faction "1" <-- "0..*" FactionArea : factionId
    Faction "0..1" <-- "0..*" CouncilMember : factionId
    Person "1" <-- "0..*" CouncilMember : personId
    Person "0..1" <-- "0..*" Official : personId
```

## municipality.json

Angaben zur Kommune, die Skripte über `scripts/municipality.mjs` lesen. Wer das
Projekt übernimmt oder umzieht, ändert sie hier.

| Feld | Bedeutung |
|------|-----------|
| `name` | Name ohne Zusatz, für die Vorschau beim Teilen |
| `officialName` | Name, wie er im Haushaltsplan auf jeder Tabelle steht |
| `siteUrl` | Adresse der Website, mit `/` am Ende |
| `repositoryUrl` | Adresse des Repositorys, ohne `/` am Ende |
| `councilSystemUrl` | Ratsinformationssystem, mit `/` am Ende; andere Quellen lehnt der Import ab |
| `calendarUrl` | öffentlicher Kalender (iCal) |
| `budgetDocumentUrls` | direkte Adressen einzelner Haushalts-PDFs, nach Jahr |
| `committees` | Gremien mit Kürzel (`id`) und Stichwörtern |

- `words` erkennt ein Gremium am ganzen Wort, `prefixes` am Wortanfang, auch
  nach „Ausschuss für“. Das erste passende Gremium gilt.
- `council` ist immer das Hauptorgan, zum Beispiel Stadtrat oder Gemeinderat.
- Kürzel stehen in Dateinamen und Links und dürfen sich nicht mehr ändern. Die
  Anzeigenamen stehen in `committees` in `ui-texts.json`.

Nicht enthalten sind Texte auf den Seiten, `package.json`, die Formulare in
`.github/`, die Adresse des Quiz mit ihrem QR-Code, der Kartenausschnitt und die
Liste der Einrichtungen im Haushalt.

## room.json

`room.json` beschreibt ausschließlich die räumliche Konfiguration. Personen
und politische Stammdaten werden hier nicht gespeichert.

### Metadaten und ViewBox

`schemaVersion: 2` kennzeichnet das Format mit Fraktionsbereichen. Die ViewBox
definiert das Koordinatensystem der SVG-Darstellung.

```json
{
  "metadata": {
    "id": "rothenburg-grosser-sitzungssaal",
    "name": "Großer Sitzungssaal",
    "version": 1,
    "schemaVersion": 2
  },
  "viewBox": {
    "width": 1040,
    "height": 920
  }
}
```

### Fraktionsbereiche

Jeder Eintrag in `factionAreas` verweist über `factionId` auf eine Fraktion und
besteht aus mindestens einem abgerundeten Segment. `order` legt die
Reihenfolge bei der Tastaturbedienung fest.

```json
{
  "id": "faction-area-csu",
  "factionId": "csu",
  "order": 1,
  "segments": [
    { "x": 151, "y": 177, "width": 68, "height": 310, "radius": 24 }
  ]
}
```

### Noch nicht ausgelagert

Die Tischgeometrie und der zentrale Bildschirm stehen fest in `sitzplan.html`,
die Positionen der Stadtspitze in `officials.json`. Sie sollen später ebenfalls
nach `room.json` verschoben werden.

## factions.json

Beschreibt ausschließlich Fraktionen, keine Personen. Alle Seiten übernehmen die
Reihenfolge der Datei: größte Fraktion zuerst, bei gleich vielen Sitzen nach dem
Alphabet. `npm run validate:data` prüft das.

- Name und Kurzname
- Hintergrund- und Textfarbe
- Link zum Ratsinformationssystem (`informationUrl`)

Die Mitgliederzahl wird aus `council-members.json` abgeleitet.

## people.json

Beschreibt Personen unabhängig von Fraktion und Raum.

| Feld | Typ | Beschreibung |
|---|---|---|
| `id` | String | Eindeutige technische ID |
| `name` | String | Anzeigename |
| `partyId` | String oder null | Optionale Parteizugehörigkeit |
| `photo` | String | Relativer Pfad zum Bild |
| `profileUrl` | String | Öffentliche Profiladresse |
| `email` | String | Öffentliche Kontaktadresse |
| `phone` | String | Öffentliche Telefonnummer |

## council-members.json

Ordnet jede Person höchstens einer Fraktion zu. Die Datei enthält keine Angaben
zum Sitzplatz. Bei Mitgliedern ohne Fraktion ist `factionId` `null`; sie
benötigen einen Platz in `officials.json`, damit sie im Plan erscheinen.

```json
{
  "id": "council-member-person-l04",
  "personId": "person-l04",
  "factionId": "csu",
  "office": "Fraktionsvorsitzender",
  "roles": [
    "Stadtratsmitglied"
  ],
  "sortOrder": 1
}
```

- `office` erscheint in der Mitgliederliste unter dem Namen.
- `sortOrder` legt die Reihenfolge innerhalb der Fraktion fest: zuerst der
  Vorsitz, danach alphabetisch nach Nachnamen.
- Kennungen wie `person-l04` stammen aus dem früheren Sitzmodell und haben
  keine räumliche Bedeutung mehr.

## committee-members.json

Besetzung der Ausschüsse in einer Wahlperiode, von Hand aus einem Beschluss.

| Feld | Bedeutung |
|---|---|
| `term` | Wahlperiode |
| `meeting`, `item` | Sitzung und Punkt des Beschlusses |
| `chairItem` | Punkt, der den Vorsitz im Rechnungsprüfungsausschuss regelt |
| `composition` | Zahl der Frauen und Männer im Stadtrat, nach den Bezeichnungen im Beschluss |
| `committees[].id` | Kürzel aus `municipality.json` |
| `committees[].name`, `fullName` | Kurzname und voller Name, `""` ohne vollen Namen |
| `committees[].members` | Personen in der Reihenfolge des Beschlusses |
| `committees[].deputies` | je Fraktion erste und zweite Vertretung |
| `committees[].chair`, `deputyChair` | nur, wenn ein Beschluss den Vorsitz nennt |

## council-duties.json

Aufgaben außerhalb der Ausschüsse, von Hand aus den Beschlüssen: Verbände,
Aufsichtsrat, Pflegschaften, Beiräte und Stellvertretung. Nur Ratsmitglieder,
keine anderen genannten Personen.

| Feld | Bedeutung |
|---|---|
| `duties[].id`, `name` | Kennung (auch Sprungziel `#aufgabe-<id>`) und Name |
| `duties[].meeting`, `item` | Sitzung und Punkt des Beschlusses |
| `duties[].ordered` | `true`, wenn der Beschluss eine Reihenfolge festlegt |
| `duties[].withLordMayor` | `true`, wenn der Beschluss auch den Oberbürgermeister nennt |
| `duties[].entryPrefix` | Wort vor `label` in der Karte der Person, sonst `""` |
| `duties[].note` | Hinweis zur Aufgabe, sonst `""` |
| `duties[].entries[]` | `label` (Bereich oder Beirat, sonst `""`), `personId` und `deputies` |
| `missing[]` | Bestellungen, deren Beschlusstext noch fehlt: `name`, `meeting`, `item` |

## officials.json

Beschreibt die Plätze der Stadtspitze, der Verwaltung und der Gäste.

| Feld | Typ | Beschreibung |
|---|---|---|
| `id` | String | Eindeutige technische ID |
| `seat` | String | Eindeutige Platzkennung |
| `personId` | String oder null | Verweis auf `people.json` |
| `shortLabel` | String | Kürzel im Sitzplan |
| `office` | String | Amt oder Funktion, wie in den Beschlüssen des Stadtrats |
| `type` | String | `administration`, `mayor`, `lord-mayor` oder `guest` |
| `roles` | Array | Weitere Rollen |
| `x`, `y` | Number | SVG-Position |
| `radius` | Number | Radius des sichtbaren Kreises |

## meetings.json

Künftige Sitzungen, erzeugt von `scripts/update-meetings.mjs` aus dem
iCal-Kalender der Stadt. Die Datei wird nicht von Hand gepflegt und nicht
versioniert. Fehlt sie, steht auf der Seite ein Hinweis.

```json
{
  "updatedAt": "2026-12-28T03:17:00.000Z",
  "previousCouncil": "2026-12-17T18:00:00.000Z",
  "pastMeetings": [
    { "date": "2026-12-17", "committee": "council", "title": "Stadtrat", "agendaUrl": "https://ratsinfo.rothenburg.de/tops/?__=…" }
  ],
  "meetings": [
    {
      "id": "2027012788",
      "type": "council",
      "committee": "council",
      "title": "Stadtrat",
      "start": "2027-01-28T18:00:00.000Z",
      "end": "2027-01-28T21:00:00.000Z",
      "location": "Rathaus, 91541 Rothenburg ob der Tauber, Sitzungssaal",
      "agendaUrl": "https://ratsinfo.rothenburg.de/tops/?__=…"
    }
  ]
}
```

`type` ist `council` für den Stadtrat und sonst `other`. `committee` ist das
Kürzel aus `municipality.json` oder `null` bei anderen Gremien. Zeiten stehen in UTC,
die Anzeige rechnet sie in `Europe/Berlin` um. `agendaUrl` kann `null` sein.

`previousCouncil` ist der Beginn der letzten Stadtratssitzung oder `null`. Damit
erkennt die Seite, ob die Tagesordnung zur letzten Sitzung gehört.

`pastMeetings` enthält alle vergangenen Sitzungen von Stadtrat und Ausschüssen im
Kalender, im selben Format wie `past-meetings.json`. Bürgerversammlungen und der
Schulverband gehören nicht dazu.

## meeting-counts.json

Zahl der Tagesordnungspunkte (`items`) und der Punkte mit Beschlusstext
(`resolutions`) je Sitzung. `npm run generate:pages` erzeugt die Datei aus den
Tagesordnungen und Beschlüssen. Reine Überschriften zählen nicht mit.

## past-meetings.json

Vergangene Sitzungen mit `date`, `committee`, `title` und `agendaUrl` (oder `null`).
`committee` ist ein Kürzel aus `municipality.json`: `council` für den
Stadtrat, sonst zum Beispiel `bau` oder `ferien`. Die Namen der Ausschüsse wechseln
über die Jahre, das Kürzel bleibt gleich.
Die Datei ist versioniert, damit Termine erhalten bleiben, die im Kalender der
Stadt später fehlen. `npm run update:past-meetings` ergänzt sie. Die Seite
verbindet sie mit `pastMeetings`; bei gleichem Datum und Gremium
gilt der Kalender.

`manual: true` steht bei Sitzungen vor Januar 2025, die nur durch einen Import
bekannt sind. Für ihre Jahre fehlt eine vollständige Terminliste, deshalb nennt
die Seite dort keine Gesamtzahl.

## agendas/

`index.json` listet die Namen aller vorhandenen Tagesordnungen. Der Import
erzeugt sie, `validate:data` vergleicht sie mit den Dateien im Ordner. Jede
Sitzung steht in einer eigenen Datei: beim Stadtrat `2026-11-26.json`, bei
Ausschüssen mit Kürzel wie `2026-09-28-bau.json`.

Eine Tagesordnung wird erzeugt von `scripts/import-agenda.mjs` aus
dem Sitzungspaket und ist versioniert.

```json
{
  "meeting": { "committee": "council", "date": "2026-11-26", "time": "19:00", "location": "Rathaus, Sitzungssaal" },
  "exportedAt": "2026-11-20",
  "sourceUrl": "https://ratsinfo.rothenburg.de/tops/?__=…",
  "items": [
    {
      "number": "11",
      "title": "Christbaumsammlung - kostenloser Abholservice",
      "reference": "VL-257/2026",
      "proposal": {
        "kind": "Beschlussvorlage",
        "department": "Tiefbau Verwaltung",
        "background": ["…"],
        "costs": ["…"],
        "decision": ["…"]
      }
    }
  ]
}
```

Jeder Listeneintrag ist ein Absatz im Originaltext. `decision` ist der Vorschlag
der Verwaltung, nicht das Ergebnis. Punkte ohne Vorlage haben `proposal: null`.

## agenda-tags.json

Schlagwörter je Sitzung und Punktnummer. Dieses Projekt vergibt sie von Hand, sie
sind keine Angabe der Stadt und stehen deshalb getrennt von `agendas/`.

```json
{
  "2026-11-26": {
    "2": ["verwaltung", "finanzen"]
  }
}
```

Erlaubt sind ein bis zwei Kürzel aus `scripts/tags.mjs`, das wichtigste zuerst.
Punkte mit Vorlagennummer brauchen mindestens eines. Die Anzeigenamen stehen in
`tags` in `ui-texts.json`.

## faction-motions.json

Tagesordnungspunkte, bei denen das Original ausdrücklich einen Antrag einer
Fraktion nennt, je Sitzung und Punktnummer. Von Hand erfasst.

```json
{
  "2026-02-26": {
    "6": ["ur"]
  }
}
```

Die Kürzel stammen aus `factions.json`. Nennt ein Titel einen Antrag einer
Fraktion, meldet `npm run validate:data` einen fehlenden Eintrag. Wie über den Antrag
entschieden wurde, steht in `motion-outcomes.json`.

## motion-outcomes.json

Ausgang der Anträge aus `faction-motions.json`, je Sitzung und Punktnummer. Von
Hand aus dem Beschlusstext zugeordnet.

```json
{
  "2019-11-28": {
    "4": {
      "outcome": "abgelehnt",
      "note": "Die Ja-Stimmen galten dem Vorschlag, den Antrag abzulehnen."
    }
  }
}
```

| `outcome` | Bedeutung |
|---|---|
| `beschlossen` | wie beantragt beschlossen |
| `teilweise` | nur zum Teil oder anders beschlossen |
| `pruefung` | Verwaltung soll prüfen oder planen |
| `verschoben` | vertagt oder abgesetzt |
| `zurueckgezogen` | im Original „zurückgezogen“ |
| `abgelehnt` | im Original „abgelehnt“ |
| `gegenstimmen` | über „Dem Antrag wird zugestimmt“ abgestimmt, mehr Gegen- als Ja-Stimmen, im Original ohne „abgelehnt“ |

`note` erklärt in einem Satz, was beschlossen wurde. Ein Eintrag braucht einen
Beschlusstext, und jedes einzelne Thema mit Beschlusstext braucht einen Eintrag;
`npm run validate:data` prüft beides. Haushaltsberatungen fassen mehrere Anträge
zusammen und bleiben ohne Ausgang.

## quiz-timeline.json

Tagesordnungspunkte für den Zeitstrahl im Quiz, von Hand ausgewählt.

```json
[{ "meeting": "2014-10-23", "item": "7", "title": "Anschaffung einer Marimba für die Städt. Musikschule" }]
```

`title` ist der Wortlaut der Tagesordnung. Nicht aufnehmen: Personennamen,
Privatadressen, Titel mit Jahreszahl und Themen, die in mehreren Jahren auf der
Tagesordnung standen. `validate:data` prüft Wortlaut, Jahreszahl und gleiche
Titel, ähnliche Titel nur die Durchsicht. Nach einem Import deshalb auch die
vorhandenen Einträge prüfen: Ihr Thema kann jetzt in einem weiteren Jahr stehen.

## budget.json

Haushaltszahlen der Stadt, erzeugt von `scripts/import-budget.mjs` aus den
Haushaltsplänen. Die Datei ist versioniert.

```json
{
  "year": 2027,
  "status": "draft",
  "asOf": "2026-12-17",
  "sourceUrl": "https://ratsinfo.rothenburg.de/news",
  "documents": [
    { "year": 2027, "createdAt": "2026-12-17", "page": 37, "financePage": 360, "personnelPage": 81, "url": "https://…" }
  ],
  "keyFigures": [{ "id": "tradeTax", "page": 10, "previous": 12000000, "current": 13000000 }],
  "yearEnds": [{ "year": 2027, "reserves": 1636090, "debt": 22838611, "residents": 11331, "debtPerResident": 2015.59 }],
  "entries": [
    {
      "year": 2027,
      "kind": "draft",
      "figures": { "tradeTax": 13000000, "stateGrants": 0, "districtLevy": 11850000, "personnel": 12000000 },
      "operating": {
        "income": { "total": 49716063, "areas": ["… zehn Beträge"] },
        "expenses": { "total": 49716063, "areas": ["… zehn Beträge"] }
      },
      "capital": { "income": {}, "expenses": {} }
    }
  ]
}
```

- `kind`: `result` (Ergebnis), `plan`, `draft` (Entwurf) oder `forecast`
  (Finanzplanung). Für ein Jahr kann es Entwurf, Plan und Ergebnis geben. Der
  Plan stammt aus der Vorjahresspalte des folgenden Haushalts.
- `figures` enthält Eckwerte des Jahres, bei `forecast` fehlen sie.
- `yearEnds` nennt Rücklage, Schulden und Einwohnerzahl zum 31.12. laut jüngstem Vorbericht.
- `documents[].url` ist `null`, wenn keine direkte Adresse bekannt ist.
- `operating` ist der Verwaltungshaushalt, `capital` der Vermögenshaushalt.
- `areas` enthält die Einzelpläne 0 bis 9 in dieser Reihenfolge, in Euro. Die
  Namen stehen in `assets/js/budget.js`.
- `keyFigures` vergleicht den Plan des Vorjahres mit dem Haushaltsjahr. `page`
  ist die Seite im jüngsten PDF.

## budget-history.json

Haushalte vor 2019, von Hand aus den Sitzungsunterlagen übernommen. Sie stehen
getrennt von `budget.json`, weil es keine Aufteilung nach Aufgabenbereichen gibt.

Fehlende Zahlen sind `null`, die Seite zeigt dafür Platzhalter. Eingetragene
Zahlen erscheinen von selbst. In `haushalt.html` steht der Plan 2019 als Text, weil 2019 schon mit seinem Ergebnis in `budget.json` vorkommt.

| Feld | Beschreibung |
|---|---|
| `plan` | Verwaltungs- und Vermögenshaushalt (`operating`, `capital`) und geplante neue Kredite (`loans`) in Euro, nach der letzten Änderung |
| `tradeTaxRate` | Hebesatz der Gewerbesteuer in Prozent, laut Haushaltssatzung |
| `adopted` | Sitzung und Punkt der Verabschiedung |
| `changes` | spätere Änderungen mit Sitzung, Punkt und Erklärung (`text`) |
| `result` | bereinigtes Ergebnis laut Jahresrechnung mit Sitzung, Punkt und Seite im Sitzungspaket, sonst `null` |
| `debt` | tatsächliche Schulden am 31.12. ohne offene Kreditermächtigungen, sonst `null` |
| `reserves` | allgemeine Rücklage am 31.12., sonst `null` |
| `figures` | Gewerbesteuer (`tradeTax`), Personal (`personnel`), Schlüsselzuweisung (`stateGrants`), Kreisumlage (`districtLevy`, `plan` kann `null` sein) und Investitionen (`investments`) mit `plan`, `result` (oder `null`), Sitzung und PDF-Seite im Sitzungspaket; `null`, wenn nichts belegt ist |
| `areas` | Ergebnis nach Aufgabenbereichen, aufgebaut wie ein Eintrag in `budget.json`, mit Sitzung und PDF-Seite, sonst `null` |

`rounded` steht bei der Gewerbesteuer 2013 (im Original gerundet) und 2017 (im
Original „8.384.0049 €“). Die Ergebnisse 2011 bis 2013 sind Plan plus genannte
Abweichung. `investments` ist die Summe der Gruppen 93 bis 96 und 98 der
Jahresrechnung und nicht ganz gleich abgegrenzt wie das Investitionsprogramm.
Die Kreisumlage ist vor 2018 nicht sicher belegt und fehlt deshalb; für 2018 ist
nur das Ergebnis bekannt.

`plans` enthält Pläne, die in keinem eingelesenen Haushaltsplan stehen, zurzeit
nur 2019 aus dem Nachtragshaushalt 2020 (`source`). Der Aufbau ist wie bei
`entries` in `budget.json`. `addHistoryPlans()` in `budget-common.js` ergänzt sie
im Browser, denn der Import erzeugt `budget.json` jedes Mal neu. Wird der
Haushaltsplan 2020 eingelesen, gilt dessen Plan 2019, und der Eintrag kann weg.
Einrichtungen und einzelne Vorhaben zum Plan 2019 fehlen.

Die Gewerbesteuer 2018 ist wie 2011 bis 2013 Plan plus genannte Abweichung; der
Nachtragshaushalt 2020 bestätigt sie. Der Plan der Schlüsselzuweisung 2018 stammt
aus dem Sitzungspaket vom 26.07.2018 (PDF-Seite 5).

Zwei weitere Fundstellen sind bekannt, aber nicht übernommen:

- Einrichtungen vor 2019: Das Sitzungspaket vom 08.02.2018 (PDF-Seiten 5 und 6)
  nennt für 29 Einrichtungen den Saldo aus Rechnung 2016, Plan 2017 und Entwurf
  2018. `facilities.json` braucht Einnahmen und Ausgaben getrennt, und 2018 ist
  nur der Entwurf.
- Schlüsselzuweisung 2017: Der Halbjahresbericht im Sitzungspaket vom 26.07.2018
  (PDF-Seite 5) nennt 439.660 € für das erste Halbjahr 2017, bei 440.000 € im
  Plan. Ob das der Jahresbetrag ist, steht dort nicht.

Bei der Rücklage passen die Unterlagen der Stadt nicht ganz zusammen: Die
Jahresrechnung 2017 endet mit 592.142,46 €, die von 2018 beginnt mit
544.142,46 €. Ende 2018 nennt die Jahresrechnung 473.253,81 €, der
Nachtragshaushalt 2020 dagegen 477.303 €. Übernommen ist jeweils der Endstand der
Jahresrechnung.

`yearEnds` ergänzt Schulden, Rücklage und Einwohner für 2019 bis 2021:
2019 aus dem Nachtragshaushalt 2020 (Sitzungspaket vom 24.09.2020, PDF-Seiten 28
und 35), 2021 aus dem Vorbericht des Entwurfs 2023 (`budget`). Der Vorbericht 2027
in `budget.json` beginnt erst 2022. Schulden und Rücklage 2020 folgen der
Jahresrechnung 2020 (Sitzungspaket vom 16.12.2021, PDF-Seiten 40 und 43). Der
Entwurf 2022 nennt 22.081.751 € Schulden, 40 € weniger; nur der Betrag der
Jahresrechnung passt zu Anfangsstand, neuen Krediten und Tilgung.

Die Einwohnerzahlen stehen im Vorbericht 2027 (PDF-Seite 29) und gelten für den
31.12. Für 2019 bis 2021, 2023 und 2024 stimmen sie mit dem Bayerischen Landesamt
für Statistik überein (Statistik kommunal 2023, Statistische Berichte A1200C;
geprüft am 31.12.2026). Die Schuldentabelle des Vorberichts verwendet für 2026 und
2027 die Zahlen von 2024 und 2025. Ältere Vorberichte nennen Stände vom 30.06.;
nicht mischen.

Dass die Haushalte 2011 bis 2015 verabschiedet wurden, steht jeweils in der
Jahresrechnung, ab 2016 im Beschlusstext. Die Ergebnisse ab 2012 und der
Nachtrag 2013 stehen nur in PDF-Anlagen, nicht in `data/agendas/`. In der
Jahresrechnung 2014 passt die Plansumme (42.937.739 €) nicht zu ihren Teilen
(zusammen 42.393.739 €); übernommen sind die Teile.

## news.json

Neuigkeiten für alle, die die Seite nutzen, von Hand gepflegt, das Neueste
zuerst. Technische Änderungen stehen nur im Changelog.

| Feld | Beschreibung |
|---|---|
| `date` | Tag, an dem etwas hier dazugekommen ist |
| `area` | `sessions`, `budget`, `seatmap` oder `website` |
| `title`, `text` | Überschrift und ein bis drei kurze Sätze |
| `href` | Seite dieser Website, auch mit `?sitzung=` und Abschnitt |

`npm run generate:pages` erzeugt daraus den RSS-Feed `neuigkeiten.xml`. Datum und
Titel sind dort die Kennung: Ein geänderter Titel erscheint im Feedreader als
neuer Eintrag.

## investments.json

Vorhaben aus dem Investitionsprogramm jedes Haushaltsplans, vom selben Import
erzeugt. Offensichtliche Tippfehler in Namen berichtigt `TYPOS` in
`scripts/budget-investments.mjs`.

```json
{
  "documents": [
    {
      "year": 2027,
      "projects": [
        {
          "id": "7621",
          "name": "Reichsstadthalle",
          "page": 644,
          "spending": [570000, 3722000, 2846420, 420, 420, 420],
          "grants": [233000, 2759698, 2900710, 410000, 0, 0],
          "items": [
            { "type": "spending", "label": "Hochbaumaßnahmen StBauF - Ausführung", "amounts": [128547, 2110000, 1050000, 0, 0, 0] }
          ]
        }
      ]
    }
  ]
}
```

- Die sechs Beträge sind: Ergebnis vor zwei Jahren, Plan des Vorjahres,
  Entwurf und drei Jahre Finanzplanung.
- `id` ist der Unterabschnitt. Er gilt nur innerhalb eines Haushalts, weil die
  Stadt Nummern für andere Vorhaben wiederverwendet.
- `spending` umfasst Käufe, Baumaßnahmen und Zuschüsse an andere.
  Erschließungsbeiträge (Gruppierung 9328) fehlen: Die Stadt zahlt sie an sich
  selbst, sie würden doppelt zählen.
- `items` gibt es nur im jüngsten Haushalt.

## facilities.json

Einnahmen und Ausgaben städtischer Einrichtungen im Verwaltungshaushalt, vom
selben Import erzeugt.

```json
{
  "facilities": [{ "id": "3210", "name": "RothenburgMuseum" }],
  "entries": [
    { "year": 2027, "kind": "draft", "values": { "3210": [75970, 545405] } }
  ]
}
```

- `id` ist der Anfang der Unterabschnitte: `464` fasst 4641 bis 4648 zusammen.
- `values` enthält je Einrichtung Einnahmen und Ausgaben in Euro. Fehlt eine
  Einrichtung in einem älteren Haushalt, fehlt auch ihr Eintrag.
- `entries` hat dieselben Jahre und Arten wie `budget.json`. Beim Import müssen
  alle Unterabschnitte zusammen die Einzelpläne ergeben.
- Die Auswahl folgt der Liste „Öffentliche Einrichtungen“ im Vorbericht 2027.

## ui-texts.json

Enthält die redaktionellen Texte, gegliedert nach Oberflächenbereichen:

- `site` für Navigation und Hinweis in der Fußzeile, eingesetzt von
  `scripts/site-layout.mjs`
- `page` für Seitentitel und Einführung des Sitzplans
- `sessions`, `meetings`, `agenda` und `archive` für die Seite mit den Sitzungen
- `seatmap` für den Sitzplan und seine Bedienung
- `display` für den zentralen Informationsbildschirm
- `details` für den Informationsbereich
- `categories` für Bezeichnungen der Official-Typen
- `legend` für die Knöpfe unter dem Plan
- `audience` für den öffentlichen Gästebereich
- `explanation` für die Hinweise unter dem Plan
- `footer` für Version, Build und Repository-Link
- `errors` für Fehlermeldungen

Beispiel:

```json
{
  "display": {
    "defaultHint": "Bitte einen Fraktionsbereich auswählen",
    "mobileSelectionHint": "Details unten ↓"
  }
}
```

Raumpositionen, Farben und Personendaten gehören in ihre jeweiligen
Datenquellen. Mehrsprachigkeit ist derzeit nicht vorgesehen.

## Konventionen

- Leere Texte werden als `""` gespeichert.
- Nicht vorhandene Zuordnungen werden als `null` gespeichert.
- Listen sind immer Arrays.
- IDs und Platzkennungen müssen eindeutig sein.
