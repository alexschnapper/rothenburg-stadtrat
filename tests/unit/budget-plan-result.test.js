import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "vitest";

const read = (path) => readFileSync(path, "utf8");
const investments = JSON.parse(read("data/investments.json"));

// Klassische Skripte ohne Export: gemeinsam ausführen, Funktionen herausgeben
const { planResultProjects, planResultTotals } = runInNewContext(
  `${read("assets/js/budget-common.js")}
  ${read("assets/js/budget-plan-result.js")}
  ({ planResultProjects, planResultTotals });`,
  {}
);

test("Plan und Ergebnis kommen aus den richtigen Haushalten", () => {
  const project = (id, name, spending) => ({ id, name, spending });
  const documents = [
    {
      year: 2022,
      projects: [project("1", "Schule", [9, 100, 9, 9, 9, 9]), project("2", "Weg", [9, 50, 9, 9, 9, 9])]
    },
    {
      year: 2023,
      projects: [project("1", "Grundschule", [80, 9, 9, 9, 9, 9]), project("3", "Halle", [-5, 9, 9, 9, 9, 9])]
    }
  ];
  const projects = planResultProjects({ documents }, 2021);

  expect(projects).toEqual([
    { id: "1", name: "Grundschule", planName: "Schule", plan: 100, result: 80 },
    { id: "2", name: "Weg", planName: "", plan: 50, result: null },
    { id: "3", name: "Halle", planName: "", plan: null, result: -5 }
  ]);
  expect(planResultTotals(projects)).toEqual({ plan: 150, result: 75, share: 50 });
});

/*
 * Gleiche Nummer, anderer Name: von Hand geprüft, dass es dasselbe Vorhaben
 * ist. Kommt nach einem Import ein Eintrag dazu, bitte ebenso prüfen.
 */
test("umbenannte Vorhaben sind geprüft", () => {
  const years = investments.documents.map(({ year }) => year - 2);
  const renamed = years.flatMap((year) =>
    planResultProjects(investments, year)
      .filter(({ planName }) => planName)
      .map(({ id, name, planName }) => `${year} ${id}: ${planName} → ${name}`)
  );

  expect(renamed.sort()).toEqual([
    "2021 7006: Abwasser: ohne Namen (7006) → Abwasser: Wolffstr.",
    "2022 4641: Kinderbetreuung: Kindergärten → Kinderbetreuung: Kita AWO Herterichweg",
    "2022 4644: Kinderbetreuung: Waldkindergarten → Kinderbetreuung: Wald-/Naturkindergarten",
    "2022 6306: Straße: ohne Namen (6306) → Straße: Baugebiet Wolffstraße",
    "2023 7209: Abfallbeseitigung → Bauschutt",
    "2023 7280: Wertstoffhöfe → Wertstoffhof",
    "2024 7009: Abwasser: ohne Namen (7009) → Abwasser: Feuerkessel",
    "2025 5941: Radwanderweg → Radrwege"
  ]);
});
