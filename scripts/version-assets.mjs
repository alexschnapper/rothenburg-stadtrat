import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Hängt beim Deployment die Buildnummer an CSS- und JavaScript-Adressen.
 * GitHub Pages lässt Browser Dateien zehn Minuten behalten. Ohne die Nummer
 * träfe eine neue Seite dort auf altes CSS und alte Skripte.
 */
export function versionAssets(html, buildNumber) {
  if (!/^\d+$/.test(buildNumber ?? "")) {
    throw new Error("Die Buildnummer muss numerisch sein.");
  }

  return html.replace(
    /((?:href|src)="(?:\.\.\/)?assets\/[^"?]+\.(?:css|js))"/g,
    `$1?v=${buildNumber}"`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [directory, buildNumber] = process.argv.slice(2);
  const files = (await readdir(directory, { recursive: true })).filter(
    (file) => file.endsWith(".html")
  );

  for (const file of files) {
    const path = join(directory, file);
    await writeFile(
      path,
      versionAssets(await readFile(path, "utf8"), buildNumber)
    );
  }

  console.log(`${files.length} Seiten mit Buildnummer ${buildNumber} versehen.`);
}
