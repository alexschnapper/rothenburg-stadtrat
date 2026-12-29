import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  createYearPage,
  insertYearList
} from "../../scripts/generate-budget-pages.mjs";

const read = (path) => readFileSync(path, "utf8");
const budget = JSON.parse(read("data/budget.json"));
const years = budget.documents.map(({ year }) => year);

// Schlägt der Test fehl: npm run generate:pages
test("die Jahresseiten passen zu Daten und Vorlage", () => {
  expect(readdirSync("haushalt").sort()).toEqual(
    years.map((year) => `${year}.html`)
  );

  for (const year of years) {
    expect(read(`haushalt/${year}.html`)).toBe(createYearPage(budget, year));
  }

  const overview = read("haushalt.html");
  expect(insertYearList(overview, budget)).toBe(overview);
});

test("das Inhaltsverzeichnis nennt alle Abschnitte in ihrer Reihenfolge", () => {
  for (const year of years) {
    const page = createYearPage(budget, year);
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
    expect(createYearPage(budget, year).includes("Das ist ein Entwurf")).toBe(
      year === budget.year
    );
  }
});
