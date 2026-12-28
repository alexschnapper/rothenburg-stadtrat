import { expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

test("veröffentlicht alle HTML-Seiten im Hauptverzeichnis", () => {
  const workflow = readFileSync(
    ".github/workflows/deploy-pages.yml",
    "utf8"
  );
  const copyCommand = workflow
    .split("\n")
    .find((line) => line.includes("cp index.html"));

  const pages = readdirSync(".").filter((file) => file.endsWith(".html"));

  for (const page of pages) {
    expect(copyCommand.split(/\s+/)).toContain(page);
  }

  expect(workflow).toMatch(/cp -R .*\bhaushalt\b.* _site\//);
});
