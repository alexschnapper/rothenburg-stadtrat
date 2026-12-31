import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const readData = (name) =>
  JSON.parse(readFileSync(`data/${name}.json`, "utf8"));
const budget = readData("budget");
const history = readData("budget-history");
const YEARS = Array.from(
  { length: budget.year - history.years[0].year + 1 },
  (_, index) => history.years[0].year + index
);

const investments = readData("investments");

/*
 * Nur hier darf statt eines Rings eine Begründung stehen: bei Vergleichen und
 * bei sehr wenigen Einträgen. Alles andere zeigt Teile eines Ganzen und braucht
 * einen Ring, außer die Daten enthalten negative Beträge.
 */
const REASON_ALLOWED = [
  "budgetSurplus",
  "budgetPlanResult",
  "budgetChanges",
  "budgetGrants"
];

// Ohne Ring und ohne Begründung, jeweils mit Grund
const EXCEPTIONS = {
  budgetFinance: "ein einzelner Bereich",
  overviewTitle: "Tabelle mit Plan und Ergebnis",
  figuresTitle: "Tabelle mit einzelnen Einnahmen und Ausgaben"
};

const KINDS = ["result", "plan", "draft"];
const latestEntry = (year) =>
  KINDS.map((kind) =>
    budget.entries.find((item) => item.year === year && item.kind === kind)
  ).find(Boolean);

// Listen, die wegen negativer Beträge in den Daten keinen Ring haben können
function negativeLists(year) {
  const entry = latestEntry(year);

  if (!entry) {
    return [];
  }

  const documentYear = year + { result: 2, plan: 1, draft: 0 }[entry.kind];
  const { projects } = investments.documents.find(
    (document) => document.year === documentYear
  );

  return [
    ...(entry.capital.expenses.areas.slice(0, 9).some((value) => value < 0)
      ? ["budgetInvestmentAreas"]
      : []),
    ...(projects.some(({ spending }) => spending[year - documentYear + 2] < 0)
      ? ["budgetInvestments"]
      : [])
  ];
}

// Ausgaben der neun Aufgabenbereiche, die Finanzwirtschaft steht getrennt
function expectedTotal(year, part) {
  const { areas } = history.years.find((entry) => entry.year === year) ?? {};
  const entry = areas ?? latestEntry(year);
  const total = entry[part].expenses.areas
    .slice(0, 9)
    .reduce((sum, value) => sum + value, 0);

  return (total / 1e6).toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

async function openYear(page, year) {
  await page.goto(`/haushalt/${year}.html`);
  await expect(page.locator("main h1")).toHaveText(`Haushalt ${year}`);

  if (year >= 2019) {
    await expect(page.locator("#budgetContent")).toBeVisible();
  } else if (history.years.find((entry) => entry.year === year).areas) {
    await expect(page.locator(".view-switch")).toHaveCount(2);
  }
}

async function openSection(page, year, title) {
  await page.goto(`/haushalt/${year}.html`);
  await expect(page.locator("#budgetContent")).toBeVisible();

  return page.locator("section.budget-card", {
    has: page.locator(`#${title}`)
  });
}

const showRing = (section) =>
  section.getByRole("button", { name: "Ring" }).click();

test.describe("Ringe im Haushalt", () => {
  test("lassen sich statt der Balken anzeigen", async ({ page }) => {
    const section = await openSection(page, 2027, "areasTitle");
    const group = section.getByRole("group", {
      name: "Darstellung: Laufender Betrieb nach Aufgaben"
    });

    await expect(group.getByRole("button", { name: "Balken" })).toHaveAttribute("aria-pressed", "true");
    await expect(section.locator(".ring")).toBeHidden();
    await showRing(section);
    await expect(section.locator("#budgetAreas")).toBeHidden();
    await expect(section.locator(".ring-main")).toHaveText("35,22");
    await expect(section.locator(".ring-button")).toHaveCount(5);
    await expect(section.locator(".ring-button").first()).toContainText(
      "Öffentliche Einrichtungen, Wirtschaftsförderung 30,4\u00a0% · 10,70\u00a0Mio.\u00a0€"
    );
    await group.getByRole("button", { name: "Balken" }).click();
    await expect(section.locator("#budgetAreas")).toBeVisible();
  });

  test("zeigen Prozent und Euro beim Überfahren", async ({ page, isMobile }) => {
    test.skip(isMobile, "Überfahren gibt es nur mit der Maus");

    const section = await openSection(page, 2027, "areasTitle");
    await showRing(section);
    await section.locator(".ring-button").nth(1).hover();
    await expect(section.locator(".ring-main")).toHaveText("16,7\u00a0%");
    await expect(section.locator(".ring-sub")).toHaveText("5,88\u00a0Mio.\u00a0€");
    await expect(section.locator(".ring-slice").nth(1)).toHaveClass(/is-active/);
    await page.mouse.move(0, 0);
    await expect(section.locator(".ring-main")).toHaveText("35,22");
  });

  test("öffnen Details aus Ring und Legende", async ({ page }) => {
    const section = await openSection(page, 2027, "areasTitle");
    await showRing(section);

    const ring = section.locator(".ring");
    const width = (await ring.boundingBox()).width;
    // Mitte des ersten Stücks, rechts oben
    await ring.scrollIntoViewIfNeeded();
    const box = await ring.boundingBox();
    await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.27);

    const detail = section.locator(".ring-detail");
    await expect(detail.getByRole("heading")).toHaveText([
      "Öffentliche Einrichtungen, Wirtschaftsförderung",
      "Verlauf: laufender Betrieb",
      "Verlauf: Vermögenshaushalt, vor allem Investitionen"
    ]);
    await expect(detail).toBeInViewport();
    expect((await ring.boundingBox()).width).toBeLessThan(width);

    const rest = section.locator(".ring-button").last();
    await rest.click();
    await expect(rest).toHaveAttribute("aria-expanded", "true");
    await expect(detail.locator(".area")).toHaveCount(5);
    await detail.getByRole("button", { name: "Details schließen" }).click();
    await expect(detail).toBeHidden();
    await expect(rest).toBeFocused();
  });

  test("lassen sich mit der Tastatur bedienen", async ({ page }) => {
    const section = await openSection(page, 2027, "areasTitle");
    await showRing(section);

    const button = section.locator(".ring-button").nth(2);
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(section.locator(".ring-detail")).toBeVisible();
    await expect(button).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(section.locator(".ring-detail")).toBeHidden();
    await expect(button).toBeFocused();
  });

  test("gibt es zu allen Anteilen des neuesten Haushalts", async ({ page }) => {
    await page.goto("/haushalt/2027.html");
    await expect(page.locator("#budgetContent")).toBeVisible();
    await expect(page.locator(".view-switch")).toHaveCount(8);

    for (const button of await page.getByRole("button", { name: "Ring" }).all()) {
      await button.click();
    }

    for (const legend of await page.locator(".ring-legend").all()) {
      const shares = await legend.locator("strong").allTextContents();
      const sum = shares.reduce(
        (total, share) => total + Number(share.replace(",", ".").replace("\u00a0%", "")),
        0
      );

      expect(Math.abs(sum - 100)).toBeLessThan(0.4);
    }

    // Dieser Satz zählt nach den zehn Balken und passt nicht zum Ring.
    await expect(page.locator("#budgetInvestmentsRest")).toBeHidden();

    const sources = page.locator("section.budget-card", {
      has: page.locator("#budgetGrantSources")
    });
    await sources.locator(".ring-button").first().click();
    await expect(sources.locator(".ring-detail table")).toContainText("Zusammen");
  });

  test("fehlen in keinem Jahr, wo Teile ein Ganzes ergeben", async ({ page }) => {
    for (const year of YEARS) {
      await openYear(page, year);

      const lists = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".budget-areas, .budget-table:has(.history-bars), .budget-table:has(#budgetChangeGroups)"
          )
        ]
          .filter(
            (list) =>
              !list.closest(".ring-view") &&
              (list.matches(":has(#budgetChangeGroups)") ||
                list.querySelector("[class*='-bar']"))
          )
          .map((list) => {
            let previous = list.previousElementSibling;

            if (previous?.matches(".budget-legend")) {
              previous = previous.previousElementSibling;
            }

            return {
              id: list.id || list.getAttribute("aria-labelledby"),
              hasRing: Boolean(list.nextElementSibling?.matches(".ring-view")),
              hasReason: Boolean(
                previous?.matches(".ring-note") &&
                  previous.textContent.startsWith("Nur als Balken: ")
              )
            };
          })
      );
      const withReason = [...REASON_ALLOWED, ...negativeLists(year)];
      const wrong = lists
        .filter(({ id }) => !(id in EXCEPTIONS))
        .filter(({ id, hasRing, hasReason }) =>
          withReason.includes(id) ? !hasReason : !hasRing
        )
        .map(({ id }) => id);

      expect(wrong, `Ring oder Begründung fehlt: ${year}`).toEqual([]);
    }
  });

  test("zeigen dieselben Summen und Anteile wie Daten und Balken", async ({
    page
  }) => {
    for (const year of YEARS.filter((value) => value >= 2018)) {
      await openYear(page, year);

      for (const [titleId, part] of year < 2019
        ? [["operatingAreasTitle", "operating"], ["capitalAreasTitle", "capital"]]
        : [["areasTitle", "operating"], ["investmentAreasTitle", "capital"]]) {
        const view = page.locator(
          `#${titleId} ~ .ring-view, #${titleId} ~ * > .ring-view`
        ).first();

        // Bei negativen Beträgen gibt es keinen Ring, das prüft der Test oben.
        if ((await view.count()) === 0) {
          continue;
        }

        await expect(view.locator(".ring-main"), `${year}: ${part}`).toHaveText(
          expectedTotal(year, part)
        );
      }

      // Jeder benannte Teil hat im Ring denselben Betrag wie bei den Balken,
      // und denselben Anteil, soweit die Balken ihn nennen.
      const differences = await page.evaluate(() =>
        [...document.querySelectorAll("ul.budget-areas + .ring-view")].flatMap(
          (view) => {
            const bars = [...view.previousElementSibling.children].map(
              (item) => item.querySelector(".area-head").textContent
            );
            const hasShares = bars.some((text) => text.includes("%"));

            return [...view.querySelectorAll(".ring-button")]
              .slice(0, -1)
              .map((button) => {
                const share = button.querySelector("strong").textContent;
                const amount = button.textContent.split(`${share} · `)[1];

                return { share, amount: amount.trim() };
              })
              .filter(
                ({ share, amount }) =>
                  !bars.some(
                    (text) =>
                      text.includes(amount) && (!hasShares || text.includes(share))
                  )
              );
          }
        )
      );

      expect(differences, `Anteile ${year}`).toEqual([]);
    }
  });

  test("zeigen den Einsatz pro Person und nennen den Überschuss", async ({
    page
  }) => {
    const section = await openSection(page, 2027, "perResidentTitle");

    await showRing(section);
    await expect(section.locator(".ring-main")).toHaveText("1.326");
    await expect(section.locator(".ring-view > .ring-note")).toHaveText(
      "100 Prozent sind 1.326,44\u00a0€ pro Person. Davon geht noch der Überschuss " +
      "anderer Bereiche ab: 85,74\u00a0€. Zusammen bleiben 1.240,71\u00a0€."
    );
    await section.getByRole("button", { name: /Soziale Sicherung/ }).click();
    await expect(section.locator(".ring-detail table")).toContainText("200");
  });

  test("zeigen die Einrichtungen und die geplanten Investitionen", async ({
    page
  }) => {
    const facilities = await openSection(page, 2027, "facilitiesTitle");

    await showRing(facilities);
    await expect(facilities.locator(".ring-button")).toHaveCount(6);
    await facilities.locator(".ring-button").last().click();
    await expect(facilities.locator(".ring-detail .budget-areas > li")).toHaveCount(14);

    const changes = page.locator("section.budget-card", {
      has: page.locator("#projectChangesTitle")
    });
    const total = changes
      .getByRole("row", { name: /^Alle Vorhaben/ })
      .getByRole("cell")
      .nth(1);
    await expect(total).toHaveText("11.910.760\u00a0€");
    await showRing(changes);
    await expect(changes.locator(".ring-main")).toHaveText("11,91");
    await expect(changes.locator("#budgetChangeGroups")).toBeHidden();
    await changes.getByRole("button", { name: /^\d* ?Höherer Betrag/ }).click();
    await expect(changes.locator(".ring-detail table")).toContainText("Entwurf 2026");
  });

  test("ergänzen die Tabellen für 2018", async ({ page }) => {
    await openYear(page, 2018);

    const table = page.getByRole("table", { name: /^Laufender Betrieb/ });
    await expect(table).toBeVisible();
    await page.getByRole("button", { name: "Ring" }).first().click();
    await expect(table).toBeHidden();

    const view = page.locator(".ring-view").first();
    await view.getByRole("button", { name: /Öffentliche Einrichtungen/ }).click();
    await expect(view.locator(".ring-detail")).toContainText("8.735.578");
    await view.locator(".ring-button").last().click();
    await expect(view.locator(".ring-detail .area-static")).toHaveCount(5);
  });

  test("entfallen bei negativen Beträgen mit Begründung", async ({ page }) => {
    const section = await openSection(page, 2023, "investmentAreasTitle");

    await expect(section.getByRole("button", { name: "Ring" })).toHaveCount(0);
    await expect(section).toContainText("Nur als Balken");
    await expect(section.locator("#budgetInvestmentAreas > li")).toHaveCount(9);
  });

  for (const width of [320, 768, 1024]) {
    test(`passen mit Details auf ${width} Pixel Breite`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/haushalt/2027.html");
      await expect(page.locator("#budgetContent")).toBeVisible();

      for (const button of await page.getByRole("button", { name: "Ring" }).all()) {
        await button.click();
      }

      for (const ring of await page.locator(".ring-chart").all()) {
        await ring.locator(".ring-button").first().click();
      }

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(width);
    });
  }
});
