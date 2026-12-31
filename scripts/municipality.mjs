import { readFileSync } from "node:fs";

/*
 * Angaben zur Kommune aus data/municipality.json: Name, Adressen und Gremien.
 * Skripte nehmen sie nur von hier, damit eine andere Kommune oder ein Umzug
 * keine Änderung am Code braucht.
 */
export const municipality = JSON.parse(
  readFileSync(new URL("../data/municipality.json", import.meta.url), "utf8")
);
