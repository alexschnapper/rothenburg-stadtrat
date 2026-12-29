import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/*
 * Zählt je Sitzung die Tagesordnungspunkte und die Punkte mit Beschlusstext.
 * Die Liste der Sitzungen braucht so nicht alle Tagesordnungen zu laden.
 */
const DATA_URL = new URL("../data/", import.meta.url);
const COUNTS_URL = new URL("meeting-counts.json", DATA_URL);

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, DATA_URL), "utf8"));

// "8" ist nur eine Überschrift, wenn "8.1" folgt und eine Vorlage fehlt.
export function countItems(items) {
  return items.filter(
    ({ number, reference }) =>
      reference || !items.some((item) => item.number.startsWith(`${number}.`))
  ).length;
}

export function createMeetingCounts() {
  const resolved = new Set(read("resolutions/index.json"));

  return Object.fromEntries(
    read("agendas/index.json").map((id) => [
      id,
      {
        items: countItems(read(`agendas/${id}.json`).items),
        resolutions: resolved.has(id)
          ? Object.keys(read(`resolutions/${id}.json`)).length
          : 0
      }
    ])
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(
    COUNTS_URL,
    `${JSON.stringify(createMeetingCounts(), null, 2)}\n`,
    "utf8"
  );
}
