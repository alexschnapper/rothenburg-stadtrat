# Gestaltung

Gemeinsame Werte stehen als CSS-Variablen in `assets/css/tokens.css`. Jede
Seite lädt diese Datei vor den anderen CSS-Dateien.

## Regeln

- **Farben:** für Text, Flächen und Rahmen immer eine Variable verwenden, zum
  Beispiel `var(--ink)` oder `var(--surface)`. Fehlt eine, zuerst prüfen, ob
  eine vorhandene passt. Bei `color` und Rahmen prüft das `npm run lint:css`.
- **Schriftgrößen:** `--text-xs` bis `--text-3xl`. Sie sind in `rem` angegeben
  und folgen deshalb der Schriftgröße, die im Browser eingestellt ist.
- **Rundungen:** `--radius-sm` für Eingabefelder, `--radius-md` für Hinweise und
  Schaltflächen im Raster, `--radius-lg` für Karten, `--radius-xl` für große
  Flächen und `--radius-pill` für runde Knöpfe und Marken.

## Ausnahmen

- **Zeichnungen:** Saalplan, Monitor und Karte haben eigene Farben, die nur dort
  vorkommen. Ihre Schriftgrößen in `px` beziehen sich auf die Zeichnung und
  nicht auf den Bildschirm.
- **Diagramme:** Linien und Balken haben eigene Farben und kleine Rundungen von
  4 px.
- **Fraktionsfarben** stehen in `data/factions.json`.
- **Überschriften**, die mit der Fensterbreite wachsen, verwenden `clamp()`.

## Noch offen

Einige Schriftgrößen liegen knapp neben der Skala, zum Beispiel `0.9rem` und
`0.95rem` neben `0.9375rem`. Auch drei helle Hintergründe unterscheiden sich
kaum von `--surface-hover`. Sie anzugleichen ändert das Aussehen und kommt
deshalb getrennt, siehe Issue #110.
