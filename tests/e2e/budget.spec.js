import { expect, test } from "@playwright/test";

async function open(page) {
  await page.goto("/haushalt.html");
  await expect(page.locator("#budgetContent")).toBeVisible();
}

test.describe("Haushaltsseite", () => {
  test("ist vom Sitzplan aus erreichbar", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Haushalt ansehen" }).click();

    await expect(page.locator("h1")).toHaveText("Haushalt 2027");
    await expect(page.locator("#budgetContent")).toBeVisible();
  });

  test("kennzeichnet den Entwurf und nennt die Eckwerte", async ({ page }) => {
    await open(page);

    await expect(page.getByText("Das ist ein Entwurf.")).toBeVisible();
    await expect(page.locator("#budgetTotals")).toContainText("64,2\u00a0Mio.");
    await expect(
      page.getByRole("row", { name: /Kreisumlage/ })
    ).toContainText("+3.333.000\u00a0€");
    await expect(page.locator("#budgetDocuments li")).toHaveCount(7);
  });

  test("sortiert die Bereiche nach Ausgaben", async ({ page }) => {
    await open(page);

    const names = page.locator("#budgetAreas .area-name");
    await expect(names).toHaveCount(9);
    await expect(names.first()).toContainText("Öffentliche Einrichtungen");
    await expect(names.last()).toContainText("Gesundheit");
    await expect(page.locator("#budgetFinance .area")).toHaveCount(1);
  });

  test("zeigt Verlauf und Tabelle per Tastatur", async ({ page }) => {
    await open(page);

    const area = page.locator(".area").filter({ hasText: "Soziale Sicherung" });
    await area.locator("> summary").focus();
    await page.keyboard.press("Enter");

    const chart = area.locator(".chart").first();
    await expect(chart).toBeVisible();
    await expect(chart.locator(".chart-bar")).toHaveCount(12);

    await area.locator(".budget-values > summary").focus();
    await page.keyboard.press("Enter");
    await expect(
      area.getByRole("row", { name: /2025 \(Ergebnis\)/ })
    ).toContainText("5.374.971");
  });

  test("nennt den Wert einer angetippten Säule", async ({ page }) => {
    await open(page);

    const chart = page.locator("#budgetComparison .chart").nth(1);
    await chart.locator(".chart-group").nth(4).click();
    await expect(chart.locator(".chart-readout")).toHaveText(
      "2024: Plan 15,89\u00a0Mio.\u00a0€ · Ergebnis 9,11\u00a0Mio.\u00a0€"
    );
  });

  test("zeichnet negative Ergebnisse unter der Nulllinie", async ({ page }) => {
    await open(page);

    const area = page.locator(".area").filter({ hasText: "Wissenschaft" });
    await area.locator("> summary").click();

    const { bar, zero } = await area
      .locator(".chart")
      .nth(1)
      .evaluate((chart) => ({
        bar: chart.querySelectorAll(".chart-bar")[2].getBoundingClientRect().top,
        zero: [...chart.querySelectorAll(".chart-line")]
          .at(-1)
          .getBoundingClientRect().top
      }));
    expect(Math.abs(bar - zero)).toBeLessThanOrEqual(2);
  });

  test("zeigt die größten Investitionen mit Einzelposten", async ({ page }) => {
    await open(page);

    const projects = page.locator("#budgetInvestments .area");
    await expect(projects).toHaveCount(10);

    // Eine interne Buchung von 6,3 Mio. Euro darf nicht oben stehen.
    await expect(page.locator("#budgetInvestments")).not.toContainText(
      "Wohnungsbauförderung"
    );

    const hall = projects.filter({ hasText: "Reichsstadthalle" });
    await expect(hall).toContainText("Ausgaben 2,85\u00a0Mio.\u00a0€");
    await hall.locator("summary").click();
    await expect(hall.locator(".chart-bar")).toHaveCount(6);
    await expect(
      hall.getByRole("row", { name: /StBauF - Ausführung/ })
    ).toContainText("1.050.000");
    await expect(hall.locator(".budget-legend li")).toHaveCount(3);
  });

  test("meldet fehlende Daten", async ({ page }) => {
    await page.route("**/data/budget.json", (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/haushalt.html");

    await expect(page.locator("#budgetError")).toBeVisible();
    await expect(page.locator("#budgetContent")).toBeHidden();
  });

  for (const width of [320, 375, 768, 844]) {
    test(`passt auf ${width} Pixel Breite`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page);
      await page.locator(".area > summary").first().click();
      await page.locator(".area .budget-values > summary").first().click();

      const { overflow, heights } = await page.evaluate(() => ({
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        heights: [...document.querySelectorAll(".budget-page summary")]
          .map((element) => element.getBoundingClientRect().height)
          .filter((height) => height > 0)
      }));

      expect(overflow).toBeLessThanOrEqual(0);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Seiten der Haushaltsjahre", () => {
  test("sind über die Übersicht und untereinander erreichbar", async ({
    page
  }) => {
    await open(page);

    const years = page.getByRole("navigation", {
      name: "Einzelne Haushaltsjahre"
    });
    await expect(years.getByRole("link")).toHaveCount(7);
    await years.getByRole("link", { name: "2024" }).click();
    await expect(page.locator("h1")).toHaveText("Haushalt 2024");
    await expect(page.locator("[aria-current=page]")).toHaveText("2024");

    await page.getByRole("link", { name: "Haushalt 2025" }).click();
    await expect(page.locator("h1")).toHaveText("Haushalt 2025");

    await page.getByRole("link", { name: "Zurück zur Haushaltsübersicht" }).click();
    await expect(page.locator("h1")).toHaveText("Haushalt 2027");
  });

  test("vergleichen Entwurf, Plan und Ergebnis", async ({ page }) => {
    await page.goto("/haushalt/2025.html");

    const row = page.getByRole("row", { name: /Gewerbesteuer/ });
    await expect(row.getByRole("cell")).toHaveText([
      "8.900.000\u00a0€",
      "10.900.000\u00a0€",
      "17.386.449\u00a0€"
    ]);
    await expect(page.locator("#budgetYearEnd")).toContainText("1.465\u00a0€");
    await expect(page.locator("#budgetAreas .area")).toHaveCount(9);
  });

  for (const [year, kinds, hasYearEnd] of [
    [2021, ["Entwurf", "Plan", "Ergebnis"], false],
    [2026, ["Entwurf", "Plan"], true],
    [2027, ["Entwurf"], true]
  ]) {
    test(`zeigen für ${year} nur vorhandene Angaben`, async ({ page }) => {
      await page.goto(`/haushalt/${year}.html`);
      await expect(page.locator("#budgetContent")).toBeVisible();

      await expect(page.locator("#budgetYearHead th")).toHaveText([
        "Ausgaben und Eckwerte",
        ...kinds
      ]);
      await expect(page.locator("#overviewTitle")).toHaveText(
        `Überblick: ${kinds.at(-1)}`
      );
      await expect(page.locator("#budgetYearEnd")).toBeVisible({
        visible: hasYearEnd
      });
    });
  }

  test("nennen die Investitionen des Jahres", async ({ page }) => {
    await page.goto("/haushalt/2025.html");

    const projects = page.locator("#budgetInvestments .project");
    await expect(projects).toHaveCount(10);
    await expect(projects.first()).toContainText("Grundschule");
    await expect(
      page.getByRole("row", { name: /^Investitionen/ }).getByRole("cell")
    ).toHaveCount(3);

    await page.getByText("Alle Vorhaben als Tabelle").click();
    await expect(
      page.getByRole("columnheader", { name: "Seite im PDF 2027" })
    ).toBeVisible();
  });

  test("passen auf schmale Bildschirme", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/haushalt/2025.html");
    await page.locator(".area > summary").first().click();

    const { overflow, heights } = await page.evaluate(() => ({
      overflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      heights: [...document.querySelectorAll(".budget-years a")].map(
        (element) => element.getBoundingClientRect().height
      )
    }));

    expect(overflow).toBeLessThanOrEqual(0);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  });
});
