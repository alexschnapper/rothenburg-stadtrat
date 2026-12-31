import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const workflow = readFileSync(".github/workflows/deploy-pages.yml", "utf8");

test("veröffentlicht die mit build:site zusammengestellte Website", () => {
  expect(workflow).toContain("npm run build:site -- --build-number");
  expect(workflow).toMatch(/path: _site\n/);
  expect(workflow).not.toMatch(/\bcp /);
});
