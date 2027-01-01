# Mitwirken

Vielen Dank für dein Interesse an diesem Projekt.

## Entwicklungsablauf

1. Repository forken oder lokal klonen.
2. Einen thematisch passenden Branch von `next` erstellen.
3. Änderungen lokal umsetzen und prüfen.
4. Pull Request nach `next` erstellen. GitHub schlägt `main` vor, das Ziel also umstellen.
5. Änderungen erst nach erfolgreichen automatisierten Checks mergen.

Auf `next` sammeln sich Änderungen, ohne dass sich die Website ändert.
Veröffentlicht wird nur `main`, siehe [Veröffentlichen](#veröffentlichen).

## Branch-Namen

Für Branches werden folgende Präfixe verwendet:

- `feature/*` für neue Funktionen
- `fix/*` für Fehlerbehebungen
- `docs/*` für Dokumentation
- `refactor/*` für interne Umstrukturierungen
- `test/*` für reine Teständerungen

Beispiele:

```text
feature/monitor-details
fix/mobile-overflow
docs/repository-quality
test/accessibility
```

## Lokale Entwicklung

### Voraussetzungen

Für die lokale Entwicklung werden benötigt:

- Node.js, auch für den lokalen Webserver (die Prüfungen auf GitHub laufen mit Version 22)
- npm
- ein moderner Browser

### Repository installieren

```bash
npm ci
```

`npm ci` installiert die in `package-lock.json` festgelegten Abhängigkeiten reproduzierbar.

### Lokalen Webserver starten

```bash
npm run serve
```

Die Anwendung ist anschließend üblicherweise unter folgender Adresse erreichbar:

```text
http://localhost:8080
```

### Alle Prüfungen ausführen

```bash
npm run test:all
```

Dieser Befehl führt nacheinander aus:

1. Prüfung von HTML, JavaScript und CSS mit HTMLHint, ESLint, TypeScript (nur
   Typprüfung) und Stylelint
2. Validierung der Daten
3. Unit-Tests mit Vitest
4. Browser-Tests mit Playwright

### Einzelne Prüfungen ausführen

HTML, JavaScript und CSS prüfen:

```bash
npm run lint
```

Einzeln geht das mit `npm run lint:html`, `npm run lint:js`,
`npm run lint:types` und `npm run lint:css`.

Daten validieren:

```bash
npm run validate:data
```

Unit-Tests ausführen:

```bash
npm test
```

Unit-Tests im Watch-Modus ausführen:

```bash
npm run test:watch
```

Browser-Tests ausführen:

```bash
npm run test:e2e
```

Browser-Tests mit sichtbarem Browser ausführen:

```bash
npm run test:e2e:headed
```

Playwright im interaktiven UI-Modus starten:

```bash
npm run test:e2e:ui
```

Den zuletzt erzeugten Playwright-Bericht öffnen:

```bash
npm run test:report
```

## Commits

Commit-Nachrichten sollten:

- kurz und verständlich sein,
- vorzugsweise auf Englisch formuliert werden,
- die durchgeführte Änderung beschreiben,
- möglichst nur ein zusammenhängendes Thema enthalten.

Beispiele:

```text
Add person details to monitor area
Fix mobile seatmap overflow
Update contribution guide
Add Playwright report artifacts
```

## Pull Requests

Ein Pull Request sollte:

- ein klar abgegrenztes Thema behandeln,
- eine verständliche Beschreibung enthalten,
- die Motivation der Änderung erklären,
- getestete Ansichten oder Szenarien nennen,
- bei visuellen Änderungen Screenshots enthalten,
- keine Dateien enthalten, die unter [Generierte Dateien](#generierte-dateien) ausgeschlossen sind,
- erfolgreiche automatisierte Checks besitzen.

Pull Requests nach `next` werden mit `Squash and merge` übernommen.

## Veröffentlichen

1. Den Stand von `next` lokal ansehen: `git switch next`, `git pull`, `npm run serve`.
2. Datumsangaben in `data/news.json` und im Changelog prüfen.
3. Einen Sammel-PR von `next` nach `main` öffnen. Er listet die enthaltenen Pull
   Requests auf und nennt mit `Closes #…` die Issues, die er erledigt: GitHub
   schließt sie erst beim Merge nach `main`.
4. Nach Freigabe durch den Maintainer mit `Create a merge commit` übernehmen, nicht
   mit Squash. Sonst kennt `next` den neuen Stand von `main` nicht, und der nächste
   Sammel-PR bekommt Konflikte.
   Online geht der neue Stand, sobald die Tests auf `main` bestanden sind. Schlagen
   sie fehl, bleibt die bisherige Version online.
5. Danach `next` auf denselben Stand bringen:

   ```bash
   git fetch origin
   git push origin origin/main:next
   ```

Eine dringende Korrektur kann direkt von `main` abzweigen und dorthin zurück. Danach
`main` über einen Pull Request mit `Create a merge commit` in `next` übernehmen; ist
`next` leer, genügt Schritt 5.

## Datenänderungen

Das [Datenmodell](docs/data-model.md) beschreibt alle Dateien und Felder.
Bei Änderungen unter `data/` gilt:

- IDs und Platzkennungen bleiben eindeutig.
- Verweise wie `personId` und `factionId` zeigen auf vorhandene Einträge.
- Alle Felder sind vorhanden; leere Texte sind `""`, fehlende Zuordnungen `null`.
- Listenfelder sind Arrays.
- `npm run validate:data` und `npm test` sind erfolgreich.

Ein Eintrag in `data/people.json` besitzt folgende Struktur:

```json
{
  "id": "person-l01",
  "name": "Vorname Nachname",
  "partyId": null,
  "photo": "",
  "profileUrl": "",
  "email": "",
  "phone": ""
}
```

`npm run validate:data` prüft Pflichtfelder, eindeutige Kennungen, Verweise und
die Zuordnung der Mitglieder. Fehler brechen die Prüfung ab; Platzhalternamen erscheinen nur
als Warnung.

## Responsive Änderungen

Bei Änderungen an Layout oder SVG sollten mindestens folgende Ansichten geprüft werden:

```text
320 × 568
375 × 667
390 × 844
768 × 1024
844 × 390
Desktop
```

Dabei ist insbesondere zu prüfen:

- keine horizontale Seitenüberbreite,
- alle Fraktionsbereiche und Funktionsplätze bleiben erreichbar,
- Touch-Ziele funktionieren,
- Texte werden nicht abgeschnitten,
- Hoch- und Querformat bleiben nutzbar.

## Texte

Anrede, Begriffe und Schreibweise von Zahlen stehen in
[docs/writing.md](docs/writing.md).

## Gestaltung

Farben, Schriftgrößen und Rundungen kommen aus `assets/css/tokens.css`. Regeln
und Ausnahmen stehen in [docs/design.md](docs/design.md).

## Barrierefreiheit

Interaktive Änderungen sollen mindestens folgende Anforderungen berücksichtigen:

- vollständige Tastaturbedienung,
- sichtbarer Fokus,
- verständliche ARIA-Beschriftungen,
- ausreichende Farbkontraste,
- keine ausschließlich farbliche Informationsvermittlung,
- Screenreader-kompatible Status- und Detailausgaben.

Die Seite `barrierefreiheit.html` beschreibt Bedienung, bekannte
Einschränkungen und Prüfstand. Sie muss bei relevanten Änderungen zusammen mit
dem Datum am Seitenende aktualisiert werden.

## Generierte Dateien

Folgende Dateien und Verzeichnisse werden nicht eingecheckt:

```text
node_modules/
playwright-report/
test-results/
coverage/
data/build-info.json
data/meetings.json
.DS_Store
```

Diese Einträge müssen in `.gitignore` enthalten sein.

Was `npm run generate:pages` erzeugt, wird dagegen eingecheckt, zum Beispiel die
Seiten in `haushalt/` und `neuigkeiten.xml`. Unit-Tests melden, wenn etwas davon
veraltet ist.

## Issues

Vor größeren Änderungen sollte geprüft werden, ob bereits ein passendes Issue existiert.

Neue Issues sollten:

- das Problem oder Ziel nachvollziehbar beschreiben,
- Akzeptanzkriterien enthalten,
- einem passenden Milestone zugeordnet werden,
- mit passenden Labels versehen werden.

### Fehlende Unterlagen beitragen

Für fehlende Sitzungs- und Haushaltsunterlagen gibt es das Formular
[„Unterlagen beitragen“](https://github.com/alexschnapper/rothenburg-stadtrat/issues/new?template=missing_documents.yml).
Der Footer der Website führt ebenfalls dorthin.

- Nur Beschlusstexte als PDF anhängen, bei allem anderen genügt der Link zum Original.
- Anhänge sind sofort öffentlich. Vorher auf private Angaben prüfen.
- Vor dem Einlesen wird jede Datei mit dem Original verglichen.

## Verhaltenskodex

Für die Zusammenarbeit gilt der in [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) dokumentierte Verhaltenskodex.