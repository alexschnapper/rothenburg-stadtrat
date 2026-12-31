import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import htmlhint from "htmlhint";

/*
 * Prüft die Seiten mit HTMLHint. Der Befehl htmlhint selbst verträgt glob 15
 * nicht; hier sucht Node die Dateien, geprüft wird mit denselben Regeln.
 */
const { HTMLHint } = htmlhint;
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const rules = JSON.parse(readFileSync(resolve(root, ".htmlhintrc"), "utf8"));
const files = ["", "haushalt/"].flatMap((folder) =>
  readdirSync(resolve(root, folder))
    .filter((name) => name.endsWith(".html"))
    .map((name) => folder + name)
);

let problems = 0;
for (const file of files) {
  const messages = HTMLHint.verify(readFileSync(resolve(root, file), "utf8"), rules);
  for (const { line, col, message, rule } of messages) {
    console.error(`${file}:${line}:${col} ${message} (${rule.id})`);
  }
  problems += messages.length;
}

console.log(`${files.length} HTML-Dateien geprüft, ${problems} Fehler.`);
process.exitCode = problems > 0 ? 1 : 0;
