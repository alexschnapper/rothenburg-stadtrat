# Buildinformationen

Der Footer unterscheidet zwischen der Release-Version und automatisch
erzeugten Angaben zum Deployment.

## Datenquellen

- `package.json` ist die zentrale Quelle für die Release-Version.
- `GITHUB_RUN_NUMBER` liefert beim Pages-Deployment die Buildnummer.
- Das Build-Datum wird während des Deployments in der Zeitzone
  `Europe/Berlin` erzeugt und als `TT.MM.YYYY` ausgegeben.

Der Workflow `.github/workflows/deploy-pages.yml` erzeugt daraus die Datei
`data/build-info.json` im Website-Artefakt. Diese Datei wird nicht im
Repository gepflegt und ist deshalb in `.gitignore` eingetragen.

Beispiel:

```json
{
  "version": "0.4.0",
  "buildNumber": "42",
  "buildDate": "04.08.2026"
}
```

Das Deployment hängt dieselbe Buildnummer mit `scripts/version-assets.mjs` an
alle CSS- und JavaScript-Adressen, zum Beispiel `seatmap.css?v=42`. So laden
Browser nach einer Veröffentlichung nicht die alten Dateien aus dem Cache.

## Lokale Entwicklung

Ohne `data/build-info.json` zeigt der Footer neben der Versionsnummer den
Hinweis „Lokale Entwicklung“. Für eine lokale Vorschau können
Buildinformationen gezielt erzeugt werden:

```bash
npm run generate:build-info -- --build-number 42
```

Die erzeugte Datei bleibt unversioniert und kann jederzeit gelöscht oder
neu erzeugt werden.

## Website zusammenstellen

`npm run build:site` legt die fertige Website in `_site` ab, auch ohne GitHub:

```bash
npm run build:site                        # ohne Buildnummer, „Lokale Entwicklung“
npm run build:site -- --build-number 42   # mit Buildnummer wie beim Deployment
```

Der Befehl ersetzt den Ordner jedes Mal und fragt keine anderen Server ab. Die
Sitzungstermine übernimmt er nur, wenn `data/meetings.json` schon vorhanden ist.
Sonst holt sie danach:

```bash
npm run update:meetings -- --output "_site/data/meetings.json"
```

## GitHub Pages

Der Deployment-Workflow startet nach einem Merge erst, wenn die Tests auf `main`
bestanden sind. Geplante und von Hand gestartete Läufe veröffentlichen den letzten
Stand von `main`, dessen Tests bestanden sind.

Der Deployment-Workflow veröffentlicht ausschließlich die für die Website
benötigten Dateien aus dem temporären Verzeichnis `_site`. Vor dem Upload
wird dort bei jedem Lauf eine neue `data/build-info.json` erzeugt.

Damit der Workflow deployen kann, muss unter **Settings → Pages → Build and
deployment → Source** die Option **GitHub Actions** ausgewählt sein.
