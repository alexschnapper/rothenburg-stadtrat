import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createBuildInfo } from "./generate-build-info.mjs";
import { versionAssets } from "./version-assets.mjs";

/*
 * Stellt die fertige Website in "_site" zusammen, ohne GitHub und ohne Abruf
 * anderer Server. Alle HTML-Seiten im Hauptverzeichnis gehören dazu; jede
 * andere Datei dort muss in SITE_FILES stehen.
 *
 * Ohne "--build-number" bleiben die Adressen von CSS und JavaScript
 * unverändert, und der Footer zeigt "Lokale Entwicklung".
 */
const ROOT = resolve(fileURLToPath(new URL("../", import.meta.url)));

export const OUTPUT_DIRECTORY = "_site";
export const SITE_FILES = ["neuigkeiten.xml", "package.json"];
export const SITE_DIRECTORIES = ["assets", "data", "haushalt"];

export async function buildSite({
  output = join(ROOT, OUTPUT_DIRECTORY),
  buildNumber = null,
  date = new Date()
} = {}) {
  // Zuerst prüfen, damit eine falsche Angabe die alte Fassung stehen lässt.
  const buildInfo =
    buildNumber === null
      ? null
      : createBuildInfo({
          version: JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"))
            .version,
          buildNumber,
          date
        });
  const pages = (await readdir(ROOT)).filter((file) => file.endsWith(".html"));

  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });

  for (const entry of [...pages, ...SITE_FILES, ...SITE_DIRECTORIES]) {
    await cp(join(ROOT, entry), join(output, entry), {
      recursive: true,
      // Eine lokal erzeugte Buildnummer gehört nicht zu dieser Fassung.
      filter: (source) =>
        !["build-info.json", ".DS_Store"].includes(basename(source))
    });
  }

  const html = (await readdir(output, { recursive: true })).filter((file) =>
    file.endsWith(".html")
  );

  if (buildInfo) {
    for (const file of html) {
      const path = join(output, file);

      await writeFile(
        path,
        versionAssets(await readFile(path, "utf8"), buildInfo.buildNumber)
      );
    }

    await writeFile(
      join(output, "data", "build-info.json"),
      `${JSON.stringify(buildInfo, null, 2)}\n`
    );
  }

  return html.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const index = args.indexOf("--build-number");

  if (args.length !== (index === -1 ? 0 : 2)) {
    throw new Error("Aufruf: npm run build:site -- [--build-number <Nummer>]");
  }

  const count = await buildSite({
    buildNumber: index === -1 ? null : args[index + 1] ?? ""
  });

  console.log(`${count} Seiten in ${OUTPUT_DIRECTORY} zusammengestellt.`);
}
