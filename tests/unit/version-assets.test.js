import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { versionAssets } from "../../scripts/version-assets.mjs";

test.each(["index.html", "sitzplan.html", "haushalt.html", "haushalt/2025.html"])(
  "versieht alle CSS- und JavaScript-Adressen in %s mit der Buildnummer",
  (page) => {
    const html = readFileSync(page, "utf8");
    const result = versionAssets(html, "42");
    const assets = result.match(
      /(?:href|src)="[^"]*assets\/[^"]*\.(?:css|js)[^"]*"/g
    );

    expect(assets.length).toBeGreaterThan(1);
    expect(assets.every((asset) => asset.endsWith('?v=42"'))).toBe(true);
    // Sonst ändert sich nichts.
    expect(result.replaceAll("?v=42", "")).toBe(html);
  }
);

test("lehnt fehlende und ungültige Buildnummern ab", () => {
  expect(() => versionAssets("", undefined)).toThrow("numerisch");
  expect(() => versionAssets("", '1"')).toThrow("numerisch");
});
