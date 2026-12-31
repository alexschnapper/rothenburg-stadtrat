import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const { years, plans } = read("data/budget-history.json");
const format = (value, digits = 0) =>
  value.toLocaleString("de-DE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });

function textOf({ meeting, item }) {
  const { items } = read(`data/agendas/${meeting}.json`);

  return JSON.stringify(items.find(({ number }) => number === item));
}

// Der Nachtrag 2013 und die Ergebnisse ab 2012 stehen nur in PDF-Anlagen.
test("Planzahlen stehen in den Beschlussvorlagen", () => {
  for (const { year, plan, tradeTaxRate, adopted, changes } of years) {
    if (year === 2013 || !plan) {
      continue;
    }

    const text = [adopted, ...changes].map(textOf).join(" ");

    expect(text).toContain(format(plan.operating));
    expect(text).toContain(format(plan.capital));
    expect(text).toContain(`Gewerbesteuer ${tradeTaxRate} v.H.`);
    expect(text).toContain(
      plan.loans === 0 ? "sind nicht vorgesehen" : format(plan.loans)
    );
  }
});

test("das Ergebnis 2011 steht im Sachverhalt der Jahresrechnung", () => {
  const { result } = years[0];
  const text = textOf(result);

  expect(text).toContain(format(result.operating, 2));
  expect(text).toContain(format(result.capital, 2));
});

test("die Summen entsprechen den Gesamthaushalten der Jahresrechnungen", () => {
  const totals = years
    .filter(({ year }) => year <= 2015)
    .map(({ plan, result }) => [
      plan.operating + plan.capital,
      Math.round(result.operating + result.capital)
    ]);

  // Abweichungen im Original: 2014 steht als Plansumme 42.937.739, die Teile
  // ergeben 42.393.739. 2015 sind die Teile gerundet, Summe dort 45.344.719.
  expect(totals).toEqual([
    [34511468, 34419727],
    [35476569, 39077567],
    [43405298, 43778515],
    [42393739, 37252034],
    [47365174, 45344720]
  ]);
});

test("Ergebnis, Schulden und Rücklage liegen für alle Jahre vor", () => {
  expect(
    years
      .filter(({ result, debt, reserves }) => [result, debt, reserves].includes(null))
      .map(({ year }) => year)
  ).toEqual([]);
});

// Schlüsselzuweisung und Kreisumlage sind nur teilweise belegt und fehlen dann.
test("jede Kennzahl nennt Plan, Sitzung und Seite", () => {
  for (const { year, figures } of years) {
    expect(Object.keys(figures)).toEqual([
      "tradeTax",
      "personnel",
      "stateGrants",
      "districtLevy",
      "investments"
    ]);

    for (const [id, figure] of Object.entries(figures)) {
      if (!figure) {
        continue;
      }

      // Zur Kreisumlage 2018 ist nur das Ergebnis bekannt.
      if (id === "districtLevy") {
        expect(figure.result).toBeGreaterThan(0);
      } else {
        expect(figure.plan).toBeGreaterThanOrEqual(0);
      }

      expect(figure.meeting > `${year}-01-01`).toBe(true);
      expect(figure.page).toBeGreaterThan(0);
    }
  }
});

test("Investitionen sind nie höher als der Vermögenshaushalt", () => {
  for (const { plan, result, figures } of years) {
    if (figures.investments) {
      expect(figures.investments.plan).toBeLessThanOrEqual(plan.capital);
      expect(figures.investments.result).toBeLessThanOrEqual(result.capital);
    }
  }
});

test("der Plan 2019 entspricht dem verabschiedeten Haushalt", () => {
  const [plan] = plans;
  const text = textOf({ meeting: "2019-03-28", item: "2" });

  expect(plans.map(({ year }) => year)).toEqual([2019]);
  expect(text).toContain(format(plan.operating.expenses.total));
  expect(text).toContain(format(plan.capital.expenses.total));
});
