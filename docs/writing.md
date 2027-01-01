# Texte

Regeln für alle Texte, die dieses Projekt selbst schreibt. Titel,
Beschlussvorschläge, Beschlüsse und andere Wortlaute der Stadt bleiben immer
unverändert.

## Anrede und Ton

- Duzen, wenn die Seite jemanden direkt anspricht: „Wähle ein Thema, um die
  gezählten Punkte zu sehen.“ „Sie“ kommt nicht vor.
- Knöpfe, Links und Überschriften bleiben kurz und ohne Anrede: „Auswahl
  zurücksetzen“, „Original bei der Stadt ansehen“.
- Kurze Sätze, das Wichtigste zuerst. Keine Floskeln und keine Ausrufezeichen.
- Sachlich bleiben: nichts bewerten, keine Fraktion hervorheben, die Stadt und
  ihre Website nicht abwerten.
- Neutral formulieren, wenn das Geschlecht nicht bekannt ist oder keine Rolle
  spielt: „Mitglieder“ statt „Stadträte“. Ämter stehen so da, wie die Stadt sie
  nennt.

## Was wir nicht wissen

- Lücken benennen, statt sie zu überspielen: „noch nicht eingepflegt“, „Noch
  keine Daten“.
- Nichts folgern, was nicht in den Unterlagen steht. „Angenommen“ oder
  „abgelehnt“ steht nur da, wenn es im Original steht.
- Entwurf, Plan, Ergebnis und Finanzplanung immer unterscheiden.
- Bei Fehlern sagen, was fehlt und was hilft: „Bitte lade die Seite neu oder
  versuche es später noch einmal.“

## Begriffe

| So | Nicht |
|---|---|
| Sitzung | Meeting, Termin (nur für das Datum) |
| Punkt, Tagesordnungspunkt | TOP |
| eingepflegt | importiert, erfasst |
| Schlagwort (an einem Punkt), Thema (in der Auswertung) | Tag, Kategorie |
| Vorhaben | Projekt (meint nur diese Website) |
| Ergebnis | ausgegeben: Das Ergebnis kann Geld für später enthalten |
| Knopf | Button, Schaltfläche |
| Ratsinformationssystem | Ratsinfo, RIS |

Fachwörter aus dem Haushalt werden auf der Seite `haushalt.html` erklärt.

## Zahlen und Daten

- Tausenderpunkt und Komma: 1.412.026 € und 64,2 Mio. €
- Hinter einer Zahl steht „€“. In Tabellentiteln und Achsen steht „in Euro“.
- Zwischen Zahl und Einheit ein geschütztes Leerzeichen
- Datum: 17.12.2026, in Überschriften auch 17. Dezember 2026
- Zeiträume im Satz: „2019 bis 2030“, in Klammern oder Tabellen „2019–2030“
- „zum Beispiel“ ausschreiben, außer in Eingabefeldern

## Wo die Texte stehen

Sitzplan und Sitzungen: `data/ui-texts.json`, mit gleichlautendem Ersatz im
HTML. Neuigkeiten: `data/news.json`. Startseite, Haushalt und Karte: im HTML, in den Skripten und in
`scripts/generate-budget-pages.mjs`. Kopf und Fußzeile: `site` und `footer` in
`data/ui-texts.json`.
