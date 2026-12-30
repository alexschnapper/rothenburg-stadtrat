import { expect, test } from "@playwright/test";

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
    await expect(page.locator(".view-switch")).toHaveCount(5);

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
