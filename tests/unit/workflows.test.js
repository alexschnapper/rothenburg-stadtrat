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
  const branches = (file, event) =>
    [...read(file).match(new RegExp(`\\n {2}${event}:[\\s\\S]*?\\n {4}branches:\\n((?: {6}.*\\n)+)`))[1].matchAll(/- (\S+)/g)]
      .map(([, branch]) => branch);

  expect(branches("tests.yml", "push")).toEqual(["main", "next"]);
  expect(branches("deploy-pages.yml", "workflow_run")).toEqual(["main"]);
});

// Ein fehlerhafter Stand darf weder nach einem Merge noch mit den nächsten
// Terminen online gehen.
test("veröffentlicht nur einen Stand, dessen Tests bestanden sind", () => {
  const deploy = read("deploy-pages.yml");

  expect(deploy).not.toMatch(/\n {2}push:/);
  expect(workflow).toMatch(/^name: Tests\n/);
  expect(deploy).toContain("workflows:\n      - Tests\n");
  expect(deploy).toContain("github.event.workflow_run.conclusion == 'success' &&");
  expect(deploy).toContain("github.event.workflow_run.event == 'push')");
  expect(deploy).toContain("branch=main&event=push&status=success");
  expect(deploy).toContain("ref: ${{ steps.tested.outputs.sha }}");
});

// Ein hängender Download hat schon einen Lauf für 20 Minuten blockiert.
test("bricht einen hängenden Browser-Download ab und versucht es noch einmal", () => {
  const step = job("e2e").match(
    /- name: Browser für Playwright installieren\n([\s\S]*?)(?=\n {6}- name:)/
  )[1];

  expect(step).toMatch(/timeout-minutes: \d\n/);
  expect(step).toContain("for attempt in 1 2; do");
  expect(step).toMatch(/timeout --kill-after=10 180 npx playwright install/);
  expect(step).toMatch(/exit 1$/);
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
