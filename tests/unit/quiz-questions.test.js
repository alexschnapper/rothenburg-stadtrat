import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "vitest";
import { SITE_URL } from "../../scripts/site-layout.mjs";

const read = (path) => readFileSync(path, "utf8");
const json = (name) => JSON.parse(read(`data/${name}.json`));

// Klassische Skripte ohne Export: gemeinsam ausführen, Funktionen herausgeben
const quiz = runInNewContext(
  `${["budget-common", "project-sites", "quiz-questions"]
    .map((name) => read(`assets/js/${name}.js`))
    .join("\n")}
  ({ groupProjects, createEstimates, createRound, scoreTimeline, scoreEstimate, findExtreme, formatAmountInput, readAmountInput });`,
  {}
);
const { sites, years } = quiz.groupProjects(
  json("investments"),
  json("project-places")
);
const data = {
  timeline: json("quiz-timeline"),
  estimates: quiz.createEstimates(json("facilities"), sites, years)
};

test("jede Runde hat sechs gültige, verschiedene Fragen", () => {
  for (const mode of ["mixed", "timeline", "estimate"]) {
    for (let round = 0; round < 200; round += 1) {
      const questions = quiz.createRound(mode, data);
      const estimates = questions.filter(({ type }) => type === "estimate");
      const timelines = questions.filter(({ type }) => type === "timeline");
      const names = estimates.map(({ href, name }) => `${href} ${name}`);

      expect(questions).toHaveLength(6);
      expect(new Set(names).size).toBe(names.length);

      for (const { amount, name, comparison } of estimates) {
        expect(amount).toBeGreaterThanOrEqual(10000);
        expect(comparison.name).not.toBe(name);
        expect(estimates.map((entry) => entry.href + entry.name)).not.toContain(
          comparison.href + comparison.name
        );
      }

      for (const { items, answer } of timelines) {
        expect(new Set(items.map(({ meeting }) => meeting.slice(0, 4))).size).toBe(4);
        expect(items).not.toEqual(answer);
        expect(quiz.scoreTimeline(answer)).toBe(3);
      }
    }
  }
});

test("der Zeitstrahl zählt richtig geordnete Paare", () => {
  const [a, b, c, d] = ["2011", "2012", "2013", "2014"].map((year) => ({
    meeting: `${year}-01-01`
  }));

  expect(quiz.scoreTimeline([a, b, c, d])).toBe(3);
  expect(quiz.scoreTimeline([b, a, c, d])).toBe(2);
  expect(quiz.scoreTimeline([b, a, d, c])).toBe(1);
  expect(quiz.scoreTimeline([d, a, b, c])).toBe(1);
  expect(quiz.scoreTimeline([d, c, b, a])).toBe(0);
});

test("die Schätzung zählt nach Abweichung", () => {
  for (const [guess, points] of [
    [100, 3], [110, 3], [90, 3], [111, 2], [75, 2], [126, 1], [50, 1], [151, 0], [1, 0]
  ]) {
    expect(quiz.scoreEstimate(guess, 100), String(guess)).toBe(points);
  }
});

test("das Eingabefeld behält nur Ziffern", () => {
  for (const [text, shown, amount] of [
    ["300000", "300.000", 300000],
    ["300.0001", "3.000.001", 3000001],
    ["300 000 €", "300.000", 300000],
    ["1.234.567,89 Euro", "1.234.567", 1234567],
    ["12abc-+*3", "123", 123],
    ["007", "7", 7],
    ["12345678901", "123.456.789", 123456789],
    ["viel", "", 0],
    ["", "", 0]
  ]) {
    expect(quiz.formatAmountInput(text), text).toBe(shown);
    expect(quiz.readAmountInput(shown), text).toBe(amount);
  }
});

test("erkennt nur extreme Abweichungen", () => {
  expect(quiz.findExtreme(500, 100)).toBe("too-high");
  expect(quiz.findExtreme(499, 100)).toBeNull();
  expect(quiz.findExtreme(21, 100)).toBeNull();
  expect(quiz.findExtreme(20, 100)).toBe("too-low");
});

// Schlägt der Test fehl, braucht das Bild zum Teilen auch einen neuen QR-Code.
test("das Bild zum Teilen nennt die aktuelle Adresse", () => {
  const { QUIZ_URL, QUIZ_CODE } = runInNewContext(
    `${read("assets/js/quiz-share.js")}; ({ QUIZ_URL, QUIZ_CODE });`,
    {}
  );

  expect(QUIZ_URL).toBe(`${SITE_URL}quiz.html`);
  expect(QUIZ_CODE).toHaveLength(33);
  expect(QUIZ_CODE.every((row) => /^[01]{33}$/.test(row))).toBe(true);
});
