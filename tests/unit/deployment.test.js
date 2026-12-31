import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const workflow = readFileSync(".github/workflows/deploy-pages.yml", "utf8");

test("veröffentlicht die mit build:site zusammengestellte Website", () => {
  expect(workflow).toContain("npm run build:site -- --build-number");
  expect(workflow).toMatch(/path: _site\n/);
  expect(workflow).not.toMatch(/\bcp /);
});

// Ohne diese Option würde jede Veröffentlichung den Kalender der Stadt abfragen.
test("übernimmt nach einem Push die veröffentlichten Termine", () => {
  const script = readFileSync("scripts/update-meetings.mjs", "utf8");

  for (const option of ["--use-published", "--reuse"]) {
    expect(workflow).toContain(`'${option}'`);
    expect(script).toContain(`args.includes("${option}")`);
  }
});
