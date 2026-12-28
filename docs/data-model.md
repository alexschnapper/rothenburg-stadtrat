# Datenmodell

Dieses Dokument beschreibt die Daten, mit denen die Anwendung arbeitet. Die
Standardansicht zeigt **Fraktionsbereiche**. Das ältere sitzbasierte Format ist
noch vorhanden, wird aber nicht mehr angezeigt.

Das Zielmodell und die Migrationsschritte stehen in
[Fraktionsbereiche im Datenmodell](faction-area-data-model.md).

## Überblick

| Datei | Aufgabe | Status |
|-------|---------|--------|
| `room.json` | Raumgeometrie, ViewBox und Fraktionsbereiche | aktiv |
| `factions.json` | Namen, Farben, Mitgliederzahl und Info-Link der Fraktionen | aktiv |
| `officials.json` | Stadtspitze, Verwaltung und Gäste einschließlich Position | aktiv |
| `ui-texts.json` | Texte und Beschriftungen der Benutzeroberfläche | aktiv |
| `people.json` | Stammdaten der Personen | geladen; Ratsmitglieder derzeit nicht angezeigt |
| `council-seats.json` | Zuordnung Person ↔ Sitz ↔ Fraktion | geladen; Übergangsformat |
| `persons.json` | früheres Personenformat | Altbestand, wird nicht geladen |

Enthält `room.json` das Feld `factionAreas`, zeichnet die Anwendung die
Fraktionsbereiche. Andernfalls verwendet sie `seatPositions` zusammen mit
`council-seats.json`.

## Beziehungen der Datenquellen

```mermaid
classDiagram
    class Room {
        +Metadata metadata
        +ViewBox viewBox
        +FactionArea[] factionAreas
        +SeatRows seatRows
        +SeatPosition[] seatPositions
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
        +Number seats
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

    class CouncilSeat {
        +String id
        +String seat
        +String personId
        +String factionId
        +String office
        +String[] roles
        +String[] committees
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

    class SeatPosition {
        +String seat
        +Number x
        +Number y
    }

    Room *-- FactionArea
    Room *-- SeatPosition : Übergangsformat
    Faction "1" <-- "0..*" FactionArea : factionId
    Faction "1" <-- "0..*" CouncilSeat : factionId
    Person "1" <-- "0..*" CouncilSeat : personId
    Person "0..1" <-- "0..*" Official : personId
    SeatPosition "1" .. "1" CouncilSeat : gemeinsame Sitzkennung
```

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

### Sitzreihen und Sitzpositionen (Übergangsformat)

`seatRows` und `seatPositions` beschreiben die 24 Einzelsitze der früheren
Ansicht. Die Unit-Tests prüfen diese Daten weiterhin, bis sie entfernt werden.

```json
{
  "seat": "L01",
  "x": 185,
  "y": 190
}
```

### Noch nicht ausgelagert

Die Tischgeometrie und der zentrale Bildschirm stehen fest in `index.html`,
die Positionen der Stadtspitze in `officials.json`. Sie sollen später ebenfalls
nach `room.json` verschoben werden.

## factions.json

Beschreibt ausschließlich Fraktionen, keine Personen:

- Name und Kurzname
- Hintergrund- und Textfarbe
- Mitgliederzahl (`seats`)
- Link zum Ratsinformationssystem (`informationUrl`)
- optional zugehörige Parteien (`partyIds`)

## people.json

Beschreibt Personen unabhängig von Sitz, Fraktion und Raum.

| Feld | Typ | Beschreibung |
|---|---|---|
| `id` | String | Eindeutige technische ID |
| `name` | String | Anzeigename |
| `partyId` | String oder null | Optionale Parteizugehörigkeit |
| `photo` | String | Relativer Pfad zum Bild |
| `profileUrl` | String | Öffentliche Profiladresse |
| `email` | String | Öffentliche Kontaktadresse |
| `phone` | String | Öffentliche Telefonnummer |

## council-seats.json (Übergangsformat)

Ordnet Personen einer Sitzkennung und einer Fraktion zu. Im Zielmodell ersetzt
`council-members.json` diese Datei; sie existiert noch nicht.

```json
{
  "id": "council-seat-l01",
  "seat": "L01",
  "personId": "person-l01",
  "factionId": "csu",
  "office": "",
  "roles": [
    "Stadtratsmitglied"
  ],
  "committees": []
}
```

## officials.json

Beschreibt die Plätze der Stadtspitze, der Verwaltung und der Gäste.

| Feld | Typ | Beschreibung |
|---|---|---|
| `id` | String | Eindeutige technische ID |
| `seat` | String | Eindeutige Platzkennung |
| `personId` | String oder null | Verweis auf `people.json` |
| `shortLabel` | String | Kürzel im Sitzplan |
| `office` | String | Amt oder Funktion |
| `type` | String | `administration`, `mayor`, `lord-mayor` oder `guest` |
| `roles` | Array | Weitere Rollen |
| `x`, `y` | Number | SVG-Position |
| `radius` | Number | Radius des sichtbaren Kreises |

## ui-texts.json

Enthält die redaktionellen Texte, gegliedert nach Oberflächenbereichen:

- `page` für Seitentitel und Einführung
- `seatmap` für den Sitzplan und seine Bedienung
- `display` für den zentralen Informationsbildschirm
- `details` für den Informationsbereich
- `categories` für Bezeichnungen der Official-Typen
- `legend` für die Fraktionslegende
- `audience` für den Besucherbereich
- `explanation` für die Hinweise unter dem Plan
- `footer` für Version, Build und Repository-Link
- `errors` für Fehlermeldungen

Beispiel:

```json
{
  "display": {
    "defaultHint": "Bitte einen Fraktionsbereich auswählen",
    "mobileSelectionHint": "Details unterhalb des Sitzplans"
  }
}
```

Raumpositionen, Farben und Personendaten gehören in ihre jeweiligen
Datenquellen. Mehrsprachigkeit ist derzeit nicht vorgesehen.

## Konventionen

- Leere Texte werden als `""` gespeichert.
- Nicht vorhandene Zuordnungen werden als `null` gespeichert.
- Listen sind immer Arrays.
- IDs, Sitz- und Platzkennungen müssen eindeutig sein.
- Solange das Übergangsformat besteht, müssen die Sitzkennungen in `room.json`
  und `council-seats.json` übereinstimmen.
