import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  createYearPage,
  insertYearList
} from "../../scripts/generate-budget-pages.mjs";

const read = (path) => readFileSync(path, "utf8");
const budget = JSON.parse(read("data/budget.json"));
const history = JSON.parse(read("data/budget-history.json"));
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
  expect(insertYearList(overview, budget, history)).toBe(overview);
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

test("frühere Jahre passen sich den Daten an", () => {
  const tiles = (years) =>
    [
      ...insertYearList(read("haushalt.html"), budget, { years })
        .match(/<ul class="earlier-years"[\s\S]*?<\/ul>/)[0]
        .matchAll(/<li[\s\S]*?<\/li>/g)
    ].map(([tile]) =>
      tile
        .replace(/<[^>]+>/g, " ")
        .replaceAll("&nbsp;", " ")
        .replace(/\s+/g, " ")
        .trim()
    );
  const plan = { operating: 30000000, capital: 5000000 };

  expect(
    tiles([
      { year: 2016, plan: null, result: null },
      { year: 2017, plan, result: { operating: 31000000, capital: 5100000 } },
      { year: 2018, plan, result: null }
    ])
  ).toEqual([
    "2020 46,8 Mio. € Ergebnis",
    "2019 49,2 Mio. € Ergebnis",
    "2018 35,0 Mio. € Plan, Ergebnis fehlt noch",
    "2017 36,1 Mio. € Ergebnis",
    "2016 Noch keine Daten"
  ]);
});
