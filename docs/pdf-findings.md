# Erkenntnisse beim Auslesen der Sitzungspakete

Stand: 31.12.2026. Grundlage sind öffentliche Sitzungspakete des Stadtrats
und seiner Ausschüsse aus den Jahren 2011 bis 2019, 2021, 2025 und 2026.

Die Notizen helfen beim nächsten Import. Der zweite Teil enthält Tipps, wie
solche PDFs noch leichter nutzbar wären. Sie sind als Anregung gemeint, nicht als
Kritik: Die Pakete sind öffentlich, zum größten Teil durchsuchbar und seit
2011 so einheitlich, dass sie sich mit einem einzigen Skript lesen lassen.

## Was beim Auslesen auffiel

| Beobachtung | Folge | Lösung in `scripts/import-agenda.mjs` |
|---|---|---|
| Lange Wörter sind am Zeilenende getrennt, zum Teil mit unsichtbarem Trennstrich | Wörter wären zerrissen, etwa „Bun- desmittel“ | Trennungen werden wieder zusammengesetzt |
| Tabellen enthalten keine Angaben zu Zeilen und Spalten | Zahlen geraten durcheinander | Hinweis „[Tabelle im Original]“ statt falscher Zahlen |
| Die hochgestellte Ziffer bei „m²“ steht als eigene Zeile über dem Text | aus „1 m²“ wird „1 m“ und eine lose „2“ | Ziffer wird wieder eingesetzt |
| Vorlagen heißen „exportiert“ oder „aktualisiert“ | Vorlagen wurden nicht erkannt | beide Wörter gelten |
| Der Zusatz „1. Ergänzung“ steht in der rechten Spalte auf zwei Zeilen | „Ergänzung“ landete mitten im Titel | Zusatz kommt zur Vorlagennummer |
| Eingerückte Aufzählungen und Datumsangaben sehen aus wie Punktnummern | „22.03.2026“ wurde ein Tagesordnungspunkt | Einrückung entscheidet |
| Bei „1.1.1.Umwandlung“ fehlt der Abstand | Punkt und alle folgenden fielen weg | Abstand ist bei Unterpunkten nicht nötig |
| „Anlagen:“ steht allein oder mit Text in derselben Zeile | Anlagen gerieten in den Titel | beide Formen gelten |
| Manche Anlagen sind eingescannt, einzelne Seiten enthalten keinen Text | nicht oder nur fehlerhaft lesbar | Anlagen werden nicht übernommen |
| Vorlagen enthalten vereinzelt Namen und Anschriften | sollen hier nicht erneut erscheinen | `--remove-name` und `--remove-address` |
| Seltene Vorlagen heißen anders, etwa „Dringlichkeitsentscheidung“ | Text hing am vorherigen Punkt oder fehlte | alles außer „Anlage“ gilt als neue Vorlage |
| Die Tagesordnung wurde nach dem Export der Vorlagen umnummeriert (November und Dezember 2013) | Vorlage und Punkt passten nicht zusammen, der Text fehlte | dann zählt die Vorlagennummer, wenn sie nur einmal vorkommt |
| Bei langen Titeln steht „1. Ergänzung“ erst in einer Folgezeile | Zusatz landete im Titel, der Text fehlte | Zusatz kommt zur Vorlagennummer |
| „Sondersitzung“ statt „Sitzung“, Uhrzeit „20.30“ statt „20:30“ | Paket wurde nicht erkannt | beide Schreibweisen gelten |
| Gedrehte oder eingescannte Anlagen haben keine lesbare Kopfzeile | Zeichensalat hing am Text der Vorlage davor | weitere Seiten einer Vorlage müssen mit „… Seite 2“ enden |
| Vordrucke mit Punkten, etwa „SPD-Fraktion …………“ | bis zu 80 leere Zeilen | Hinweis „[Leere Felder im Original]“ |
| Listenpunkte („1.“, „a)“, „•“) haben keinen größeren Zeilenabstand | alle Punkte standen in einem Absatz | Nummern am Zeilenanfang zählen in der richtigen Reihenfolge; endet eine Zeile früh, ist der Umbruch gewollt |
| Aufzählungszeichen stammen aus Symbolschriften | im Browser erschien ein Kästchen | durch „–“ ersetzen |
| Der Bauausschuss beginnt mit einer Ortsbesichtigung | Paket wurde nicht erkannt | es zählen Gremium und Uhrzeit der Sitzung |
| Ältere Bauanträge nennen den Bauherrn im Titel | privater Name in der Überschrift | mit `--remove-name` entfernen |
| Einzelne Vorlagen stehen in der Tagesordnung, aber nicht im Paket | Punkt erscheint ohne Vorlage | bleibt so, das Original ist maßgeblich |
| Ab dem zehnten Unterpunkt stößt die Nummer an den Titel („11.10Umbau“), der Punkt rutscht in die nächste Zeile | die Tagesordnung brach nach 11.9 ab | Nummer ohne Punkt gilt, wenn ein Großbuchstabe folgt |
| Die Tagesordnung nennt „VL-13/2017“, im Paket liegt „VL-13/2017 1. Ergänzung“ oder eine andere Nummer mit demselben Titel | der Text fehlte | es zählt der Punkt, wenn Nummer oder Titel passen |
| „a) Ortsbesichtigung zu TOP 2.1.“ steht in der Zeile des Gremiums | Paket wurde nicht erkannt | dann zählt die Zeile „b) Sitzung des …“ |
| Tabellen mit ganzen Sätzen in den Zellen, etwa „Kriterium / Wichtung“ bei europaweiten Ausschreibungen (2021), werden nicht als Tabelle erkannt | die Prozentangaben stehen mitten im Satz | noch offen, das Original ist maßgeblich |
| Statt eines PDFs kommt eine Seite „Ihre Anfrage wurde blockiert“ mit der Endung `.pdf` | „Invalid PDF structure“ | Pause machen und die Datei neu laden |

**Vor dem Übernehmen prüfen**

1. Sind alle Punktnummern lückenlos vorhanden?
2. Hat jeder Punkt mit Vorlagennummer auch einen Text?
3. Welche Absätze wurden als Tabelle ersetzt? Ein Beschluss darf nie dabei sein.
4. Kommen Namen, Anschriften oder andere private Angaben vor? Die Warnung des
   Skripts findet nur Anschriften mit Postleitzahl, keine Namen.

**Weitere Dokumente zu einem Punkt**

Neben dem Sitzungspaket gibt es im Ratsinformationssystem zu vielen Punkten einen
„Beschlusstext“ als eigenes PDF. Er enthält den gefassten Beschluss und das
Abstimmungsergebnis, zum Beispiel „Einstimmig“ oder „8 Ja-Stimme(n),
2 Gegenstimme(n)“. Im Sitzungspaket fehlt er. Der Import liest ihn noch nicht.

**Technische Eigenschaften** (acht Pakete geprüft): PDF 1.7, Titel im Dokument
gesetzt, seit 2012 mit Sprachangabe Deutsch. Keines enthält Strukturangaben
(„Tags“) für Überschriften, Absätze und Tabellen.

## Beschlusstexte

- Der Titel ist eingerückt, manchmal auch der Beschluss danach. Wo der Titel
  endet, verrät erst die Tagesordnung.
- Zu reinen Berichten gibt es leere Beschlusstexte. Der Import überspringt sie.
- „TOP I.“ enthält Abstimmungen vor Eintritt in die Tagesordnung, etwa über
  einen Dringlichkeitsantrag. Sie gehören zu keinem Punkt und fehlen hier.
- Ein Punkt kann mehrere Abstimmungen enthalten, jede mit eigenem Ergebnis.
- Am Ende steht mitunter ein leerer Vordruck „Abstimmungsergebnis:“.
- Der gefasste Beschluss weicht öfter vom Vorschlag ab, zum Beispiel bei Preisen
  oder Fristen. Deshalb zeigt die Seite beide.

## Tipps für die Erstellung

Vieles davon hilft vor allem Menschen, die mit Vorleseprogrammen, auf dem
Smartphone oder mit der Suche arbeiten. Ob und wie sich die Punkte im
Ratsinformationssystem einstellen lassen, ist uns nicht bekannt.

**Kleine Schritte beim Schreiben der Vorlagen**

- **Formatvorlagen für Überschriften nutzen,** zum Beispiel für „Sachverhalt“ und
  „Beschlussvorschlag“, statt Text nur fett zu setzen.
- **Tabellen als echte Tabellen anlegen,** mit Kopfzeile und ohne verbundene
  Zellen. Mit Leerzeichen oder Tabulatoren ausgerichtete Spalten gehen verloren.
- **„m²“ als Zeichen eingeben** statt einer hochgestellten 2.
- **Das Wichtigste aus einer Tabelle zusätzlich in einem Satz nennen,** zum
  Beispiel die Gesamtkosten.
- **Private Anschriften weglassen,** wenn sie für die Entscheidung nicht nötig
  sind. Oft reicht „der Eigentümer des Anwesens“.

**Beim Erzeugen der PDF-Datei**

- **Strukturangaben mit ausgeben.** In Word heißt die Option beim Speichern als
  PDF „Dokumentstrukturtags für Barrierefreiheit“. Werden Dateien danach
  zusammengefügt, sollten die Tags erhalten bleiben. Der passende Standard ist
  PDF/UA.
- **Lesezeichen je Tagesordnungspunkt setzen.** Das hilft besonders bei Paketen
  mit mehreren Hundert Seiten.
- **Anlagen möglichst digital übernehmen** statt ausgedruckt und eingescannt.
  Bei Scans hilft eine Texterkennung.

**Als Ergänzung zum PDF**

- **Tagesordnung zusätzlich als Daten anbieten,** etwa als CSV oder JSON oder über
  die Schnittstelle [OParl](https://oparl.org/) für Ratsinformationssysteme. Der
  Kalender der Stadt ist bereits als iCal-Datei abrufbar und funktioniert sehr gut.
