import { expect, test } from "@playwright/test";

test.describe("Anträge der Fraktionen", () => {
  const visible = (page) => page.locator(".motion-entry:visible");

  test("zeigt zuerst die neuesten und dann alle Einträge", async ({ page }) => {
    await page.goto("/stadtrat.html");
    const total = await page.locator(".motion-entry").count();

    await expect(visible(page)).toHaveCount(6);
    await page.getByRole("button", { name: "Alle Einträge anzeigen" }).click();
    await expect(visible(page)).toHaveCount(total);
    await expect(page.locator(".motion-entry a").nth(6)).toBeFocused();
  });

  test("filtert mit einem Klick auf Fraktion und Jahr", async ({ page }) => {
    await page.goto("/stadtrat.html");
    const cell = page.locator('.motion-chart:visible .motion-cell[data-faction="frv"][data-year="2019"]');

    await cell.click();
    await expect(page.getByLabel("Fraktion", { exact: true })).toHaveValue("frv");
    await expect(page.getByLabel("Jahr", { exact: true })).toHaveValue("2019");
    await expect(visible(page)).toHaveCount(2);
    await expect(visible(page).first()).toContainText("Abgelehnt");
    await expect(visible(page).first()).toContainText("19 Ja-Stimmen, 3 Gegenstimmen");

    await cell.click();
    await expect(visible(page)).toHaveCount(6);
  });

  test("lässt sich mit den Feldern bedienen und zurücksetzen", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await page.getByLabel("Ausgang", { exact: true }).selectOption("zurueckgezogen");
    await expect(visible(page)).toHaveCount(2);
    await page.getByLabel("Jahr", { exact: true }).selectOption("2018");
    await expect(page.locator("#motionStatus")).toHaveText(/^1 von \d+ Einträgen$/);

    await page.getByRole("button", { name: "Auswahl zurücksetzen" }).click();
    await expect(visible(page)).toHaveCount(6);
    await expect(page.getByLabel("Fraktion", { exact: true })).toBeFocused();
  });

  test("blättert nach Wahlperioden", async ({ page }) => {
    await page.goto("/stadtrat.html");
    const term = page.getByLabel("Wahlperiode", { exact: true });
    const earlier = page.getByRole("button", { name: "Frühere Wahlperiode" });
    const later = page.getByRole("button", { name: "Spätere Wahlperiode" });
    const years = page.locator(".motion-chart:visible .motion-year");

    await expect(later).toBeDisabled();
    await earlier.click();
    await expect(term).toHaveValue("2026");
    await expect(later).toBeDisabled();

    await earlier.click();
    await expect(term).toHaveValue("2020");
    await expect(years).toHaveCount(7);
    await expect(years.first()).toContainText("ab Mai");
    await expect(years.last()).toContainText("bis April");

    // Der Haushalt vom Januar 2020 gehört zur Wahlperiode davor.
    const year = page.getByLabel("Jahr", { exact: true });
    await year.selectOption("2020");
    await expect(visible(page)).toHaveCount(3);
    await earlier.click();
    await expect(year).toHaveValue("2020");
    await expect(visible(page)).toHaveCount(1);

    await earlier.click();
    await expect(term).toHaveValue("2008");
    await expect(year).toHaveValue("");
    await expect(earlier).toBeDisabled();
    await expect(term).toBeFocused();

    await page.getByRole("button", { name: "Auswahl zurücksetzen" }).click();
    await expect(term).toHaveValue("");
    await expect(visible(page)).toHaveCount(6);
  });

  test("zeigt die Anträge nach Ausgang", async ({ page }) => {
    await page.goto("/stadtrat.html");
    const button = page.getByRole("button", { name: "Nach Ausgang" });

    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".motion-chart:visible")).toHaveCount(0);

    await page.locator('.outcome-label[data-outcome="abgelehnt"]').click();
    await expect(page.getByLabel("Ausgang", { exact: true })).toHaveValue("abgelehnt");
    await expect(visible(page)).toHaveCount(1);

    await page.locator('.outcome-tags [data-outcome="gegenstimmen"]').click();
    await expect(page.getByLabel("Fraktion", { exact: true })).toHaveValue("gruene");
    await expect(visible(page)).toContainText("Mehr Gegen- als Ja-Stimmen");

    await page.getByLabel("Wahlperiode", { exact: true }).selectOption("2026");
    await expect(page.locator(".outcome-row:visible")).toHaveCount(2);
    await expect(page.locator("#motionStatus")).toHaveText(
      "Keine Einträge zu dieser Auswahl"
    );
  });

  test("behält die Auswahl beim Zurückgehen", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await page.getByRole("button", { name: "Nach Ausgang" }).click();
    await page.getByLabel("Wahlperiode", { exact: true }).selectOption("2014");
    await page.getByLabel("Fraktion", { exact: true }).selectOption("frv");
    await page.getByLabel("Jahr", { exact: true }).selectOption("2018");
    const count = await visible(page).count();
    const link = visible(page).last().getByRole("link");

    await link.click();
    await expect(page).toHaveURL(/sitzungen\.html/);
    await page.goBack();

    await expect(page.locator("#motionOutcomeView")).toBeVisible();
    await expect(page.getByLabel("Wahlperiode", { exact: true })).toHaveValue("2014");
    await expect(page.getByLabel("Fraktion", { exact: true })).toHaveValue("frv");
    await expect(page.getByLabel("Jahr", { exact: true })).toHaveValue("2018");
    await expect(visible(page)).toHaveCount(count);
    await expect(link).toBeInViewport();
  });

  test("behält die ganze Liste beim Zurückgehen", async ({ page }) => {
    await page.goto("/stadtrat.html#antraege");
    await page.getByRole("button", { name: "Alle Einträge anzeigen" }).click();
    const link = page.locator(".motion-entry a").nth(30);

    await link.click();
    await expect(page).toHaveURL(/sitzungen\.html/);

    // Kommt das Skript spät, sprang Safari zum Anker in der Adresse.
    await page.route("**/faction-motions.js*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    });
    await page.goBack();
    await expect(page.locator("#motionPanel")).toBeVisible();
    await expect(link).toBeInViewport();
  });

  for (const width of [320, 375]) {
    test(`zeigt bei ${width} Pixeln jede Fraktion in einer Zeile`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 667 });
      await page.goto("/stadtrat.html");
      await page.getByLabel("Wahlperiode", { exact: true }).selectOption("2020");
      const chart = page.locator(".motion-chart:visible");
      const heights = await chart
        .locator(".motion-faction .faction-tag")
        .evaluateAll((tags) => tags.map((tag) => tag.offsetHeight));

      expect(new Set(heights).size).toBe(1);
      expect(
        await chart.evaluate((box) => box.scrollWidth - box.clientWidth)
      ).toBeLessThanOrEqual(0);
    });
  }

  test("sagt, wenn Unterlagen eines Jahres fehlen", async ({ page }) => {
    // Zurzeit fehlt kein Jahr, deshalb trägt der Test eines ein.
    await page.goto("/stadtrat.html");
    const year = page.getByLabel("Jahr", { exact: true });
    await year.evaluate((select) => {
      select.append(new Option("2010 (fehlt noch)", "2010"));
    });
    await year.selectOption("2010");
    await expect(visible(page)).toHaveCount(0);
    await expect(page.locator("#motionStatus")).toHaveText(
      "Die Unterlagen für 2010 sind noch nicht eingepflegt."
    );
  });

  test("führt zum Tagesordnungspunkt", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await page.getByLabel("Fraktion", { exact: true }).selectOption("ur");
    await visible(page).first().getByRole("link").click();
    await expect(page).toHaveURL(/sitzung=2026-02-26#top-6$/);
    await expect(page.locator("#top-6")).toBeInViewport();
  });
});

test.describe("Anträge ohne JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("stehen vollständig auf der Seite", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await expect(page.locator("#motionPanel")).toBeHidden();
    await expect(page.locator(".motion-entry").last()).toBeVisible();
  });
});
