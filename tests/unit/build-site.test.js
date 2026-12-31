import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { buildSite } from "../../scripts/build-site.mjs";

let output;

const read = (file) => readFileSync(join(output, file), "utf8");

beforeEach(() => {
  output = mkdtempSync(join(tmpdir(), "build-site-"));
});

afterEach(() => {
  rmSync(output, { recursive: true, force: true });
});

describe("Fertige Website", () => {
  test("enthält alle Seiten und nur die nötigen Dateien", async () => {
    await buildSite({ output });

    const pages = readdirSync(".").filter((file) => file.endsWith(".html"));

    expect(readdirSync(output).sort()).toEqual(
      [...pages, "assets", "data", "haushalt", "neuigkeiten.xml", "package.json"].sort()
    );
    expect(readdirSync(join(output, "haushalt")).sort()).toEqual(
      readdirSync("haushalt").filter((file) => file !== ".DS_Store").sort()
    );
  });

  test("enthält jede Datei, die eine Seite lädt", async () => {
    await buildSite({ output });

    for (const page of readdirSync(output).filter((file) => file.endsWith(".html"))) {
      for (const [, file] of read(page).matchAll(/(?:href|src)="((?:assets|haushalt)\/[^"#?]+)/g)) {
        expect(existsSync(join(output, file)), `${page}: ${file}`).toBe(true);
      }
    }
  });

  test("trägt die Buildnummer in Seiten und Footer ein", async () => {
    await buildSite({
      output,
      buildNumber: "42",
      date: new Date("2027-01-10T12:00:00Z")
    });

    expect(read("index.html")).toContain("assets/css/tokens.css?v=42");
    expect(read("haushalt/2027.html")).toContain("../assets/css/tokens.css?v=42");
    expect(JSON.parse(read("data/build-info.json"))).toEqual({
      version: JSON.parse(readFileSync("package.json", "utf8")).version,
      buildNumber: "42",
      buildDate: "10.01.2027"
    });
  });

  test("bleibt ohne Buildnummer unverändert", async () => {
    await buildSite({ output });

    expect(read("index.html")).toBe(readFileSync("index.html", "utf8"));
    expect(existsSync(join(output, "data/build-info.json"))).toBe(false);
  });

  test("entfernt alte Dateien, aber nicht bei einer falschen Buildnummer", async () => {
    writeFileSync(join(output, "alt.html"), "");

    await expect(buildSite({ output, buildNumber: "abc" })).rejects.toThrow(
      "numerisch"
    );
    expect(existsSync(join(output, "alt.html"))).toBe(true);

    await buildSite({ output });
    expect(existsSync(join(output, "alt.html"))).toBe(false);
  });
});
