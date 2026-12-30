# Gestaltung

Gemeinsame Werte stehen als CSS-Variablen in `assets/css/tokens.css`. Jede
Seite lädt diese Datei vor den anderen CSS-Dateien.

## Regeln

- **Farben:** für Text, Flächen und Rahmen immer eine Variable verwenden, zum
  Beispiel `var(--ink)` oder `var(--surface)`. Fehlt eine, zuerst prüfen, ob
  eine vorhandene passt.
- **Schriftgrößen:** `--text-xs` bis `--text-3xl`. Sie sind in `rem` angegeben
  und folgen deshalb der Schriftgröße, die im Browser eingestellt ist.
- **Rundungen:** `--radius-sm` für Eingabefelder, `--radius-md` für Hinweise und
  Schaltflächen im Raster, `--radius-lg` für Karten, `--radius-xl` für große
  Flächen und `--radius-pill` für runde Knöpfe und Marken.

`npm run lint:css` meldet feste Farben bei Text, Rahmen und Hintergrund sowie
feste Schriftgrößen in `rem`.

## Ausnahmen

- **Zeichnungen:** Saalplan, Monitor und Karte haben eigene Farben, die nur dort
  vorkommen. Ihre Schriftgrößen in `px` beziehen sich auf die Zeichnung und
  nicht auf den Bildschirm.
- **Symbole:** `assets/images/icon-*.svg` stammen aus dem Vorschaubild
  (`docs/share-card.html`), nur `icon-quiz.svg` ist später im selben Stil mit
  Claude Opus 5.6 erzeugt und frei nach CC0. Sie sind Schmuck neben dem Text und haben ein leeres
  `alt`. `favicon.svg` ist eine vereinfachte, gefüllte Fassung, damit sie im
  Browser-Tab erkennbar bleibt; bei Änderungen auch die beiden PNG erneuern.
- **Diagramme:** Linien, Balken und Ringe haben eigene Farben, Balken kleine
  Rundungen von 4 px. Teile eines Rings tragen Nummern, die auch in der Legende
  stehen. Nachbarn müssen sich auch bei Farbfehlsichtigkeit unterscheiden.
- **Fraktionsfarben** stehen in `data/factions.json`.
- **Überschriften**, die mit der Fensterbreite wachsen, verwenden `clamp()`.
