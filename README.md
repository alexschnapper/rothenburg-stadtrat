# Interaktiver Sitzplan für kommunale Gremien

[![Tests](https://github.com/alexschnapper/rothenburg-stadtrat-sitzplan/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/alexschnapper/rothenburg-stadtrat-sitzplan/actions/workflows/tests.yml)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-online-success)](https://alexschnapper.github.io/rothenburg-stadtrat-sitzplan/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Playwright](https://img.shields.io/badge/Tested%20with-Playwright-45ba4b)
![Vitest](https://img.shields.io/badge/Unit%20tests-Vitest-6e9f18)

Referenzimplementierung für den Stadtrat Rothenburg ob der Tauber.

> [!NOTE]
> Dies ist ein Testprojekt in aktiver Entwicklung. Die
> [Demo auf GitHub Pages](https://alexschnapper.github.io/rothenburg-stadtrat-sitzplan/)
> zeigt den aktuellen Stand von `main`.

## Dokumentation

| Dokument | Inhalt |
|----------|--------|
| [README.md](README.md) | Projektüberblick |
| [ROADMAP.md](ROADMAP.md) | Geplante Entwicklung |
| [CHANGELOG.md](CHANGELOG.md) | Änderungen je Version |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Lokale Entwicklung |
| [docs/data-model.md](docs/data-model.md) | Datenmodell und Architektur |
| [docs/faction-area-concept.md](docs/faction-area-concept.md) | Konzept der Fraktionsbereiche |
| [docs/faction-area-data-model.md](docs/faction-area-data-model.md) | Architekturentscheidung zu Fraktionsbereichen |
| [docs/build-information.md](docs/build-information.md) | Versions- und Buildinformationen |

## Ziel des Projekts

Viele kommunale Sitzpläne werden ausschließlich als PDF oder Bild oder auch gar nicht veröffentlicht.

Dieses Projekt verfolgt das Ziel, eine moderne, interaktive und barrierearme Darstellung zu entwickeln, die langfristig auch für andere Kommunen wiederverwendbar sein kann.

Als Referenz dient der Sitzungssaal des Stadtrats Rothenburg ob der Tauber.

## Funktionen

- interaktiver Plan des Sitzungssaals mit fünf Fraktionsbereichen
- konfigurierbare Plätze für Stadtspitze, Verwaltung und Gäste
- Fraktionsdetails mit Name, Mitgliederliste und Link zum Ratsinformationssystem
- Desktop: Name und Mitgliederzahl im zentralen Monitor, Mitgliederliste im Seitenpanel
- Tablet und Smartphone: vollständige Details unterhalb des Plans
- große Knöpfe für Fraktionen und Stadtspitze unter dem Plan als Alternative zu den Flächen im Plan
- Bedienung per Maus, Touch und Tastatur (Enter, Leertaste, Escape)
- Screenreader-Semantik für Auswahl und Detailaktualisierung
- automatisierte Tests mit Vitest und Playwright
- automatische Veröffentlichung über GitHub Actions

Die Ansicht zeigt Fraktionsbereiche statt einzelner Personensitze. Die
Mitgliederliste sagt nichts über den genauen Sitzplatz aus.

## Projektstatus

- **v0.4.0:** Benutzerfreundlichkeit und Darstellung, aktuelle Version
- **v0.5.0:** konfigurierbarer Raum und Mitgliederlisten, in Arbeit

Den aktuellen Stand zeigen die
[Milestones](https://github.com/alexschnapper/rothenburg-stadtrat-sitzplan/milestones).
Weitere Ausbaustufen stehen in der [Roadmap](ROADMAP.md), alle Änderungen im
[Changelog](CHANGELOG.md).

## Projektstruktur

```text
index.html                  Seite mit SVG-Grundgerüst
barrierefreiheit.html       Informationen zur Barrierefreiheit
assets/
├── css/seatmap.css
└── js/seatmap.js
data/
├── room.json               Raumgeometrie und Fraktionsbereiche
├── factions.json           Fraktionen
├── people.json             Personen
├── council-members.json    Zuordnung von Personen und Fraktionen
├── officials.json          Stadtspitze, Verwaltung und Gäste
└── ui-texts.json           Texte der Oberfläche
docs/                       Konzepte und Datenmodell
scripts/                    Datenprüfung und Buildinformationen
tests/                      Unit- und Browser-Tests
```

## Architekturprinzipien

Dieses Projekt folgt einigen einfachen Grundsätzen:

- 📦 Eine Datenquelle pro Information (*Single Source of Truth*)
- 🏷️ Release-Version aus `package.json`, Buildinformationen aus GitHub Actions
- 🧩 Trennung von Daten und Darstellung
- 🏛️ Raumkonfiguration über `room.json`
- 🧪 Automatisierte Tests mit Vitest und Playwright
- ♿ Fokus auf Barrierefreiheit und Wiederverwendbarkeit

## Lokale Entwicklung

```bash
git clone https://github.com/alexschnapper/rothenburg-stadtrat-sitzplan.git

cd rothenburg-stadtrat-sitzplan

npm ci

npm run serve
```

Die Seite ist danach unter <http://localhost:8080> erreichbar. Ein lokaler
Server ist nötig, weil die Daten per `fetch` geladen werden.

```bash
npm test                          # Unit-Tests
npx playwright install chromium   # einmalig vor den Browser-Tests
npm run test:e2e                  # Browser-Tests
npm run test:all                  # HTML- und Datenprüfung, Unit- und Browser-Tests
```

Mehr dazu in [CONTRIBUTING.md](CONTRIBUTING.md).

## Einbindung per iFrame

```html
<iframe
  src="https://alexschnapper.github.io/rothenburg-stadtrat-sitzplan/"
  width="100%"
  height="900"
  loading="lazy"
></iframe>
```

## Lizenz

[MIT](LICENSE)
