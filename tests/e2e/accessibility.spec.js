import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/*
 * Automatische Prüfung nach WCAG 2.2 A/AA und bewährten Regeln. Sie findet
 * nur einen Teil möglicher Barrieren und ersetzt keine manuelle Prüfung.
 */
async function expectNoViolations(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags([
      "wcag2a",
      "wcag2aa",
      "wcag21a",
      "wcag21aa",
      "wcag22aa",
      "best-practice"
    ])
    .analyze();

  const summary = violations.map(({ id, help, nodes }) => ({
    id,
    help,
    elements: nodes.map(({ target }) => target.join(" "))
  }));

  expect(summary).toEqual([]);
}

test.describe("Automatische Prüfung auf Barrieren", () => {
  test.beforeEach(async ({ page }) => {
    // Ohne Animationen misst axe die endgültigen Farben.
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("Sitzplan ohne Auswahl", async ({ page }) => {
    await page.goto("/sitzplan.html");
    await expect(page.locator(".faction-area")).toHaveCount(5);
    await expectNoViolations(page);
  });

  test("ausgewählte Fraktionen", async ({ page }) => {
    await page.goto("/sitzplan.html");

    const areas = page.locator(".faction-area");
    await expect(areas).toHaveCount(5);

    for (const area of await areas.all()) {
      await area.click();
      await expect(area).toHaveAttribute("aria-pressed", "true");
      await expectNoViolations(page);
    }
  });

  test("ausgewählte Stadtspitze", async ({ page }) => {
    await page.goto("/sitzplan.html");
    await page.locator(".official.lord-mayor").click();
    await expect(page.locator("#personDetails")).toBeVisible();
    await expectNoViolations(page);
  });

  test("Haushaltsseite mit geöffneter Tabelle", async ({ page }) => {
    await page.goto("/haushalt.html");
    await page.locator(".budget-values > summary").first().click();
    await expect(page.locator(".budget-table").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("Karte der Vorhaben mit gewähltem Ort", async ({ page }) => {
    await page.goto("/vorhabenkarte.html");
    await page.locator(".map-marker").first().click();
    await expect(page.locator("#placeDetails h3")).toBeVisible();
    await expectNoViolations(page);
  });

  for (const year of [2021, 2025, 2027]) {
    test(`Haushalt ${year} mit geöffnetem Bereich`, async ({ page }) => {
      await page.goto(`/haushalt/${year}.html`);
      await page.locator(".area > summary").first().click();
      await page.locator("#budgetFacilities summary").first().click();
      await page.locator("#budgetInvestments summary").first().click();
      await expect(page.locator(".area .budget-table").first()).toBeVisible();
      await expectNoViolations(page);
    });
  }

  test("Übersicht", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#overviewSeatmap")).toBeVisible();
    await expect(page.locator("#overviewBudget")).toBeVisible();
    await expectNoViolations(page);
  });

  test("Sitzungen mit geöffneter Vorlage", async ({ page }) => {
    await page.goto("/sitzungen.html?sitzung=2026-11-26");
    await page.locator("#agenda summary").first().click();
    await page.getByRole("button", { name: "Bauausschuss" }).first().click();
    await page.getByText("Alle Jahre als Tabelle").click();
    await expectNoViolations(page);
  });

  test("Suche mit Treffern", async ({ page }) => {
    await page.goto("/sitzungen.html#suche=Zuschuss");
    await expect(page.locator(".search-result")).toHaveCount(20);
    await expectNoViolations(page);
  });

  test("Seite zur Barrierefreiheit", async ({ page }) => {
    await page.goto("/barrierefreiheit.html");
    await expectNoViolations(page);
  });
});
