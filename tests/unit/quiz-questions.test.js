import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "vitest";

const read = (path) => readFileSync(path, "utf8");
const json = (name) => JSON.parse(read(`data/${name}.json`));

// Klassische Skripte ohne Export: gemeinsam ausführen, Funktionen herausgeben
const quiz = runInNewContext(
  `${["budget-common", "project-sites", "project-map-view", "quiz-questions"]
    .map((name) => read(`assets/js/${name}.js`))
    .join("\n")}
  ({ groupProjects, createEstimates, createRound, scoreTimeline, scoreChoice, createChoices, createLocations, scoreDistance, distanceBetween, describeLocation });`,
  {}
);
const { sites, years } = quiz.groupProjects(
  json("investments"),
  json("project-places")
);
const data = {
  timeline: json("quiz-timeline"),
  estimate: quiz.createEstimates(json("facilities"), sites, years),
  location: quiz.createLocations(sites, years, json("project-map").views[0])
};

test("jede Runde hat sechs gültige, verschiedene Fragen", () => {
  for (const mode of ["mixed", "timeline", "estimate", "location"]) {
    for (let round = 0; round < 200; round += 1) {
      const questions = quiz.createRound(mode, data);
      const estimates = questions.filter(({ type }) => type === "estimate");
      const timelines = questions.filter(({ type }) => type === "timeline");
      const locations = questions.filter(({ type }) => type === "location");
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

      expect(new Set(locations.map(({ name }) => name)).size).toBe(locations.length);

      for (const { name, choices } of locations) {
        expect(choices.filter((choice) => choice.name === name)).toHaveLength(1);
        expect(new Set(choices.map(({ location }) => location)).size).toBe(3);
      }

      for (const { items, answer } of timelines) {
        expect(new Set(items.map(({ meeting }) => meeting.slice(0, 4))).size).toBe(4);
        expect(items).not.toEqual(answer);
        expect(quiz.scoreTimeline(answer)).toBe(3);
      }
    }
  }
});

test("die gemischte Runde wechselt zwischen allen drei Spielen", () => {
  expect(quiz.createRound("mixed", data).map(({ type }) => type)).toEqual([
    "timeline", "estimate", "location", "timeline", "estimate", "location"
  ]);
});

test("Lage und Abstand sind richtig beschrieben und bewertet", () => {
  const roedertor = data.location.find(({ name }) => name === "Rödertor");
  const klingentor = data.location.find(({ name }) => name === "Klingentor");

  expect(roedertor.location).toBe("rund 350 m östlich vom Marktplatz");
  expect(klingentor.location).toBe("rund 400 m nordwestlich vom Marktplatz");
  expect(quiz.describeLocation({ lat: 49.3773, lon: 10.179 })).toBe(
    "direkt am Marktplatz"
  );
  // Ein Tausendstel Breitengrad sind rund 111 Meter.
  expect(
    quiz.distanceBetween({ lat: 49.377, lon: 10.18 }, { lat: 49.378, lon: 10.18 })
  ).toBeCloseTo(111.3, 0);
  expect([0, 200, 201, 500, 501, 1000, 1001, Infinity].map(quiz.scoreDistance)).toEqual(
    [3, 3, 2, 2, 1, 1, 0, 0]
  );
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

test("drei gerundete Beträge, einer davon richtig", () => {
  const places = new Set();

  for (let round = 0; round < 500; round += 1) {
    for (const amount of [10000, 40000, 268814.88, 9870000]) {
      const { choices, correct } = quiz.createChoices(amount);
      const [low, middle, high] = choices;

      places.add(correct);
      expect(Math.abs(choices[correct] / amount - 1)).toBeLessThan(0.05);
      expect(middle / low).toBeGreaterThan(1.4);
      expect(high / middle).toBeGreaterThan(1.4);
    }
  }

  expect(places.size).toBe(3);
});

test("neben dem richtigen Betrag gibt es noch einen Punkt", () => {
  expect(quiz.scoreChoice(1, 1)).toBe(3);
  expect(quiz.scoreChoice(0, 1)).toBe(1);
  expect(quiz.scoreChoice(2, 1)).toBe(1);
  expect(quiz.scoreChoice(0, 2)).toBe(0);
});

test("der Dateiname des Bildes enthält Datum und Uhrzeit", () => {
  const shareFileName = runInNewContext(
    `${read("assets/js/quiz-share.js")}; shareFileName;`,
    {}
  );

  expect(shareFileName(new Date(2027, 0, 5, 9, 7))).toBe(
    "quiz.rothenburg.digital-2027-01-05-0907.png"
  );
});

// Schlägt der Test fehl, braucht das Bild zum Teilen auch einen neuen QR-Code.
test("das Bild zum Teilen nennt die aktuelle Adresse", () => {
  const { QUIZ_URL, QUIZ_CODE, QUIZ_ICON } = runInNewContext(
    `${read("assets/js/quiz-share.js")}; ({ QUIZ_URL, QUIZ_CODE, QUIZ_ICON });`,
    {}
  );

  expect(QUIZ_URL).toBe("https://quiz.rothenburg.digital/");
  expect(read("assets/images/icon-quiz.svg")).toContain(`d="${QUIZ_ICON}"`);
  expect(QUIZ_CODE).toHaveLength(29);
  expect(QUIZ_CODE.every((row) => /^[01]{29}$/.test(row))).toBe(true);
});
