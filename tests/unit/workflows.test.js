import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import playwright from "../../playwright.config.js";

const folder = new URL("../../.github/workflows/", import.meta.url);
const files = readdirSync(folder);
const read = (file) => readFileSync(new URL(file, folder), "utf8");
const workflow = read("tests.yml");
const job = (name) =>
  workflow.match(new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  \\w+:\\n|$)`))[1];

test("prüft jedes Gerät vollständig", () => {
  const parts = {};

  for (const [, project, part, count] of job("e2e").matchAll(
    /project: ([\w-]+),.*shard: (\d)\/(\d)/g
  )) {
    (parts[project] ??= []).push([Number(part), Number(count)]);
  }

  expect(Object.keys(parts).sort()).toEqual(
    playwright.projects.map(({ name }) => name).sort()
  );

  for (const list of Object.values(parts)) {
    expect(list).toEqual(list.map((_, index) => [index + 1, list.length]));
  }
});

// Auf "next" sammeln sich Änderungen. Online geht nur, was auf main liegt.
test("prüft main und next, veröffentlicht aber nur main", () => {
  const pushBranches = (file) =>
    [...read(file).match(/\n {2}push:\n {4}branches:\n((?: {6}.*\n)+)/)[1].matchAll(/- (\S+)/g)]
      .map(([, branch]) => branch);

  expect(pushBranches("tests.yml")).toEqual(["main", "next"]);
  expect(pushBranches("deploy-pages.yml")).toEqual(["main"]);
});

// Nur der Job "tests" ist auf GitHub Pflicht. Ein übersprungener Job gilt
// dort als bestanden, deshalb muss er immer laufen und jedes Ergebnis prüfen.
test("lässt die Pflichtprüfung nur bestehen, wenn alles bestanden ist", () => {
  const jobs = [...workflow.split("\njobs:")[1].matchAll(/\n {2}(\w+):\n/g)]
    .map(([, name]) => name)
    .filter((name) => name !== "tests");
  const required = job("tests");

  expect(required).toContain("name: tests\n");
  expect(required).toContain("if: ${{ always() }}");
  expect(required).toContain(`needs: [${jobs.join(", ")}]`);

  for (const name of jobs) {
    expect(required).toContain(`${name.toUpperCase()}: \${{ needs.${name}.result }}`);
    expect(required).toContain(`test "\${${name.toUpperCase()}}" = "success"`);
  }
});

test.each(files)("%s legt jede Action auf einen Commit fest", (file) => {
  const actions = [...read(file).matchAll(/uses: (.*)/g)].map(([, use]) => use);

  expect(actions.length).toBeGreaterThan(0);

  for (const action of actions) {
    expect(action).toMatch(/^[\w-]+\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  }
});
