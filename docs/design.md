# Gestaltung

Gemeinsame Werte stehen als CSS-Variablen in `assets/css/tokens.css`. Jede
Seite lädt diese Datei vor den anderen CSS-Dateien.

## Regeln

- **Farben:** für Text, Flächen und Rahmen immer eine Variable verwenden, zum
  Beispiel `var(--ink)` oder `var(--surface)`. Fehlt eine, zuerst prüfen, ob
  eine vorhandene passt.
- **Schriftgrößen:** `--text-xs` bis `--text-3xl`. Sie sind in `rem` angegeben
  und folgen deshalb der Schriftgröße, die im Browser eingestellt ist.
- **Überschriften:** Seitentitel wachsen mit der Fensterbreite. Abschnitte (`h2`)
  haben `--text-2xl`, Zwischenüberschriften (`h3`) `--text-lg`, Titel von Karten
  und Hinweisen `--text-xl`, Titel von Diagrammen und Einträgen `--text-base`. Der
  Zeilenabstand ist 1,25, bei unterstrichenen Überschriften 1,4.
- **Umbrüche bei großer Schrift:** Wo mehrere Spalten eng werden, hängt der Wechsel
  mit `@container` an der Breite in `rem`. So greift er auch bei doppelter
  Schriftgröße.
- **Rundungen:** `--radius-sm` für Eingabefelder, `--radius-md` für Hinweise und
  Schaltflächen im Raster, `--radius-lg` für Karten, `--radius-xl` für große
  Flächen und `--radius-pill` für runde Knöpfe und Marken.
- **Abstände:** `--space-1` bis `--space-12` für `margin`, `padding` und `gap`,
  die Zahl mal 4 px. Innenabstand von Karten: `--space-6`, auf dem Smartphone
  `--space-4` an den Seiten, ebenso der Rand der Seite. `--space-4` trennt
  Absätze und Karten im Raster, `--space-6` Abschnitte.
- **Externe Links:** Jeder Link mit `https://` bekommt von selbst den Zusatz „(externer
  Link) ↗“ (`seatmap.css`). Interne Links deshalb immer relativ schreiben. Hat ein
  externer Link ein `aria-label`, gehört „(externer Link)“ auch dort hinein.
- **Schatten:** nur für Flächen, die über anderen liegen (`--shadow-popover`).
  Karten heben sich durch Fläche und Rahmen ab.
- **Verläufe:** nur, wenn sie etwas bedeuten, wie die Schraffur für Planwerte.

`npm run lint:css` meldet feste Farben bei Text, Rahmen und Hintergrund, feste
Schriftgrößen in `rem`, feste Abstände ab 4 px und feste Farben in Schatten.

## Ausnahmen

- **Abstände:** Werte bis 3 px gleichen Linien und Zeichen aus. Werte in `em`
  wachsen mit der Schrift. Andere Einzelwerte brauchen einen Kommentar mit
  Grund, zum Beispiel der Platz für die Achse eines Diagramms.
- **Schatten im Saalplan** zeigen, welcher Platz ausgewählt ist, und bleiben.
- **Zeichnungen:** Saalplan, Monitor und Karte haben eigene Farben, die nur dort
  vorkommen. Ihre Schriftgrößen in `px` beziehen sich auf die Zeichnung und
  nicht auf den Bildschirm.
- **Symbole:** `assets/images/icon-*.svg` stammen aus dem ersten Vorschaubild
  (`share-card-1.png`, bleibt für schon geteilte Links liegen), nur `icon-quiz.svg` ist später im selben Stil mit
  Claude Opus 5.6 erzeugt und frei nach CC0. Sie sind Schmuck neben dem Text und haben ein leeres
  `alt`. `favicon.svg` ist eine vereinfachte, gefüllte Fassung, damit sie im
  Browser-Tab erkennbar bleibt; bei Änderungen auch die beiden PNG erneuern.
- **Piktogramme auf der Seite „Stadtrat“** stehen im Generator der Seite, sind mit
  Claude Opus 5.6 erzeugt und frei nach CC0. Sie sind Schmuck neben dem Namen.
- **Diagramme:** Linien, Balken und Ringe haben eigene Farben, Balken kleine
  Rundungen von 4 px. Teile eines Rings tragen Nummern, die auch in der Legende
  stehen. Nachbarn müssen sich auch bei Farbfehlsichtigkeit unterscheiden.
- **Balken und Ring:** Teile eines Ganzen lassen sich auf den Haushaltsseiten als
  Balken und als Ring anzeigen (`addRingView()`). Unter dem Ring steht,
  was 100 Prozent sind, auch bei einer Auswahl oder abgezogenen Überschüssen.
  Nur bei negativen Beträgen, Vergleichen zweier Werte je Zeile und sehr wenigen
  Einträgen bleibt es bei Balken, mit Grund („Nur als Balken: …“). Verläufe über
  Jahre bleiben ohne Ring. `budget-rings.spec.js` prüft das für alle
  Jahresseiten und lässt eine Begründung nur an festgelegten Stellen zu.
- **Fraktionsfarben** stehen in `data/factions.json`.
- **Überschriften**, die mit der Fensterbreite wachsen, verwenden `clamp()`.
