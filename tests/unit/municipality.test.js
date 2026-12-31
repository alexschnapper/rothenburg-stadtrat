import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { municipality } from "../../scripts/municipality.mjs";

const read = (path) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// Diese Dateien können die Konfiguration nicht lesen.
test("Dateien außerhalb der Konfiguration nennen dieselben Adressen", () => {
  const { siteUrl, repositoryUrl, councilSystemUrl } = municipality;
  const { repository, homepage } = JSON.parse(read("package.json"));

  expect(repository.url).toBe(`git+${repositoryUrl}.git`);
  expect(homepage).toBe(`${repositoryUrl}#readme`);
  expect(read(".github/ISSUE_TEMPLATE/config.yml")).toContain(siteUrl);
  expect(read(".github/ISSUE_TEMPLATE/missing_documents.yml")).toContain(
    councilSystemUrl
  );
  expect(read("sitzungen.html")).toContain(`href="${councilSystemUrl}"`);
  expect(read("haushalt.html")).toContain(`href="${councilSystemUrl}`);
});
