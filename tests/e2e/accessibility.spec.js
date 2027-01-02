import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/*
 * Automatische Prüfung nach WCAG 2.2 A/AA und bewährten Regeln. Sie findet
 * nur einen Teil möglicher Barrieren und ersetzt keine manuelle Prüfung.
 */
async function expectNoViolations(page, area = "html") {
  const { violations } = await new AxeBuilder({ page })
    .include(area)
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

  test("Seite zum Stadtrat", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await page.locator("#ausschuss-bau summary").click();
    await expectNoViolations(page);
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
    await expect(page.locator("#budgetContent")).toBeVisible();
    for (const button of await page.getByRole("button", { name: /^Alle Jahre ab/ }).all()) {
      await button.click();
    }
    await page.locator(".budget-values > summary").first().click();
    await expect(page.locator(".budget-table").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("Karte der Vorhaben mit gewähltem Ort", async ({ page }) => {
    await page.goto("/vorhabenkarte.html");
    await page.locator(".map-marker").first().click();
    await expect(page.locator("#placeDetails h3").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("Quiz: Auswahl, Frage, Auflösung und Ergebnis", async ({ page }) => {
    await page.goto("/quiz.html");
    await expect(page.locator("#quizContent")).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole("button", { name: /^Gemischt/ }).click();
    await expectNoViolations(page);

    for (let round = 1; round <= 6; round += 1) {
      if (round % 3 === 1) {
        await page.getByRole("button", { name: "Reihenfolge prüfen" }).click();
      } else if (round % 3 === 2) {
        await page.locator(".quiz-choices button").first().click();
      } else {
        await expectNoViolations(page);
        await page.getByRole("button", { name: "Ohne Karte antworten" }).click();
        await expectNoViolations(page);
        await page.getByRole("button", { name: "Mit Karte antworten" }).click();
        await page.locator(".quiz-map").click();
        await page.getByRole("button", { name: "Antwort prüfen" }).click();
      }

      if (round <= 3) {
        await expect(page.locator("#quizCheer")).toBeHidden({ timeout: 6000 });
        await expectNoViolations(page);
      }

      await page
        .getByRole("button", { name: /Nächste Frage|Ergebnis ansehen/ })
        .click();
    }

    await expectNoViolations(page);
  });

  test("Quiz mit Teams: Frage, Punktestand und Ergebnis", async ({ page }) => {
    await page.goto("/quiz.html");
    await page.getByLabel("Wer spielt?").selectOption("3 Teams");
    await expect(page.locator(".quiz-rules")).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole("button", { name: /^Schätzrunde/ }).click();
    await expectNoViolations(page);

    for (let index = 0; index < 9; index += 1) {
      await page.locator(".quiz-choices button").first().click();

      if (index === 0) {
        await expect(page.locator("#quizCheer")).toBeHidden({ timeout: 6000 });
        await expectNoViolations(page);
      }

      await page.locator("#quizAnswer .quiz-actions button").click();
    }

    await page.getByText("Alle Fragen zum Nachlesen").click();
    await expectNoViolations(page);
  });

  test("Quiz mit Moderation: Frage, Auflösung und Ergebnis", async ({ page }) => {
    await page.goto("/quiz.html");
    await page.getByRole("checkbox", { name: /^Mit Moderation/ }).check();
    await page.getByLabel("Wer spielt?").selectOption("2 Teams");
    await expectNoViolations(page);
    await page.getByRole("button", { name: /^Gemischt/ }).click();

    for (let index = 0; index < 6; index += 1) {
      if (index < 3) {
        await expectNoViolations(page);
      }

      await page.getByRole("button", { name: "Auflösung zeigen" }).click();

      if (index < 3) {
        await expectNoViolations(page);
      }

      await page.getByRole("button", { name: /Nächste Frage|Ergebnis ansehen/ }).click();
    }

    await expectNoViolations(page);
  });

  test("Haushalt 2018 mit Eckwerten", async ({ page }) => {
    await page.goto("/haushalt/2018.html");
    await expectNoViolations(page);
  });

  for (const year of [2019, 2021, 2025, 2027]) {
    test(`Haushalt ${year} mit geöffnetem Bereich`, async ({ page }) => {
      await page.goto(`/haushalt/${year}.html`);
      // Mit "#budgetAreas", denn weiter unten stehen gleiche Elemente schon
      // im HTML, bevor die Daten da sind.
      await page.locator("#budgetAreas summary").first().click();
      await page.locator("#budgetFacilities summary").first().click();
      await page.locator("#budgetInvestments summary").first().click();
      await expect(page.locator("#budgetAreas .budget-table").first()).toBeVisible();
      await expectNoViolations(page);
    });
  }

  test("Sitzungen mit offener Jahresauswahl", async ({ page }) => {
    await page.goto("/sitzungen.html");
    await page.locator("#archiveYear .year-picker-toggle").click();
    await expect(page.locator("#archiveYearPanel")).toBeVisible();
    // Das offene Feld verdeckt kurz den Kalender darunter.
    await expectNoViolations(page, "#archiveYear");
  });

  test("Themen als Ring und Wolke", async ({ page }) => {
    await page.goto("/sitzungen.html");
    const topics = page.locator("#topics");

    await topics.getByRole("button", { name: "Ring" }).click();
    await topics.locator(".ring-button").first().click();
    await expectNoViolations(page);
    await topics.getByRole("button", { name: "Wolke" }).click();
    await expectNoViolations(page);
  });

  test("Neuigkeiten", async ({ page }) => {
    await page.goto("/neuigkeiten.html");
    await expect(page.locator(".news-list").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("Haushalt als Ring mit Details", async ({ page }) => {
    await page.goto("/haushalt/2027.html");
    await expect(page.locator("#budgetContent")).toBeVisible();
    await page.getByRole("button", { name: "Ring" }).first().click();
    await page.locator(".ring-button").first().click();
    await expect(page.locator(".ring-detail").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("Haushalt 2018 als Ring mit Details", async ({ page }) => {
    await page.goto("/haushalt/2018.html");
    await page.getByRole("button", { name: "Ring" }).first().click();
    await page.locator(".ring-button").first().click();
    await expect(page.locator(".ring-detail").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("Übersicht", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#overviewCouncil")).toBeVisible();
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

  test("Datenschutz", async ({ page }) => {
    await page.goto("/datenschutz.html");
    await expectNoViolations(page);
  });
});

test.describe("Kontrastmodus", () => {
  test.beforeEach(async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit kennt keinen Kontrastmodus");
    await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  });

  test("zeigt das Häkchen nur am gewählten Knopf", async ({ page }) => {
    await page.goto("/sitzplan.html");

    const buttons = page.locator("#legend .legend-button");
    const marker = (index) => buttons.nth(index).locator(".legend-marker");

    await buttons.first().click();
    await expect(marker(1)).toHaveCSS("color", "rgba(0, 0, 0, 0)");
    await expect(marker(0)).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
  });

  test("hebt Seite und Jahr hervor", async ({ page }) => {
    await page.goto("/sitzungen.html");

    const css = (selector, name) =>
      page
        .locator(selector)
        .first()
        .evaluate((element, key) => getComputedStyle(element)[key], name);

    await expect(page.locator("#archive")).toBeVisible();
    expect(await css(".site-header a[aria-current]", "borderBottomColor"))
      .not.toBe(
        await css(".site-header a:not([aria-current])", "borderBottomColor")
      );
    await page.locator("#archiveYear .year-picker-toggle").click();
    expect(await css('.year-picker-year[aria-pressed="true"]', "backgroundColor"))
      .not.toBe(
        await css('.year-picker-year[aria-pressed="false"]', "backgroundColor")
      );
  });
});

test.describe("Reduzierte Bewegung", () => {
  test("zeigt Details ohne Einblendung", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/sitzplan.html");
    await page.locator("#legend .legend-button").first().click();
    await expect(page.locator("#monitorPersonDetails")).toHaveCSS(
      "animation-name",
      "none"
    );
  });
});
