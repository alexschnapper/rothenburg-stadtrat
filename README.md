# Stadtrat Rothenburg ob der Tauber

[![Fünf aufgefächerte Karten: Karte, Sitzungen, Mitglieder, Haushalt und Quiz](assets/images/share-card-2.png)](https://alexschnapper.github.io/rothenburg-stadtrat/)

Wer sitzt im Stadtrat, worüber wird beraten und wo geht das Geld hin? Mitglieder,
Sitzungen, Beschlüsse und Haushalt zum Stöbern und Durchsuchen, ohne erst
PDF-Pakete zu öffnen.

**[Zur Website](https://alexschnapper.github.io/rothenburg-stadtrat/)**

[![Tests](https://github.com/alexschnapper/rothenburg-stadtrat/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/alexschnapper/rothenburg-stadtrat/actions/workflows/tests.yml)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-online-success)](https://alexschnapper.github.io/rothenburg-stadtrat/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Playwright](https://img.shields.io/badge/Tested%20with-Playwright-45ba4b)
![Vitest](https://img.shields.io/badge/Unit%20tests-Vitest-6e9f18)

> [!NOTE]
> Freiwilliges Civic-Tech-Projekt in aktiver Entwicklung, kein offizielles Angebot
> der Stadt. Maßgeblich sind immer die Originale im
> [Ratsinformationssystem](https://ratsinfo.rothenburg.de/).
>
> Grundlage sind öffentlich zugängliche Unterlagen, die heruntergeladen, eingelesen
> und für die Ansicht aufbereitet werden. Je nach Stand und Format einzelner
> Dokumente kann es Lücken oder Abweichungen geben. Alle Angaben ohne Gewähr.

## Was die Seite zeigt

[![Übersicht mit Neuigkeiten, nächster Sitzung, Sitzverteilung und Haushalt](docs/images/readme-overview.png)](https://alexschnapper.github.io/rothenburg-stadtrat/)

Die [Übersicht](https://alexschnapper.github.io/rothenburg-stadtrat/) ist der Einstieg. Von dort geht es in die Bereiche:

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://alexschnapper.github.io/rothenburg-stadtrat/stadtrat.html"><img src="docs/images/readme-council.png" alt="Seite Stadtrat: Stadtspitze, Sitzverteilung als Fächer und die fünf Ausschüsse"></a>
      <br><strong><a href="https://alexschnapper.github.io/rothenburg-stadtrat/stadtrat.html">Stadtrat</a></strong><br>
      Alle Mitglieder mit Fraktion, Ausschüssen und weiteren Aufgaben, mit Link zum Beschluss
    </td>
    <td width="50%" valign="top">
      <a href="https://alexschnapper.github.io/rothenburg-stadtrat/sitzungen.html"><img src="docs/images/readme-sessions.png" alt="Suche nach Spielplatz mit Filtern und 23 Treffern"></a>
      <br><strong><a href="https://alexschnapper.github.io/rothenburg-stadtrat/sitzungen.html">Sitzungen</a></strong><br>
      Nächste Sitzung, Tagesordnungen, Beschlüsse und eine Suche über alles
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://alexschnapper.github.io/rothenburg-stadtrat/haushalt.html"><img src="docs/images/readme-budget.png" alt="Seite Haushalt: Stand des Entwurfs 2027 und Karten für jedes Haushaltsjahr"></a>
      <br><strong><a href="https://alexschnapper.github.io/rothenburg-stadtrat/haushalt.html">Haushalt</a></strong><br>
      Einnahmen, Ausgaben und Schulden ab 2011, mit eigener Seite für jedes Jahr
    </td>
    <td width="50%" valign="top">
      <a href="https://alexschnapper.github.io/rothenburg-stadtrat/vorhabenkarte.html"><img src="docs/images/readme-project-map.png" alt="Karte mit Piktogrammen für die Orte, daneben Ausgaben und Vorhaben eines Orts"></a>
      <br><strong><a href="https://alexschnapper.github.io/rothenburg-stadtrat/vorhabenkarte.html">Karte der Vorhaben</a></strong><br>
      Wo die Stadt von 2027 bis 2030 investieren will, als Karte und Liste
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://alexschnapper.github.io/rothenburg-stadtrat/sitzplan.html"><img src="docs/images/readme-seatmap.png" alt="Plan des Sitzungssaals mit Fraktionsbereichen, daneben Angaben zum Oberbürgermeister"></a>
      <br><strong><a href="https://alexschnapper.github.io/rothenburg-stadtrat/sitzplan.html">Sitzplan</a></strong><br>
      Wo Fraktionen, Stadtspitze, Verwaltung und Gäste im Saal sitzen
    </td>
    <td width="50%" valign="top">
      <a href="https://alexschnapper.github.io/rothenburg-stadtrat/quiz.html"><img src="docs/images/readme-quiz.png" alt="Auswahl der Quizspiele: Wo liegt das, Zeitstrahl, Schätzrunde und gemischt"></a>
      <br><strong><a href="https://alexschnapper.github.io/rothenburg-stadtrat/quiz.html">Quiz</a></strong><br>
      Drei Spiele zu Orten, Tagesordnungen und Beträgen
    </td>
  </tr>
</table>

Dazu kommen die [Neuigkeiten](https://alexschnapper.github.io/rothenburg-stadtrat/neuigkeiten.html), auch als RSS-Feed. Die Website
zeigt den aktuellen Stand von `main`, die Bilder sind vom 01.01.2027.
Kartendaten in den Bildern: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende, ODbL.

### Auf dem Smartphone

<p>
  <img src="docs/images/readme-mobile-council.png" width="32%" alt="Sitzverteilung als Fächer und Ausschüsse auf dem Smartphone">
  <img src="docs/images/readme-mobile-budget.png" width="32%" alt="Ausgaben nach Aufgabenbereichen als Balken auf dem Smartphone">
  <img src="docs/images/readme-mobile-project-map.png" width="32%" alt="Karte der Vorhaben auf dem Smartphone">
</p>

## Ziel des Projekts

Wer sitzt im Gremium, was steht auf der Tagesordnung und wo geht das Geld hin?
Dieses Projekt macht öffentliche Infos aus dem Stadtrat schneller auffindbar und
durchsuchbar, ohne dass man erst PDF-Pakete herunterladen und öffnen muss. Es soll
zum Stöbern einladen, ohne Vorwissen, auch auf dem Smartphone und mit Hilfsmitteln.

Rothenburg ob der Tauber ist das erste Beispiel. Langfristig sollen auch andere
Kommunen die Bausteine nutzen können.

## Mensch und KI

Idee, Konzept und Überlegungen stammen von Alexander Schnapper, einem Menschen.
Bei der Umsetzung hilft KI: [Claude Code](https://claude.com/claude-code) schreibt
einen großen Teil von Code, Tests und Texten. Was gebaut und veröffentlicht wird,
entscheidet der Mensch.

Wie viel die KI dafür verarbeitet, misst man in Tokens, das sind kurze Textstücke.

<!-- token-usage:start -->
Gezählt vom 28.12.2026 bis 02.01.2027:

| Monat | Geschrieben | Neu gelesen | Erneut gelesen | Kosten ohne Abo, etwa |
|-------|------------:|------------:|---------------:|----------------------:|
| 12/2026 | 3,04 Mio. | 14,07 Mio. | 415,86 Mio. | 241 $ |
| 01/2027 | 0,59 Mio. | 3,40 Mio. | 101,83 Mio. | 59 $ |
| **Gesamt** | 3,63 Mio. | 17,47 Mio. | 517,69 Mio. | 300 $ |
<!-- token-usage:end -->

- **Geschrieben** ist alles, was die KI ausgibt: Code, Texte und Zwischenschritte.
- **Erneut gelesen** ist der größte Teil: Bei jedem Schritt liest die KI den
  bisherigen Verlauf noch einmal. Das kostet je Token nur einen Bruchteil.
- **Kosten ohne Abo** sind eine Schätzung in US-Dollar nach den
  [Listenpreisen von Anthropic](https://platform.claude.com/docs/en/about-claude/pricing),
  ohne Steuern. Gebaut wurde das Projekt mit einem Pro-Abo.
- **Nicht enthalten** sind die Zeit vor dem ersten gezählten Tag (das Projekt
  begann im August 2026), andere Computer und Gespräche außerhalb von Claude Code.

Die Zahlen je Tag und Modell stehen in
[docs/token-usage.json](docs/token-usage.json). `npm run count:tokens` zählt auf dem
Computer des Entwicklers weiter und speichert nur Summen, keine Gespräche.

## Funktionen

Ein Klick auf einen Bereich zeigt die Einzelheiten.

<details>
<summary><strong>Stadtrat</strong></summary>

- alle Mitglieder mit Fraktion, Amt, Ausschüssen und Vertretungen, ohne Auswahl sichtbar
- Sitzverteilung als Fächer, dazu die Zahl der Frauen und Männer
- Ausschüsse mit Besetzung, nächster Sitzung, Tagesordnungen und Link zum Beschluss
- weitere Aufgaben in Verbänden, Aufsichtsrat, Pflegschaften und Beiräten mit Link zum Beschluss
- auch ohne JavaScript lesbar, nur die nächsten Termine fehlen dann

</details>

<details>
<summary><strong>Sitzplan</strong></summary>

- interaktiver Plan des Sitzungssaals mit fünf Fraktionsbereichen
- Mitgliederliste je Fraktion mit Link zum Ratsinformationssystem
- Plätze für Stadtspitze, Verwaltung und geladene Gäste, dazu der öffentliche Gästebereich entlang der Wand
- Auswahl im Plan oder über große Knöpfe darunter
- Details auf dem Desktop neben dem Plan, auf Tablet und Smartphone darunter

Die Ansicht zeigt Fraktionsbereiche statt einzelner Personensitze. Die
Mitgliederliste sagt nichts über den genauen Sitzplatz aus.

</details>

<details>
<summary><strong>Sitzungen</strong></summary>

- nächste Stadtratssitzung mit Countdown, zweimal pro Woche aus dem Kalender der Stadt
- Tagesordnung mit Beschlussvorschlägen, Kosten und Sachverhalt zum Aufklappen
- gefasste Beschlüsse und Abstimmungsergebnisse, soweit der Beschlusstext eingepflegt ist
- Suche über alle eingepflegten Tagesordnungen und Beschlüsse, einzugrenzen nach Schlagwort, Fraktionsantrag, Ergebnis (Gegenstimmen, anders als vorgeschlagen), Gremium und Jahr
- vergangene Sitzungen als Monatskalender mit Liste, mit einem Klick nach Gremien gefiltert
- Themen im Stadtrat: Zahl der Tagesordnungspunkte je Schlagwort und Jahr als Balken, Ring oder Wort-Wolke, ohne Ausschüsse

Die Beschlussvorschläge stammen von der Verwaltung. Beschluss und Ergebnis der
Abstimmung stehen daneben, soweit ein Beschlusstext vorliegt. Bei vielen Punkten
fehlt er noch; die Seite weist dann darauf hin.

</details>

<details>
<summary><strong>Haushalt</strong></summary>

- Startseite mit aktuellem Stand, allen Jahren, einer Liste der Lücken und der Entwicklung über die Jahre: Steuern, Umlage, Personal, Investitionen, Schulden und Rücklage
- Entwicklung, Schulden, Rücklage und Gewerbesteuer wahlweise ab 2011, Lücken sind gekennzeichnet
- ältere Haushalte von 2011 bis 2018 mit Plan, Ergebnis und Beschlüssen
- Einsatz der Stadt pro Person im Jahr und am Tag, geplante und tatsächliche Gewerbesteuer
- Investitionen nach Plan und Ergebnis, für 2020 bis 2025 auch je Vorhaben
- eigene Seiten für die Jahre 2011 bis 2027 mit Entwurf, Plan und Ergebnis, soweit vorhanden; vor 2019 nur Eckwerte und Beschlüsse, 2018 auch das Ergebnis nach Aufgabenbereichen
- dort Aufgabenbereiche, Einrichtungen und größte Investitionen, jeweils mit Verlauf
- beim Haushalt 2027 Zuschüsse bis 2030 nach Geldgeber und Vorhaben
- Investitionen 2027 im Vergleich mit der früheren Planung
- Anteile wahlweise als Balken oder Ring, mit Einzelheiten nach einem Klick
- jedes Diagramm auch als Tabelle
- Karte der Vorhaben: wo die Stadt von 2027 bis 2030 investieren will, auch als Liste

</details>

<details>
<summary><strong>Quiz</strong></summary>

- „Wo liegt das?“: Orte mit geplanten Vorhaben auf der Karte finden
- Zeitstrahl: Tagesordnungspunkte nach Datum ordnen
- Schätzrunde: Beträge aus dem Haushalt schätzen
- allein oder mit zwei bis sechs Teams reihum an einem Gerät
- mit Moderation in großer Schrift für Beamer oder Fernseher
- jede Auflösung mit Link zur Quelle auf dieser Website, auch mit der Tastatur spielbar

</details>

<details>
<summary><strong>Überall</strong></summary>

- Neuigkeiten: was dazugekommen ist, nach Tagen, auch als RSS-Feed
- Bedienung per Maus, Touch und Tastatur
- Semantik für Screenreader, siehe
  [Barrierefreiheit](https://alexschnapper.github.io/rothenburg-stadtrat/barrierefreiheit.html)
- gleiche Navigation auf allen Seiten, auch ohne JavaScript
- automatisierte Tests für Desktop, Android und iPhone, siehe [Tests](#tests)

</details>

## Datenquellen

| Daten | Quelle | Aktualisierung |
|-------|--------|----------------|
| Sitzungstermine | Kalender-Abo der Stadt | automatisch, montags und freitags |
| Tagesordnung | Sitzungspaket (PDF) | von Hand, siehe [Tagesordnung](#tagesordnung) |
| Beschlüsse und Ergebnisse | Beschlusstexte (PDF) | von Hand, siehe [Beschlüsse](#beschlüsse) |
| Haushalt | Haushaltspläne der Stadt (PDF) | von Hand, siehe [Haushalt importieren](#haushalt-importieren) |
| Haushalte vor 2019 | Sitzungsunterlagen der Stadt | von Hand in `data/budget-history.json` |
| Karte und Orte der Vorhaben | [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0 | von Hand, siehe [Karte der Vorhaben](#karte-der-vorhaben) |
| Fraktionen und Personen | öffentliche Angaben | von Hand in `data/` |

## So entstehen die Inhalte

Von den Unterlagen der Stadt bis zur Seite in deinem Browser sind es zwei
Abschnitte. Unter den Diagrammen steht derselbe Ablauf in Worten.

**1. Aus Unterlagen werden Daten**

```mermaid
flowchart TD
    sessions["Sitzungspakete,<br>Beschlusstexte<br>(PDF)"]
    budget["Haushaltspläne<br>(PDF)"]
    osm["Kartendaten von<br>OpenStreetMap"]
    manual["Von Hand gepflegt:<br>Personen, Orte,<br>Schlagwörter"]
    readText["Skript liest nur den<br>öffentlichen Teil"]
    readSums["Skript liest Beträge<br>und prüft Summen"]
    drawMap["Skript vereinfacht<br>die Karte"]
    privacy["Mensch liest nach,<br>entfernt private<br>Angaben"]
    data[("Dateien in data/<br>(JSON)")]

    sessions --> readText --> privacy --> data
    budget --> readSums --> data
    osm --> drawMap --> data
    manual --> data
```

**2. Aus Daten wird die Website**

```mermaid
flowchart TD
    data[("Dateien in data/<br>(JSON)")]
    pages["Skripte erzeugen<br>daraus Seiten"]
    checks{"Automatische<br>Prüfungen<br>bestanden?"}
    fix["Fehler<br>beheben"]
    calendar["Sitzungskalender<br>der Stadt (iCal)"]
    publish["Veröffentlichung<br>auf GitHub Pages"]
    browser["Dein Browser zeigt<br>Listen, Karten<br>und Diagramme"]

    data --> pages --> checks
    data --> checks
    checks -- nein --> fix --> checks
    checks -- ja --> publish
    calendar -- "montags und freitags" --> publish
    publish --> browser
```

Der Ablauf in Worten:

1. **Herunterladen:** Sitzungspakete, Beschlusstexte und Haushaltspläne werden
   von Hand als PDF heruntergeladen. Die PDFs kommen nicht ins Repository und
   nicht auf die Website.
2. **Einlesen:** Skripte in `scripts/` lesen Texte und Beträge aus.
   Nichtöffentliches und Anlagen lassen sie weg. Passt beim Haushalt eine Summe
   nicht zu ihren Teilen, bricht der Import ab.
   Die Grundkarte entsteht vereinfacht aus Daten von OpenStreetMap.
3. **Nachlesen:** Bei Tagesordnungen und Beschlüssen meldet das Skript mögliche
   Anschriften. Namen erkennt es nicht. Deshalb liest ein Mensch die Texte durch
   und ersetzt private Angaben durch einen Hinweis wie „[Name im Original]“.
4. **Ergänzen:** Schlagwörter, Fraktionsanträge, Orte der Vorhaben, Personen und
   Haushalte vor 2019 werden von Hand gepflegt. Alles liegt als lesbare
   JSON-Datei in [`data/`](data/).
5. **Seiten erzeugen:** `npm run generate:pages` schreibt daraus die Seiten der
   Haushaltsjahre, Kopf und Fußzeile, den RSS-Feed und einige Zählungen.
6. **Prüfen:** GitHub prüft jede Änderung automatisch, siehe [Tests](#tests).
   Erst wenn alles bestanden ist, kommt sie in den Sammelzweig `next`. Die
   Website ändert sich dadurch noch nicht.
7. **Veröffentlichen:** Gesammelte Änderungen kommen nach einer Freigabe gemeinsam
   in den Hauptzweig `main`. Danach stellt GitHub die Website bereit. Die
   Sitzungstermine kommen erst hier dazu: Montags und freitags wird der Kalender
   der Stadt abgerufen. Klappt das nicht, bleibt die bisherige Seite online.
   Ohne GitHub stellt `npm run build:site` dieselben Dateien in `_site` zusammen.
8. **Anzeigen:** Dein Browser lädt die Seite und die JSON-Dateien und baut daraus
   Listen, Karten und Diagramme. Auch die Suche läuft nur in deinem Browser.

Von Hand geschehen Herunterladen, Start der Skripte, Nachlesen und Ergänzen;
automatisch laufen Prüfungen, Veröffentlichung und Abruf der Termine.

**Was das Projekt bewusst nicht tut:**

- **Keine Schätzungen für Lücken:** Fehlt eine Angabe, steht das dabei, zum
  Beispiel „noch nicht eingepflegt“.
- **Kein Umschreiben:** Der Wortlaut der Stadt bleibt unverändert. Angepasst
  werden nur Umbrüche, Worttrennungen, Listen und Vordrucke. Wo eine Tabelle
  nicht lesbar ankommt, steht „[Tabelle im Original]“.
- **Kein eigenes Urteil über Abstimmungen:** „Angenommen“ oder „abgelehnt“ steht
  nur da, wenn es im Original steht.
- **Kein automatisches Auslesen des Ratsinformationssystems:** Abgerufen wird nur
  der öffentliche Kalender, den die Stadt als Abo anbietet.

## Projektstatus

- **v0.6.0:** Startseite, Sitzungsarchiv mit Suche, Schlagwörtern und
  Fraktionsanträgen, letzte Version
- **Seitdem:** Seite „Stadtrat“, Karte der Vorhaben, Quiz und ältere Haushalte,
  schon online und noch ohne eigene Versionsnummer
- **Als Nächstes:** fehlende Unterlagen ergänzen
  ([Issue 257](https://github.com/alexschnapper/rothenburg-stadtrat/issues/257))
- **Zurückgestellt:** konfigurierbarer Raum

Den aktuellen Stand zeigen die
[Milestones](https://github.com/alexschnapper/rothenburg-stadtrat/milestones).
Weitere Ausbaustufen stehen in der [Roadmap](ROADMAP.md), alle Änderungen im
[Changelog](CHANGELOG.md).

## Projektstruktur

```text
index.html                  Übersicht mit aktuellen Angaben aus allen Bereichen und Suchfeld
stadtrat.html               Mitglieder, Fraktionen und Ausschüsse, Inhalt automatisch erzeugt
sitzplan.html               Sitzplan mit SVG-Grundgerüst
sitzungen.html              nächster Termin und Tagesordnung
haushalt.html               Haushalt der Stadt in Zahlen und Diagrammen
haushalt/                   Seiten je Haushaltsjahr, automatisch erzeugt
vorhabenkarte.html          Karte und Liste der geplanten Investitionen
quiz.html                   Quiz zu Tagesordnungen, Beträgen und Orten
neuigkeiten.html            Was dazugekommen ist, nach Tagen
neuigkeiten.xml             dasselbe als RSS-Feed, automatisch erzeugt
barrierefreiheit.html       Informationen zur Barrierefreiheit
datenschutz.html            Welche Daten anfallen, Rechte der Betroffenen
assets/
├── images/                 Vorschaubild beim Teilen, Symbole der Bereiche und des Browser-Tabs
├── css/                    tokens.css (Farben, Größen), seatmap.css (gemeinsam), budget.css (Haushalt),
                            ring-chart.css (Ringe), project-map.css (Karte der Vorhaben), quiz.css (Quiz), council.css (Stadtrat)
└── js/                     site.js (gemeinsam), overview.js (Übersicht), council.js (Stadtrat), seatmap*.js (Plan),
                            sessions.js, meetings.js, agenda.js, search.js, archive.js, year-picker.js, topics.js
                            (Sitzungen),
                            budget*.js (Haushalt), ring-chart.js (Ringe für Haushalt und Themen),
                            project-*.js (Karte der Vorhaben), quiz*.js (Quiz), news.js (Neuigkeiten)
data/
├── municipality.json       Name, Adressen und Gremien der Kommune
├── room.json               Raumgeometrie und Fraktionsbereiche
├── factions.json           Fraktionen
├── people.json             Personen
├── council-members.json    Zuordnung von Personen und Fraktionen
├── officials.json          Stadtspitze, Verwaltung und Gäste
├── committee-members.json  Besetzung der Ausschüsse mit Quelle
├── council-duties.json     Weitere Aufgaben der Ratsmitglieder mit Quelle
├── agendas/                Tagesordnungen je Sitzung, aus den Sitzungspaketen erzeugt
├── resolutions/            Beschlüsse und Abstimmungsergebnisse je Sitzung
├── agenda-tags.json        Schlagwörter der Tagesordnungspunkte, von Hand vergeben
├── faction-motions.json    Punkte mit Anträgen der Fraktionen, von Hand erfasst
├── motion-outcomes.json    Ausgang dieser Anträge, von Hand zugeordnet
├── project-links.json      Tagesordnungspunkte zu Vorhaben im Haushalt, von Hand geprüft
├── meeting-counts.json     Zahl der Punkte und Beschlusstexte je Sitzung, erzeugt
├── past-meetings.json      Vergangene Sitzungen von Stadtrat und Ausschüssen aus dem Kalender der Stadt
├── budget.json             Haushaltszahlen, aus den Haushaltsplänen erzeugt
├── place-items.json        Tagesordnungspunkte zu Orten der Vorhabenkarte, automatisch erzeugt
├── budget-history.json     Haushalte vor 2019 aus Sitzungsunterlagen, von Hand
├── investments.json        Investitionen, aus den Haushaltsplänen erzeugt
├── project-places.json     Orte der Vorhaben, von Hand zugeordnet
├── project-map.json        Grundkarte aus OpenStreetMap, erzeugt
├── facilities.json         Einrichtungen, aus den Haushaltsplänen erzeugt
├── quiz-timeline.json      Punkte für den Zeitstrahl im Quiz, von Hand ausgewählt
├── news.json               Neuigkeiten, von Hand
└── ui-texts.json           Texte der Oberfläche
docs/                       Konzepte und Datenmodell
scripts/                    Importe, Datenprüfung, Seitenerzeugung und lokaler Server
tests/                      Unit- und Browser-Tests
```

## Architekturprinzipien

Dieses Projekt folgt einigen einfachen Grundsätzen:

- 📦 Eine Datenquelle pro Information (*Single Source of Truth*)
- 🏷️ Release-Version aus `package.json`, Buildinformationen aus GitHub Actions
- 🧩 Trennung von Daten und Darstellung
- 🏛️ Raumkonfiguration über `room.json`
- 📄 Zahlen und Texte aus öffentlichen Originalen, beim Import geprüft
- 🧪 Automatisierte Tests mit Vitest und Playwright
- ♿ Fokus auf Barrierefreiheit und Wiederverwendbarkeit

## Dokumentation

| Dokument | Inhalt |
|----------|--------|
| [README.md](README.md) | Projektüberblick |
| [ROADMAP.md](ROADMAP.md) | Geplante Entwicklung |
| [CHANGELOG.md](CHANGELOG.md) | Änderungen je Version |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Lokale Entwicklung |
| [docs/data-model.md](docs/data-model.md) | Datenmodell und Architektur |
| [docs/pdf-findings.md](docs/pdf-findings.md) | Erkenntnisse beim Auslesen der PDFs |
| [docs/writing.md](docs/writing.md) | Regeln für Texte |
| [docs/design.md](docs/design.md) | Regeln für die Gestaltung |
| [docs/faction-area-concept.md](docs/faction-area-concept.md) | Konzept der Fraktionsbereiche |
| [docs/faction-area-data-model.md](docs/faction-area-data-model.md) | Architekturentscheidung zu Fraktionsbereichen |
| [docs/build-information.md](docs/build-information.md) | Versions- und Buildinformationen |

## Lokale Entwicklung

```bash
git clone https://github.com/alexschnapper/rothenburg-stadtrat.git

cd rothenburg-stadtrat

npm ci

npm run serve
```

Die Seite ist danach unter <http://localhost:8080> erreichbar. Ein lokaler
Server ist nötig, weil die Daten per `fetch` geladen werden.

Mehr dazu in [CONTRIBUTING.md](CONTRIBUTING.md).

### Navigation und Fußzeile

Kopf und Fußzeile aller Seiten erzeugt `scripts/site-layout.mjs`. Die Texte
stehen in `data/ui-texts.json`, die Version in `package.json`. Nach Änderungen
daran:

```bash
npm run generate:pages
```

Die Bereiche zwischen den Kommentaren „Kopf“ und „Fußzeile“ nicht von Hand
ändern. Ein Unit-Test meldet veraltete Seiten.

Dasselbe Skript erzeugt die Angaben für die Vorschau beim Teilen, zum Beispiel
in WhatsApp, Signal oder Bluesky. Titel und Beschreibung kommen aus der Seite,
das Bild entsteht aus `docs/share-card.html`. Wer das Projekt übernimmt, ändert
in `data/municipality.json` die Adresse und in `scripts/site-layout.mjs` das Bild.

### Sitzungstermine

Die Termine stammen aus dem öffentlichen Kalender-Abo der Stadt. GitHub Actions
ruft es montags und freitags ab und veröffentlicht daraus `data/meetings.json`. Andere
Veröffentlichungen übernehmen diese Datei in der Regel, ohne die Stadt abzufragen.
Die Datei liegt nicht im Repository, lokal fehlt der Terminbereich deshalb zunächst.
Für eine Vorschau:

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

3. Die neue Datei in `data/agendas/` durchlesen. Das Skript meldet mögliche Anschriften. Private
   Angaben lassen sich mit `--remove-address "Straße 1, 12345 Ort"` und
   `--remove-name "Vorname Nachname"` entfernen. Namen findet das Skript nicht selbst.

Übernommen werden nur der öffentliche Teil und die Texte öffentlicher Vorlagen,
keine Anlagen. Das PDF selbst gehört nicht ins Repository.

**Ausschüsse:** Der Import erkennt das Gremium selbst und kennzeichnet die
Sitzung. Die Gremien stehen in `data/municipality.json`, ihre Anzeigenamen in
`committees` in `data/ui-texts.json`. Bauanträge nennen oft Grundstücke, deshalb
dort besonders auf private Angaben achten.

<a id="beschlüsse"></a>

**Beschlüsse:** Nach der Sitzung veröffentlicht die Stadt zu vielen Punkten einen
Beschlusstext. Ist die Tagesordnung eingepflegt, übernimmt dieser Befehl beliebig
viele davon nach `data/resolutions/`:

```bash
npm run import:resolutions -- Beschlusstext_*.pdf
```

Die Zuordnung läuft über die Vorlagennummer. Nichtöffentliches und fremde Gremien
überspringt das Skript und nennt den Grund. Auch hier das Ergebnis auf private
Angaben durchlesen; `--remove-address` und `--remove-name` gibt es ebenso.

**Schlagwörter:** Jeder Punkt mit Vorlagennummer bekommt ein oder zwei Schlagwörter
in `data/agenda-tags.json`. Die Liste steht in `scripts/tags.mjs`.
`npm run validate:data` nennt Punkte ohne Schlagwort. Nach einem erneuten Import
prüfen, ob die Nummern noch passen.

**Fraktionsanträge:** Nennt der Titel oder die Vorlage ausdrücklich einen Antrag
einer Fraktion, um den es in dem Punkt geht, kommt die Fraktion in
`data/faction-motions.json`. Bitten, Personalvorschläge und Anträge einzelner
Ratsmitglieder zählen nicht dazu. Liegt der Beschlusstext vor, kommt der Ausgang in
`data/motion-outcomes.json`, siehe [Datenmodell](docs/data-model.md#motion-outcomesjson).

**Vorhaben im Haushalt:** Nennt ein Punkt eine Haushaltsstelle wie `1.2110.9400`,
kommt das Vorhaben (`2110`) mit dem Haushaltsjahr in `data/project-links.json`.
Prüfen, ob der Text ein anderes Jahr meint, zum Beispiel den Entwurf für das
nächste. Ein leerer Eintrag `{}` heißt: geprüft, gehört zu keinem Vorhaben.
`npm run validate:data` nennt fehlende Punkte. Danach `npm run generate:pages`
ausführen, auch nach neuen Beschlüssen.

Nach jedem Import von Tagesordnungen oder Beschlüssen `npm run generate:pages`
ausführen. Das aktualisiert auch die Zahlen in der Liste der Sitzungen.

**Vergangene Sitzungen nachtragen:** Der Import funktioniert genauso, die Adresse
kann dabei entfallen. Jede Sitzung bekommt eine eigene Datei. Ein erneuter Import
derselben Sitzung überschreibt sie, `--remove-address` und `--remove-name` müssen
dann wieder angegeben werden. `sitzungen.html` zeigt, welche Sitzungen eingepflegt sind und welche fehlen.

`npm run update:past-meetings` übernimmt vergangene Termine aus dem Kalender der
Stadt nach `data/past-meetings.json`. So bleiben sie erhalten, wenn die Stadt
sie dort entfernt. Am besten bei jedem Import mit ausführen.

Was beim Auslesen der PDFs zu beachten ist, steht in
[docs/pdf-findings.md](docs/pdf-findings.md), dazu Tipps für leichter nutzbare PDFs.

### Haushalt importieren

`data/budget.json`, `data/investments.json` und `data/facilities.json` entstehen
aus den Haushaltsplänen der Stadt. Die PDFs werden von Hand aus dem Ratsinformationssystem heruntergeladen und gehören nicht ins
Repository. Beim Import immer alle Jahre ohne Lücke angeben:

```bash
npm run import:budget -- 2021.pdf 2022.pdf … 2027.pdf --source-url "https://ratsinfo.rothenburg.de/news"
```

Das Skript bricht ab, wenn eine Summe nicht zu den Einzelplänen passt. Es erzeugt
auch die Jahresseiten in `haushalt/` und die Jahresauswahl in `haushalt.html`.
Diese Seiten nicht von Hand ändern, sondern die Vorlage in
`scripts/generate-budget-pages.mjs` anpassen und danach
`npm run generate:pages` ausführen. Ein neues
Haushaltsjahr oder der beschlossene Haushalt braucht zusätzlich angepasste Texte:
Stand und Termin oben in `haushalt.html`, dazu `COUNCIL_NOTES` und `YEAR_NOTES` in
`scripts/generate-budget-pages.mjs`.

### Karte der Vorhaben

`data/project-places.json` nennt die Orte mit Koordinaten und Quelle (`osm`) und
ordnet ihnen je Haushalt die Nummern der Vorhaben zu. Nur belegte Orte eintragen:
ohne Beleg bleibt das Vorhaben weg und steht auf der Seite unter „Ohne Ort auf der
Karte“. `note` erklärt, wenn ein Punkt nur ungefähr stimmt. `search` ist das Wort,
mit dem die Seite passende Tagesordnungspunkte findet. Bei einem neuen Haushalt
alle Zuordnungen prüfen, weil Nummern wiederverwendet werden.

Die Grundkarte `data/project-map.json` erzeugt `scripts/generate-project-map.mjs`,
die Aufrufe stehen dort am Anfang. Beide Dateien enthalten Daten von
OpenStreetMap und stehen unter der
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), nicht unter der
MIT-Lizenz.

## Tests

```bash
npx playwright install chromium webkit   # einmalig, lädt die Testbrowser

npm run test:all        # alle Prüfungen nacheinander
npm run lint            # nur HTML, JavaScript und CSS
npm run validate:data   # nur Daten
npm test                # nur Unit-Tests
npm run test:e2e        # nur Browser-Tests
npm run test:report     # letzten Bericht der Browser-Tests öffnen
```

GitHub Actions führt alle Prüfungen bei jedem Pull Request und bei jedem Push
auf `main` und `next` aus. Die Browser-Tests laufen dort in vier Jobs gleichzeitig. Der Job
`tests` fasst alle Ergebnisse zusammen und wird nur grün, wenn alles bestanden
ist. Die Berichte der Browser-Tests gibt es als Artefakte `playwright-report-…`.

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

### Wie viele Tests es gibt

Gerundet, Stand 01.01.2027. Die Befehle zeigen die genaue Zahl:

| Art | Anzahl | Neu ermitteln mit |
|-----|-------:|-------------------|
| Unit-Tests: prüfen Skripte und Daten ohne Browser | rund 370 | `npx vitest list \| wc -l` |
| Browser-Tests: bedienen die Seiten wie ein Mensch | rund 410 | `npx playwright test --list --project=desktop-chromium` |
| Durchläufe der Browser-Tests in drei Projekten | rund 1.240 | `npx playwright test --list` |

Etwa 25 Durchläufe überspringen sich selbst, weil sie auf dem Gerät nicht
sinnvoll sind, zum Beispiel Antippen am Desktop. Manche Tests laufen mit mehreren Werten, etwa für jede Bildschirmbreite; jeder Wert zählt
einzeln.

Dazu kommen zwei Prüfungen ohne feste Anzahl:

- **Linter** (`npm run lint`) finden Fehler in HTML, JavaScript und CSS, zum
  Beispiel einen vertippten Namen im Skript. TypeScript prüft dabei die Typen.
- **Datenprüfung** (`npm run validate:data`) geht die Datendateien durch: Sind
  Pflichtfelder ausgefüllt, IDs eindeutig, Verweise gültig und Summen richtig?

### Wofür die Tests gut sind

Unit-Tests in `tests/unit/`:

| Bereich | Tests | Ein Fehler, den sie verhindern |
|---------|------:|--------------------------------|
| Importe und Kalender | rund 85 | Ein nichtöffentlicher Punkt aus einem Sitzungspaket landet auf der Website (`import-agenda.test.js`) |
| Daten und Quizfragen | rund 90 | Eine Haushaltssumme passt nicht zu ihren Aufgabenbereichen, und die Datenprüfung meldet es nicht (`validate-data.test.js`) |
| Erzeugte Seiten und Zählungen | rund 90 | Daten sind geändert, aber die Seite eines Haushaltsjahres zeigt noch die alten Zahlen (`budget-pages.test.js`) |
| Gestaltung, Texte und Veröffentlichung | rund 45 | Eine neue Seite fehlt nach der Veröffentlichung (`deployment.test.js`) |

Browser-Tests in `tests/e2e/`:

| Bereich | Tests | Ein Fehler, den sie verhindern |
|---------|------:|--------------------------------|
| Sitzplan | rund 90 | Plätze sind auf dem Smartphone zu klein zum Antippen (`seatmap.spec.js`) |
| Sitzungen, Suche und Themen | rund 70 | Kurz nach Mitternacht steht am Sitzungstag noch „Morgen“ (`meetings.spec.js`) |
| Haushalt und Karte der Vorhaben | rund 95 | Ein Ring zeigt andere Beträge als die Balken daneben (`budget-rings.spec.js`) |
| Übersicht, Navigation, Neuigkeiten und Quiz | rund 40 | Ohne JavaScript führt die Navigation nirgendwohin (`navigation.spec.js`) |
| Barrierefreiheit, große Schrift und Sicherheit | rund 50 | Eingeschleuster Code läuft, oder die Seite lädt etwas von fremden Servern (`content-policy.spec.js`) |

Für Barrierefreiheit sucht `accessibility.spec.js` mit
[axe](https://github.com/dequelabs/axe-core) nach Verstößen gegen WCAG 2.2 A und AA.

### Grenzen

- Die Smartphones sind simuliert. WebKit verhält sich ähnlich wie Safari, ist
  aber nicht identisch.
- axe findet nur einen Teil möglicher Barrieren. Echte Screenreader wie VoiceOver
  und TalkBack und echte Geräte lassen sich so nicht prüfen, das geht nur von Hand.
  Den Stand nennt die Seite zur
  [Barrierefreiheit](https://alexschnapper.github.io/rothenburg-stadtrat/barrierefreiheit.html).
- Kein Test vergleicht jeden eingelesenen Text mit dem PDF der Stadt. Geprüft
  werden Aufbau, Verweise und Summen. Maßgeblich bleibt das Original.
- Es gibt keinen automatischen Bildvergleich. Layoutänderungen bitte zusätzlich
  ansehen.

## Einbindung per iFrame

Eingebettet wird die Seite mit dem Sitzplan samt Navigation und Fußzeile.

```html
<iframe
  src="https://alexschnapper.github.io/rothenburg-stadtrat/sitzplan.html"
  width="100%"
  height="900"
  loading="lazy"
></iframe>
```

## Lizenz

[MIT](LICENSE)

Ausnahmen: Die Kartendaten stehen unter der
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) von OpenStreetMap. Die
Piktogramme der Vorhabenkarte (`CATEGORIES` und `PLACE_ICONS` in
`assets/js/project-map-view.js`), die des Quiz (`assets/js/quiz-previews.js`) und
`assets/images/icon-quiz.svg` sind mit Claude Opus 5.6 von Anthropic erzeugt und
frei nach [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.de).
