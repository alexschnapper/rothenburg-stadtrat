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
- nächste Stadtratssitzung mit Countdown und Link zur Tagesordnung
- lesbare Tagesordnung mit Beschlussvorschlägen zum Aufklappen
- Bedienung per Maus, Touch und Tastatur (Enter, Leertaste, Escape)
- Screenreader-Semantik für Auswahl und Detailaktualisierung
- automatisierte Tests für Desktop, Android und iPhone, siehe [Tests](#tests)
- automatische Veröffentlichung über GitHub Actions

Die Ansicht zeigt Fraktionsbereiche statt einzelner Personensitze. Die
Mitgliederliste sagt nichts über den genauen Sitzplatz aus.

## Projektstatus

- **v0.4.1:** Mitgliederlisten und bessere Bedienung auf Smartphones, aktuelle Version
- **v0.5.0:** konfigurierbarer Raum, in Arbeit

Den aktuellen Stand zeigen die
[Milestones](https://github.com/alexschnapper/rothenburg-stadtrat-sitzplan/milestones).
Weitere Ausbaustufen stehen in der [Roadmap](ROADMAP.md), alle Änderungen im
[Changelog](CHANGELOG.md).

## Projektstruktur

```text
index.html                  Seite mit SVG-Grundgerüst
haushalt.html               Haushalt der Stadt in Zahlen und Diagrammen
haushalt/                   Seiten je Haushaltsjahr, automatisch erzeugt
barrierefreiheit.html       Informationen zur Barrierefreiheit
assets/
├── css/                    seatmap.css (gemeinsam), budget.css (Haushalt)
└── js/                     seatmap.js (Plan), meetings.js (Termine), agenda.js (Tagesordnung),
                            budget-common.js, budget.js, budget-year.js (Haushalt)
data/
├── room.json               Raumgeometrie und Fraktionsbereiche
├── factions.json           Fraktionen
├── people.json             Personen
├── council-members.json    Zuordnung von Personen und Fraktionen
├── officials.json          Stadtspitze, Verwaltung und Gäste
├── agenda.json             Tagesordnung, aus dem Sitzungspaket erzeugt
├── budget.json             Haushaltszahlen, aus den Haushaltsplänen erzeugt
├── investments.json        Investitionen, aus den Haushaltsplänen erzeugt
├── facilities.json         Einrichtungen, aus den Haushaltsplänen erzeugt
└── ui-texts.json           Texte der Oberfläche
docs/                       Konzepte und Datenmodell
scripts/                    Datenprüfung, Sitzungstermine und Buildinformationen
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

Mehr dazu in [CONTRIBUTING.md](CONTRIBUTING.md).

### Sitzungstermine

Die Termine stammen aus dem öffentlichen Kalender-Abo der Stadt. GitHub Actions
ruft ihn täglich und bei jedem Deployment ab und veröffentlicht daraus
`data/meetings.json`. Die Datei liegt nicht im Repository, lokal fehlt der
Terminbereich deshalb zunächst. Für eine Vorschau:

```bash
npm run update:meetings
```

GitHub schaltet geplante Abrufe in öffentlichen Repositories nach 60 Tagen ohne
Aktivität ab. Sie lassen sich unter **Actions** wieder einschalten.

### Tagesordnung

Die Tagesordnung wird vor jeder Stadtratssitzung von Hand aktualisiert, weil das
Ratsinformationssystem automatische Abrufe dieser Seiten ablehnt:

1. Im Ratsinformationssystem die Sitzung öffnen und „Gesamtes Sitzungspaket“
   als PDF herunterladen.
2. Import starten, die Adresse der Tagesordnung mit angeben:

   ```bash
   npm run import:agenda -- Sitzungspaket.pdf --source-url "https://ratsinfo.rothenburg.de/tops/?__=…"
   ```

3. `data/agenda.json` durchlesen. Das Skript meldet mögliche Anschriften. Private
   Angaben lassen sich mit `--remove-address "Straße 1, 12345 Ort"` entfernen.

Übernommen werden nur der öffentliche Teil und die Texte öffentlicher Vorlagen,
keine Anlagen. Das PDF selbst gehört nicht ins Repository.

### Haushalt

`data/budget.json`, `data/investments.json` und `data/facilities.json` entstehen aus den Haushaltsplänen der Stadt. Die PDFs werden
von Hand aus dem Ratsinformationssystem heruntergeladen und gehören nicht ins
Repository. Beim Import immer alle Jahre ohne Lücke angeben:

```bash
npm run import:budget -- 2021.pdf 2022.pdf … 2027.pdf --source-url "https://ratsinfo.rothenburg.de/news"
```

Das Skript bricht ab, wenn eine Summe nicht zu den Einzelplänen passt. Es erzeugt
auch die Jahresseiten in `haushalt/` und die Jahresauswahl in `haushalt.html`.
Diese Seiten nicht von Hand ändern, sondern die Vorlage in
`scripts/generate-budget-pages.mjs` anpassen und danach
`npm run generate:budget-pages` ausführen. Ein neues
Haushaltsjahr oder der beschlossene Haushalt braucht zusätzlich angepasste Texte
in `haushalt.html` und `assets/js/budget.js`.

## Tests

```bash
npx playwright install chromium webkit   # einmalig, lädt die Testbrowser

npm run test:all        # alle Prüfungen nacheinander
npm run lint:html       # nur HTML
npm run validate:data   # nur Daten
npm test                # nur Unit-Tests
npm run test:e2e        # nur Browser-Tests
npm run test:report     # letzten Bericht der Browser-Tests öffnen
```

GitHub Actions führt alle Prüfungen bei jedem Pull Request und bei jedem Push
auf `main` aus. Den Bericht der Browser-Tests gibt es dort als Artefakt
`playwright-report`.

### Geräte

Jeder Browser-Test läuft in drei Projekten, sofern er dort sinnvoll ist:

| Projekt | Simuliertes Gerät | Browser-Engine |
|---------|-------------------|----------------|
| `desktop-chromium` | Desktop | Chromium |
| `mobile-chromium` | Pixel 7 | Chromium |
| `mobile-webkit` | iPhone 15 | WebKit, die Engine von Safari |

Einzelne Projekte oder Dateien lassen sich gezielt starten:

```bash
npx playwright test --project=mobile-webkit
npx playwright test tests/e2e/touch.spec.js
```

### Was geprüft wird

| Ort | Inhalt |
|-----|--------|
| `scripts/validate-data.mjs` | Pflichtfelder, eindeutige IDs und Verweise in den Daten |
| `tests/unit/` | Daten, UI-Texte, Raumkonfiguration, Kalenderimport und Buildinformationen |
| `tests/e2e/seatmap.spec.js` | Auswahl, Tastatur, Layout in mehreren Breiten, Größe der Tippflächen |
| `tests/e2e/meetings.spec.js` | nächste Sitzung, Countdown, Zeitumstellung und fehlende Termine |
| `tests/e2e/agenda.spec.js` | Tagesordnung vor, am und nach dem Sitzungstag |
| `tests/e2e/budget.spec.js` | Haushaltsübersicht und Jahresseiten, Diagramme und Tabellen |
| `tests/e2e/touch.spec.js` | Antippen, Scrollen zu den Details und zurück (nur Smartphone-Projekte) |
| `tests/e2e/accessibility.spec.js` | automatische Prüfung mit [axe](https://github.com/dequelabs/axe-core) nach WCAG 2.2 A/AA |

### Grenzen

- Die Smartphones sind simuliert. WebKit verhält sich ähnlich wie Safari, ist
  aber nicht identisch.
- axe findet nur einen Teil möglicher Barrieren. Tests mit VoiceOver, TalkBack
  und echten Geräten bleiben nötig
  ([Issue 59](https://github.com/alexschnapper/rothenburg-stadtrat-sitzplan/issues/59)).
- Es gibt keinen automatischen Bildvergleich. Layoutänderungen bitte zusätzlich
  ansehen.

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
