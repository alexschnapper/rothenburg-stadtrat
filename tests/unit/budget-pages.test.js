import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  createYearPage,
  insertYearList,
  pageYears
} from "../../scripts/generate-budget-pages.mjs";

const read = (path) => readFileSync(path, "utf8");
const budget = JSON.parse(read("data/budget.json"));
const history = JSON.parse(read("data/budget-history.json"));
const years = pageYears(budget, history);
const detailed = years.filter((year) => year >= 2019);

// Schlägt der Test fehl: npm run generate:pages
test("die Jahresseiten passen zu Daten und Vorlage", () => {
  expect(readdirSync("haushalt").sort()).toEqual(
    years.map((year) => `${year}.html`)
  );

  for (const year of years) {
    expect(read(`haushalt/${year}.html`)).toBe(createYearPage(budget, history, year));
  }

  const overview = read("haushalt.html");
  expect(insertYearList(overview, budget, history)).toBe(overview);
});

test("das Inhaltsverzeichnis nennt alle Abschnitte in ihrer Reihenfolge", () => {
  for (const year of detailed) {
    const page = createYearPage(budget, history, year);
    const links = [...page.matchAll(/<li><a href="#([^"]+)">([^<]+)</g)];
    const sections = [...page.matchAll(/<h2 id="([^"]+)">/g)]
      .map(([, id]) => id)
      .filter((id) => id !== "contentsTitle")
      .filter((id) => year >= 2022 || id !== "yearEndTitle");

    expect(links.map(([, id]) => id)).toEqual(sections);
    expect(links[0][2]).toBe("Überblick");
  }
});

test("nur der aktuelle Haushalt ist als Entwurf gekennzeichnet", () => {
  for (const year of years) {
    expect(createYearPage(budget, history, year).includes("Das ist ein Entwurf")).toBe(
      year === budget.year
    );
  }
});

test("jedes Jahr mit Zahlen hat eine Seite", () => {
  expect(years[0]).toBe(2011);
  expect(years).toHaveLength(budget.year - 2011 + 1);
});

test("Seiten vor 2019 nennen Lücken und die Quelle", () => {
  const page = (year) =>
    createYearPage(budget, history, year).replaceAll("&nbsp;", " ");

  // Es fehlen nur die Pläne der Kreisumlage und der Aufgabenbereiche.
  expect(page(2018).match(/fehlt noch/g)).toHaveLength(2);
  expect(page(2018)).toContain("6.321.236 €");
  expect(page(2018).match(/Bau- und Wohnungswesen, Verkehr/g)).toHaveLength(2);
  expect(page(2018)).toContain("−451.000 €");
  expect(page(2017)).not.toContain("areasTitle");
  expect(page(2018)).toContain("47.996.514 €");
  expect(page(2018)).toContain(
    "24.10.2019 (PDF-Seiten 211, 212) und vom 24.09.2020 (PDF-Seiten 74, 91)"
  );
  expect(page(2018)).toContain("9.523.433 €");
  // Es fehlt nur das Ergebnis der Schlüsselzuweisung.
  expect(page(2017).match(/fehlt noch/g)).toHaveLength(1);
  expect(page(2017)).toContain("31.01.2019 (PDF-Seiten 22, 23, 24)");
  expect(page(2017)).toContain("enthält im Original einen Tippfehler");
  expect(page(2016)).not.toContain("Tippfehler");
  expect(page(2017)).toContain("36.543.722 €");
  expect(page(2017)).toContain("+919.479 €");
  expect(page(2017)).toContain("?sitzung=2019-01-31#top-5");
  expect(page(2017)).not.toContain("budget-year.js");
});

test("die Liste der Lücken passt sich den Daten an", () => {
  const missing = (years) =>
    [
      ...insertYearList(read("haushalt.html"), budget, { years, yearEnds: [{ year: 2020 }] })
        .match(/<ul class="missing-data"[\s\S]*?<\/ul>/)[0]
        .matchAll(/<strong>(.*?)<\/strong>\s*<span>(.*?)<\/span>/g)
    ].map(([, label, list]) => `${label}: ${list}`);
  const plan = { operating: 30000000, capital: 5000000 };

  expect(
    missing([
      { year: 2016, plan: null, result: null, debt: null, reserves: null },
      { year: 2017, plan, result: plan, debt: 1, reserves: 1 },
      { year: 2018, plan, result: null, debt: null, reserves: null }
    ])
  ).toEqual([
    "Haushalt: 2016",
    "Ergebnis: 2018",
    "Schulden und Rücklage am Jahresende: 2016, 2018, 2019, 2021",
    "Kreisumlage: 2016 bis 2018",
    "Plan nach Aufgabenbereichen: 2019",
    "Plan der Einrichtungen und Vorhaben: 2019",
    "Aufgabenbereiche: 2016 bis 2018",
    "Einrichtungen und einzelne Vorhaben: 2016 bis 2018"
  ]);
});
