import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { municipality } from "../../scripts/municipality.mjs";

const html = readFileSync(
  new URL("../../datenschutz.html", import.meta.url),
  "utf8"
);

// Verhindert, dass der Entwurf mit offenen Angaben veröffentlicht wird.
test("Die Datenschutzseite enthält keine Platzhalter", () => {
  expect(html.match(/<mark>\[[^\]]*\]<\/mark>/g) ?? []).toEqual([]);
});

test("Die Datenschutzseite verweist auf das Impressum", () => {
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));

  expect(main).toContain(`href="${municipality.imprintUrl}"`);
});
