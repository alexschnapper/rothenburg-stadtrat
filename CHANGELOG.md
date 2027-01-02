# Changelog

Alle wichtigen Änderungen an diesem Projekt werden in dieser Datei dokumentiert.

Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/).  
Die Versionsnummern folgen [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

### Fixed

- Prüfungen auf GitHub: Hängt der Download eines Testbrowsers, bricht er nach drei Minuten ab und startet einmal neu, statt den Lauf bis zu 25 Minuten zu blockieren

## [0.6.1] - 2027-01-02

Zwischenupdate: Seite „Stadtrat“, Karte der Vorhaben, Quiz, Haushalte ab 2011 und Tagesordnungen für jedes Jahr seit 2011. Das meiste ist seit dem 29.12.2026 nach und nach online gegangen.

### Added

- Drei Beschlusstexte aus 2020: zwei Solarparks (20.02.2020) und die Zahl der weiteren Bürgermeister (14.05.2020)
- Datenschutzerklärung und Link zum Impressum in der Fußzeile jeder Seite
- Quiz: Spielanleitung, sobald Teams oder Moderation gewählt sind
- Quiz mit Moderation: Die Antworten sehen nicht mehr wie Knöpfe aus, ein Hinweis erklärt das Antworten auf Zuruf
- Quiz mit Moderation für Beamer oder Fernseher: große Schrift, Antworten mit Buchstaben, Auflösung auf Knopfdruck, ein Punkt je Team von Hand, auch ohne Teams spielbar
- Quiz: zwei bis sechs Teams spielen reihum an einem Gerät, mit drei eigenen Fragen je Team, Punktestand als Tabelle, einem oder mehreren Siegerteams und einem Bild mit den Punkten aller Teams
- Quiz: 22 Tagesordnungspunkte aus 2020 bis 2024 für den Zeitstrahl; drei Punkte entfallen, weil ihr Thema inzwischen in mehreren Jahren vorkommt (Uchiko, Bürgerbus, Wärmeplanung)
- Drei Tagesordnungen aus 2021 (Finanz-, Bau- und Ferienausschuss) und 16 Beschlusstexte aus 2021 und 2025
- 16 Tagesordnungen von Januar bis Dezember 2022 (15 des Stadtrats, eine des Ferienausschusses) mit 29 Beschlusstexten, dazu Schlagwörter, Anträge der Fraktionen und Bezüge zu Haushaltsvorhaben
- 13 Tagesordnungen des Stadtrats von Januar bis Dezember 2023 mit 34 Beschlusstexten, dazu Schlagwörter, Anträge der Fraktionen und Bezüge zu Haushaltsvorhaben
- 13 Tagesordnungen des Stadtrats von Januar bis Dezember 2024 mit 38 Beschlusstexten, dazu Schlagwörter, Anträge der Fraktionen und Bezüge zu Haushaltsvorhaben
- Stadtrat: Anträge der Fraktionen auf einem Zeitstrahl, nach Ausgang und als Liste, mit Blättern nach Wahlperiode, Auswahl nach Fraktion, Jahr und Ausgang und Links zu den Tagesordnungspunkten; der Ausgang ist von Hand aus dem Beschlusstext zugeordnet
- README: Abschnitt „Mensch und KI“ mit den verbrauchten Tokens und den ungefähren Kosten ohne Abo, in Kurzform auch in der Fußzeile jeder Seite; `npm run count:tokens` zählt weiter
- Stadtrat: weitere Aufgaben der Mitglieder in Verbänden, im Aufsichtsrat der Stadtwerke, in Pflegschaften und Beiräten, je Person und je Aufgabe, mit Link zum Beschluss
- `npm run lint` prüft auch die Typen in den Skripten der Website (`npm run lint:types`, TypeScript nur als Prüfung, ohne Build-Schritt)
- Sitzungen: Laden einzelne Daten nicht, nennt ein Hinweis die Bereiche, in denen Angaben fehlen; bisher verschwanden Suche, Themen oder vergangene Sitzungen ohne Erklärung
- Stadtrat: Stand der Angaben und ein Link, um Fehler zu melden
- Seite „Stadtrat“: Stadtspitze, Fraktionen mit allen Mitgliedern und Ausschüsse mit Besetzung, Vertretungen, nächster Sitzung und Beschluss, dazu die Sitzverteilung als Fächer; sie ersetzt den Sitzplan in der Navigation, der weiter unter `sitzplan.html` erreichbar ist
- Alle Seiten zeigen bei langsamem Netz nach einer halben Sekunde „Daten werden geladen …“; der Sitzplan nennt ohne JavaScript, was fehlt
- README: zwei Diagramme und eine Liste zeigen, wie aus den Unterlagen der Stadt die Website entsteht; dazu die Zahl der Tests, wofür sie gut sind und was sie nicht abdecken
- `npm run build:site` stellt die fertige Website auch ohne GitHub zusammen; das Deployment nutzt denselben Befehl
- Sitzungen und Übersicht: Hinweis beim nächsten Termin, wenn die Termine seit zehn Tagen oder länger nicht aktualisiert wurden
- Quiz: neues Spiel „Wo liegt das?“, Orte mit geplanten Vorhaben auf der Karte finden, Punkte nach Abstand; mit drei Lagen zur Auswahl auch ohne Karte spielbar
- Quiz: Piktogramme und Vorschauen in der Auswahl der Spiele, Punkte je Frage als farbiges Zeichen mit Zahl
- Quiz auf einer eigenen Seite: Tagesordnungspunkte nach Datum ordnen und Beträge aus dem Haushalt schätzen, mit Punkten, Links zu den Quellen und einem Bild samt QR-Code oder kurzem Text zum Teilen
- Karte der Vorhaben: eine gemeinsame Karte mit Zoom statt zweier Ausschnitte, Piktogramme je Bereich und für einzelne Orte (CC0), Legende, Orte als Balken, Ring oder Liste mit wählbarer Sortierung, Kreise in der Größe der Ausgaben, einzelne Jahre zum Abspielen, Filter nach Bereich und Rundgang durch alle Orte
- Karte der Vorhaben: Verlauf von 2025 bis 2030 je Ort, passende Tagesordnungspunkte auf dieser Website und ein Ring mit allen Bereichen; `#ort=<Ort>` öffnet einen Ort direkt
- Haushalt: „Entwicklung über die Jahre“, „Schulden und Rücklage“ und die Gewerbesteuer lassen sich mit „Alle Jahre ab 2011“ erweitern; Lücken bleiben als „noch nicht eingepflegt“ sichtbar
- Haushalt: Gewerbesteuer, Personal, Schlüsselzuweisung und Investitionen von 2011 bis 2017, Rücklage bis 2017, Schulden 2011, 2020 und 2021 und Kosten je Einwohner für 2021, auch auf den Jahresseiten vor 2019
- Sitzungen: Themen im Stadtrat auch als Ring und als Wort-Wolke, mit Jahresauswahl zum Blättern
- Sitzungen: Monatskalender für vergangene Sitzungen mit Auswahl von Jahr, Monat und Tag; die Suche nutzt dieselbe Jahresauswahl
- Seite „Neuigkeiten“: was bei Sitzungen, Haushalt, Sitzplan und Website dazugekommen ist, nach Tagen sortiert; die neuesten drei Einträge stehen oben auf der Übersicht
- Symbole für Sitzplan, Sitzungen und Haushalt auf der Übersicht und neben den Seitentiteln, dazu ein Symbol im Browser-Tab
- Neuigkeiten lassen sich als RSS-Feed abonnieren
- Haushalt: Pläne 2011 bis 2018 und Ergebnisse 2011 bis 2017 aus den Sitzungsunterlagen, dazu Kredite, Schulden, Hebesatz der Gewerbesteuer und Links zu den Beschlüssen
- Sicherheit: Der Browser lädt nur noch Inhalte dieser Website (Content Security Policy)
- Haushalt: eigene Seiten auch für 2011 bis 2020, für 2019 und 2020 mit Aufgabenbereichen, Einrichtungen und Investitionen, davor mit Eckwerten und Beschlüssen; „Was noch fehlt“ nennt die Lücken
- Haushalt: Anteile lassen sich als Balken oder Ring anzeigen, mit Prozent und Euro beim Überfahren und Einzelheiten nach einem Klick auf Ring oder Legende; bei negativen Beträgen gibt es nur Balken
- Haushalt: Vermögenshaushalt nach Aufgabenbereichen, Zuschüsse je Geldgeber mit den einzelnen Vorhaben und Prozentangaben bei Ausgaben und Zuschüssen
- Übersicht: Suchfeld für Tagesordnungen und Beschlüsse, dazu Links zu den Themen im Stadtrat und zur Karte der Vorhaben
- Beim Teilen eines Links zeigen Messenger und soziale Netzwerke Vorschaubild, Titel und Beschreibung der Seite
- Haushalt: Inhaltsverzeichnis „Auf dieser Seite“ auf den Jahresseiten
- Haushalt: Kosten je Einwohner im Jahr und am Tag seit 2022, auf den Jahresseiten nach Aufgabenbereichen
- Haushalt: geplante und tatsächliche Gewerbesteuer von 2020 bis 2025 mit Abweichung in Euro und Prozent
- Haushalt 2027: Zuschüsse bis 2030 nach Geldgeber und je Vorhaben, neben den Ausgaben desselben Jahres
- Haushalt: Investitionen von 2020 bis 2025 nach Plan und Ergebnis, auf den Seiten der Jahre mit Ergebnis auch je Vorhaben
- Haushalt 2027: Vergleich der Investitionen mit der Vorausschau aus dem Entwurf 2026, mit den größten Änderungen und den Vorhaben, die sich nicht vergleichen lassen
- 43 Tagesordnungen aus 2014 und 2015: 28 vom Stadtrat, 15 von Ausschüssen, mit Schlagwörtern und Fraktionsanträgen
- 43 Tagesordnungen aus 2025 und 2026: 22 vom Stadtrat, 21 von Ausschüssen; alle Stadtratssitzungen seit Januar 2025 sind damit eingepflegt
- 15 Tagesordnungen aus 2016: zwölf vom Stadtrat, drei von Ausschüssen
- 71 Tagesordnungen von Januar 2017 bis Juli 2019: 37 vom Stadtrat, 34 von Ausschüssen, mit Schlagwörtern und Fraktionsanträgen
- fünf Tagesordnungen des Stadtrats von September bis Dezember 2019 mit zehn Beschlusstexten
- Tagesordnung des Bauausschusses vom 21.01.2019 und fünf Beschlusstexte aus 2017 bis 2019
- zehn Tagesordnungen von Januar bis Dezember 2020 mit 28 Beschlusstexten: sieben vom Stadtrat, drei von Haupt- und Ferienausschuss
- Haushalt: Beschlüsse zum Haushalt 2020 mit den Summen vor dem Nachtrag und zum Haushalt 2021
- zwölf Tagesordnungen des Stadtrats von Januar bis Dezember 2021 mit 29 Beschlusstexten, dazu zwei Beschlusstexte vom 27.11.2025 und einer vom 25.09.2025
- Haushalt: Schulden Ende 2020 nach der Jahresrechnung (22.081.791 € statt 22.081.751 €)
- Haushalt: Ergebnis 2018 mit Gewerbesteuer, Personal, Schlüsselzuweisung und Investitionen, dazu Schulden und Rücklage für 2018 und 2019
- Haushalt: Plan 2019 nach Aufgabenbereichen mit Vergleich zum Ergebnis, Ergebnis 2018 nach Aufgabenbereichen (Balken oder Ring) und Kreisumlage 2018
- Haushalt: Beträge pro Person auch für 2019 und 2020, mit Herkunft der Einwohnerzahl
- gefasste Beschlüsse und Abstimmungsergebnisse zu 431 Tagesordnungspunkten aus 133 Sitzungen, neben dem Vorschlag der Verwaltung; fehlt ein Ergebnis, steht das dabei
- Vorhaben im Haushalt und Tagesordnungspunkte sind verknüpft: 78 Punkte aus 2025 und 2026 führen zum passenden Vorhaben und zurück
- Suche findet auch gefasste Beschlüsse und nennt das Ergebnis der Abstimmung; als Filter gibt es „Mit Gegenstimmen“ und „Anders als vorgeschlagen“
- Sitzungen: Themen im Stadtrat zeigt je Jahr, wie viele Tagesordnungspunkte zu welchem Schlagwort gehören, mit Links zu den Punkten
- vergangene Sitzungen lassen sich mit einem Klick nach einem oder mehreren Gremien filtern; „Alle Gremien“ setzt die Auswahl zurück
- Karte der Vorhaben: 31 geplante Investitionen an 26 Orten mit Beträgen von 2027 bis 2030, dazu eine Liste aller Orte und der Vorhaben ohne festen Ort; die Karte liegt auf der Seite selbst und lädt nichts von fremden Servern
- Formular „Unterlagen beitragen“ auf GitHub für fehlende Sitzungs- und Haushaltsunterlagen, mit Hinweis im Footer jeder Seite; bei vergangenen Sitzungen ohne Tagesordnung führt ein Link zum ausgefüllten Formular

### Changed

- Das leere Feld `partyId` in `people.json` entfällt: Die Website zeigt bei den Mitgliedern die Fraktion, nicht die Partei
- Links zu anderen Websites, zum Beispiel zum Ratsinformationssystem, tragen den Zusatz „(externer Link)“ und einen Pfeil
- Änderungen sammeln sich auf dem Branch `next` und gehen mit einem Sammel-PR gemeinsam online; die Tests laufen auch dort
- Die Website geht erst online, wenn die Tests auf `main` bestanden sind; auch die geplanten Aktualisierungen der Termine nehmen nur einen geprüften Stand
- Vorschaubild beim Teilen von Links: fünf aufgefächerte Karten mit Ausschnitten der Website statt der drei Symbole, auch oben im README
- README: Bilder aller Bereiche am Desktop und auf dem Smartphone, Funktionen zum Aufklappen, aktueller Projektstand
- Datenmodell: das leere Feld `committees` in `council-members.json` und die nie sichtbare Zeile im Sitzplan entfernt, die Ausschüsse stehen in `committee-members.json`
- Sitzplan: `seatmap.js` ist in Plan, Details, Bedienung und Start aufgeteilt, die doppelten Funktionen für den zentralen Bildschirm sind zusammengelegt; ohne sichtbare Änderung
- Übersicht: Die Karte „Stadtrat“ zeigt die Sitzverteilung als Fächer, auch ohne JavaScript, und beschreibt die neue Seite
- Code-Review: wiederholte Abläufe für die minütliche Aktualisierung, das Scrollen und das Entfernen privater Angaben beim Import zusammengelegt, zwei ungenutzte Texte entfernt; ohne sichtbare Änderung
- Name, Adressen und Gremien der Kommune stehen gemeinsam in `data/municipality.json` statt verteilt in den Skripten; `validate:data` prüft die Datei
- Prüfungen auf GitHub: Browser-Tests laufen in vier Jobs gleichzeitig, überholte Läufe eines Pull Requests werden abgebrochen, Actions sind auf einen Commit festgelegt und ein vergessenes `test.only` lässt die Prüfung scheitern
- Haushalt: „Was die Stadt je Einwohner kostet“ heißt jetzt „Was die Stadt pro Person einsetzt“ und ist einfacher erklärt; 2021 gilt die Einwohnerzahl vom 31.12. statt vom 30.06.
- Haushalt: Balken oder Ring jetzt auch beim Einsatz pro Person, bei den Einrichtungen und bei den geplanten Investitionen 2027; passt kein Ring, steht der Grund dabei, und ein Test prüft das für alle Jahresseiten
- Übersicht: Suche über die ganze Breite, immer drei Karten nebeneinander oder untereinander, Zahlen auf gleicher Höhe, weniger Rand auf dem Smartphone
- Überschriften haben auf allen Seiten einheitliche Größen und Zeilenabstände, auch bei „Neuigkeiten“ und „Barrierefreiheit“; Übersicht und Quiz passen auch bei doppelter Schriftgröße in die Breite
- Karte der Vorhaben: Knöpfe füllen auf dem Smartphone die Zeile, das Feld für die Einzelheiten ist vor der Auswahl kleiner
- Haushalt: Karten der Jahre mit einheitlichen Abständen, Jahresauswahl in gleich breiten Knöpfen, Zeitraum auf dem Smartphone in einer Zeile wählbar; bei doppelter Schriftgröße ragt nichts mehr über den Rand
- Sitzungen: Suchfelder füllen die Zeile und sind überall gleich hoch, engere Überschriften, größere Tippflächen bei Schlagwörtern, Treffern, Themen und Terminen; bei doppelter Schriftgröße ragt auf dem Smartphone nichts mehr über den Rand
- Sitzplan: Details über die ganze Breite und mit weniger Leerraum, auf dem Tablet in zwei Spalten; Knöpfe gleich breit oder mit gleichem Abstand und mindestens 44 px hoch, Hinweise wie die Karten der Übersicht
- Abstände folgen auf allen Seiten gemeinsamen Stufen; der Verlauf im Hintergrund und der Schatten um den Sitzplan sind entfallen
- Quiz: Bild, QR-Code und Text zum Teilen nennen die kurze Adresse `quiz.rothenburg.digital`
- Fraktionen stehen überall in derselben Reihenfolge, nach Zahl der Sitze: auch in der Legende des Sitzplans und im Suchfilter „Antrag von“
- Der Kalender der Stadt wird nur noch montags und freitags abgefragt, nicht mehr täglich und bei jeder Veröffentlichung
- Übersicht und Fußzeile laden zum Stöbern ein und erklären, wie die Inhalte entstehen: heruntergeladen, eingelesen und aufbereitet, mit möglichen Lücken
- Texte folgen gemeinsamen Regeln: Aufforderungen duzen, Knöpfe und Überschriften bleiben neutral
- Farben, Schriftgrößen und Rundungen kommen aus einer gemeinsamen Datei, das Aussehen bleibt gleich
- fast gleiche Schriftgrößen und helle Hintergründe sind vereinheitlicht
- Code: eine gemeinsame Funktion zum Erzeugen von Elementen statt drei fast gleicher, ebenso für SVG
- einheitliche Seitentitel („Haushalt – Stadtrat Rothenburg“) und neue Beschreibungen für Suchmaschinen
- vergangene Sitzungen stehen auf der Seite „Sitzungen“ direkt unter der Suche
- alle Seiten sind gleich breit und beginnen links an derselben Kante; die Seiten zum Haushalt und zur Barrierefreiheit waren eingerückt
- die Tagesordnung einer vergangenen Sitzung erscheint nur noch, wenn sie ausgewählt wurde, nicht mehr von selbst
- Startseite zum Haushalt zeigt den aktuellen Stand, Karten für alle Jahre und die Entwicklung seit 2019: Gewerbesteuer, Kreisumlage und Personal als Liniendiagramm, dazu Investitionen, Schlüsselzuweisungen, Schulden und Rücklage
- Sitzplan: Der öffentliche Bereich heißt „Gästebereich“ statt „Besuchertribüne“ und erscheint schematisch als einzelne Stühle entlang der unteren Wand und links bis ungefähr zur CSU; seine Beschriftung ist auf Smartphones größer
- Aufgabenbereiche, Einrichtungen, Investitionen und Eckwerte stehen auf den Seiten der einzelnen Haushaltsjahre, jeweils mit Verlauf; dort ist auch der Beschluss des Stadtrats verlinkt
- Haushaltsseiten nennen in der Überschrift die Stadt Rothenburg ob der Tauber
- Übersicht nennt die Fraktionen nach Zahl der Sitze, bei Gleichstand nach dem Alphabet
- Die Liste vergangener Sitzungen nennt je Sitzung die Zahl der Punkte und der Beschlusstexte statt „Tagesordnung eingepflegt“

### Fixed

- Barrierefreiheit: Der Link zu den offenen Prüfungen führt zum richtigen Issue, bisher zu einem geschlossenen ohne diese Liste
- README und CONTRIBUTING: veraltete Angaben berichtigt, zum Beispiel zum lokalen Server (Node.js statt Python) und zum Ergebnis 2018; Karte der Vorhaben, Quiz und Neuigkeiten ergänzt
- Sitzungen: Beim Blättern mit der Tastatur bis zum ersten oder letzten Monat oder Jahr geht der Fokus nicht mehr verloren, auch bei den Themen und auf der Karte der Vorhaben
- Haushalt: Links zu „Ältere Haushalte“ landen zuverlässig an der richtigen Stelle
- Links zu „Vergangene Sitzungen“ springen auch beim ersten Laden an die richtige Stelle
- Tagesordnung vom 30.07.2015 endet nicht mehr bei Punkt 15.9: Die Punkte 15.10 bis 19 sind ergänzt
- Import liest Punktnummern ab „11.10“, Sitzungen mit Ortsbesichtigung und Vorlagen, die als Ergänzung beiliegen
- Haushalt: Links zu einem Abschnitt, zum Beispiel zu den Begriffen, springen auch beim ersten Laden an die richtige Stelle
- Haushalt: Überschriften und Einleitung nennen nicht mehr „seit 2019“, weil es auch ältere Eckwerte gibt; bei den Diagrammen steht der Zeitraum weiterhin
- Haushalt: Ergebnisse heißen nicht mehr „ausgegeben“, weil sie auch Geld enthalten können, das für später zurückgelegt ist
- Peter Wack heißt im Sitzplan „Bürgermeister“ statt „Dritter Bürgermeister“, wie in den Beschlüssen vom 12.05. und 25.06.2026
- Kontrastmodus: Nur der gewählte Knopf trägt ein Häkchen, aktuelle Seite und gewähltes Jahr sind hervorgehoben, Texte im Sitzplan sind lesbar
- Bürgermeister Peter Wack zählt zur CSU-Fraktion, wie im Beschluss vom 12.05.2026; sie hat damit sieben Sitze
- Listenpunkte in Sachverhalt, Kosten und Beschluss stehen in allen Tagesordnungen einzeln untereinander statt in einem Absatz
- Eintrittspreise für den Rathausturm (29.10.2026) stehen einzeln untereinander
- eingescannte Anlagen ohne Kopfzeile landen nicht mehr im Text; Punkt 5.1 vom 19.12.2013 sowie zwei Punkte vom 26.01.2012 und 25.04.2013 sind bereinigt
- leere Vordrucke erscheinen als kurzer Hinweis statt als lange Punktreihen

### Security

- Die HTML-Prüfung ruft HTMLHint direkt auf; so lässt sich dessen Abhängigkeit `glob` auf die abgesicherte Version 15 anheben. Die Website selbst war nicht betroffen

## [0.6.0] - 2026-12-29

### Added

- Übersicht als neue Startseite mit Fraktionen, nächster Sitzung und Haushaltssumme
- eigene Seite für Sitzungen mit nächstem Termin und Tagesordnung
- Liste aller Stadtratssitzungen seit Januar 2025 mit Reitern je Jahr: Sie zeigt, welche Tagesordnungen eingepflegt sind und welche noch fehlen; ein Balken am Seitenende zeigt den Gesamtstand
- 16 weitere Tagesordnungen: zwölf aus 2011, je eine aus 2012 und 2025, zwei aus 2026
- Sitzungen der Ausschüsse mit eigener Kennzeichnung, Auswahl nach Gremium und eigenem Fortschrittsbalken; zuerst Ferienausschuss vom 25.08.2011 und Bauausschuss vom 28.09.2026
- elf weitere Tagesordnungen aus 2012: neun vom Stadtrat, je eine von Haupt- und Ferienausschuss
- 17 Tagesordnungen aus 2013: 16 vom Stadtrat, eine vom Ferienausschuss
- Suche über alle eingepflegten Tagesordnungen nach Text, Gremium und Jahr, mit Links direkt zum Punkt; sie läuft nur im Browser
- Schlagwörter für mehr als 400 Tagesordnungspunkte, einzeln anklickbar und als Filter in der Suche; dieses Projekt vergibt sie, nicht die Stadt
- Anträge der Fraktionen: Tagesordnungspunkte nennen die Fraktion, wenn das Original einen Antrag von ihr erwähnt; als Filter in der Suche und per Link aus dem Sitzplan
- Erkenntnisse zum Auslesen der Sitzungspakete mit Tipps für leichter nutzbare PDFs (`docs/pdf-findings.md`)
- Tagesordnungen vergangener Sitzungen lassen sich nachtragen und einzeln aufrufen
- Hinweis auf jeder Seite: Angaben ohne Gewähr und ohne Anspruch auf Vollständigkeit, freiwilliges Projekt
- gleiche Navigation und Fußzeile auf allen Seiten, dazu ein Sprunglink zum Inhalt

### Fixed

- der Import findet Vorlagen auch, wenn die Tagesordnung nachträglich umnummeriert wurde, und liest Sondersitzungen
- Dringlichkeitsentscheidungen werden beim Import erkannt; die Vorlage zu Punkt 21 vom 26.05.2011 ist ergänzt
- nach einer Veröffentlichung laden Browser sofort das passende CSS, JavaScript und die aktuellen Daten, statt bis zu zehn Minuten alte Dateien zu mischen
- Sicherheitshinweise zu `glob` und `minimatch` in den Entwicklungspaketen behoben
- Meldungen bei Ladefehlern sagen Besuchern, was sie tun können, statt Hinweise für Entwickler zu zeigen
- die Tagesordnung heißt nur noch „Letzte“ oder „Nächste Sitzung“, wenn das laut Kalender der Stadt stimmt; sonst nennt die Überschrift das Datum

### Changed

- der Sitzplan liegt jetzt unter `sitzplan.html`; Einbettungen per iFrame brauchen die neue Adresse
- JavaScript und CSS werden bei jedem Pull Request automatisch geprüft (ESLint, Stylelint)
- Projekt heißt jetzt `rothenburg-stadtrat`; die Website liegt unter `https://alexschnapper.github.io/rothenburg-stadtrat/`, die bisherige Adresse entfällt

## [0.5.0] - 2026-12-28

### Added

- nächste Stadtratssitzung mit Datum, Ort, Countdown und Link zur Tagesordnung; frühere Sitzungen anderer Gremien stehen darunter; auf dem Desktop steht der Bereich neben der Überschrift
- lesbare Tagesordnung unter dem Plan mit Beschlussvorschlägen, Kosten und Sachverhalt zum Aufklappen, zuerst für die Stadtratssitzung vom 26.11.2026
- Import der Tagesordnung aus dem Sitzungspaket der Stadt (PDF)
- eigene Seite zum Haushalt mit Überblick zum Entwurf 2027, zehn Aufgabenbereichen von 2019 bis 2030 und Vergleich von Plan und Ergebnis
- eigene Seiten für die Haushalte 2021 bis 2027 mit Entwurf, Plan und Ergebnis im Vergleich
- größte Investitionen bis 2030 mit Einzelposten auf der Haushaltsübersicht und die größten Vorhaben je Jahr auf den Jahresseiten
- Kosten und Überschüsse von 22 städtischen Einrichtungen, auch je Einwohner, mit Verlauf von 2019 bis 2030 und auf den Jahresseiten
- Import der Haushaltszahlen aus den Haushaltsplänen der Stadt (PDF) mit Summenprüfung
- täglicher Abruf der Sitzungstermine aus dem Kalender der Stadt

### Changed

- eigener lokaler Server (`npm run serve`) statt `python3 -m http.server`, damit Browser-Tests nicht mehr an verworfenen Verbindungen scheitern

## [0.4.1] - 2026-12-28

### Added

- Mitgliederliste je Fraktion mit Fraktionsvorsitz
- große Knöpfe für Fraktionen und Stadtspitze unter dem Plan anstelle der bisherigen Legende; auf Smartphones steht die Stadtspitze kompakt in einer Reihe
- auf Tablet und Smartphone scrollt die Seite nach dem Antippen bei Bedarf zu den Details; „Zurück zur Auswahl“ führt wieder nach oben
- Kurzanzeige der Auswahl in der Planmitte auf Smartphones
- Browser-Tests mit simuliertem iPhone (WebKit), Touch-Eingaben und automatischer Prüfung auf Barrieren mit axe
- Namen des Oberbürgermeisters, der Zweiten Bürgermeisterin und des Dritten Bürgermeisters im Plan

### Changed

- `council-members.json` ersetzt die sitzbezogene Zuordnung; die Mitgliederzahl wird daraus abgeleitet
- Namen und Zuordnungen der Ratsmitglieder aktualisiert
- der Hinweis im Monitor nennt, wo weitere Angaben stehen: neben oder unter dem Plan

### Fixed

- Screenreader-Namen im Plan enthalten den sichtbaren Text, damit Sprachsteuerung die Flächen findet
- Plätze und Fraktionen im Plan sind auf Smartphones größer und besser antippbar
- graue Beschriftungen im Plan und im Monitor sind dunkler und besser lesbar
- Link zum Ratsinformationssystem erscheint nur noch, wenn eine Adresse hinterlegt ist

### Removed

- alte Sitzdaten und nicht mehr genutzte Einzelsitzansicht

## [0.4.0] - 2026-12-28

### Added

- zentraler Informationsbildschirm im Plan mit Details zur Auswahl
- Raumkonfiguration in `room.json`
- zentrale Texte der Oberfläche in `ui-texts.json`
- automatische HTML-Prüfung
- Verhaltenskodex
- Footer mit aktueller Versionsnummer und Link zum GitHub-Repository
- automatisch erzeugte Buildnummer und Build-Datum im Footer
- konfigurierbare Fraktionsbereiche in der Raumgeometrie
- Seite zur Barrierefreiheit mit Bedienhinweisen und bekannten Einschränkungen

### Changed

- Tischform und Raumproportionen orientieren sich stärker am Sitzungssaal
- Personenstammdaten und Sitzzuordnungen sind getrennte Dateien
- optimiertes Desktop-Layout
- GitHub Pages wird über einen eigenen Deployment-Workflow veröffentlicht
- die Standardansicht zeigt Fraktionsbereiche statt fest zugeordneter Personensitze
- der zentrale Monitor bietet mehr Platz für lange Fraktionsnamen
- Smartphone-Ansichten zeigen Details unterhalb des Plans ohne Innenmonitor
- ausgewählte Fraktionsbereiche erhalten eine eindeutige Häkchen-Markierung
- Desktop-Ansichten zeigen Fraktionsname und Mitgliederzahl groß im zentralen Monitor, das Seitenpanel nur ergänzende Angaben
- Fraktionsauswahl und Detailaktualisierung besitzen verbesserte Screenreader-Semantik
- Dokumentation und Roadmap an Fraktionsbereiche und Milestones angepasst
- die Datenprüfung umfasst alle aktiven Daten und schlägt bei Fehlern fehl

### Removed

- nicht mehr geladene Datei `persons.json`
- doppelte Vitest-Konfiguration und ungenutztes Prüfskript

### Fixed

- Schreibfehler in einem Personennamen und fehlende Angaben zum Fraktionsvorsitz
- Fokusrahmen im Plan ist auf allen Farben und auch bei ausgewählten Fraktionen sichtbar
- dunkleres Grün für besser lesbare Schrift im Fraktionsbereich der Grünen
- Link zum Ratsinformationssystem in der Fraktionsdetailansicht wiederhergestellt
- leere Überschrift im Detailbereich vor der ersten Auswahl behoben (WAVE-Bericht)
- leere Zeile „Ausschüsse“ in der Detailansicht ausgeblendet

## [0.3.0] - 2026-08-01

### Added

- automatisierte Unit-Tests mit Vitest
- Browser-Tests mit Playwright
- Datenvalidierung für die Personendaten
- GitHub-Actions-Workflow
- Playwright-HTML-Berichte und Debug-Artefakte
- Status-Badges in der README

## [0.2.0] - 2026-08-01

### Changed

- responsive Darstellung des Sitzplans
- optimierte mobile Abstände
- größere Touch-Flächen für Sitzplätze
- verbesserte Darstellung von Legende und Detailbereich

## [0.1.1] - 2026-08-01

### Added

- erweitertes Personendatenmodell
- Felder für Funktionen, Rollen und Ausschüsse
- Vorbereitung für Portraitbilder

## [0.1.0] - 2026-08-01

### Added

- erster interaktiver 2D-Prototyp
- 24 Sitzplätze mit Fraktionszuordnung
- Darstellung von Stadtspitze, Verwaltung, Gästen und Monitoren
- Veröffentlichung über GitHub Pages
