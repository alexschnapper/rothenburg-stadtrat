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
    const cell = page.locator('.motion-cell[data-faction="frv"][data-year="2019"]');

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
