import { expect, test } from "@playwright/test";

/*
 * Echte Touch-Eingaben statt Mausklicks. Läuft nur in den
 * Smartphone-Projekten und mit deren Gerätegröße.
 */
test.describe("Touch-Bedienung", () => {
  test.beforeEach(async ({ page, hasTouch }) => {
    test.skip(!hasTouch, "Nur für Geräte mit Touch-Eingabe relevant.");

    await page.goto("/sitzplan.html");
    await expect(page.locator(".faction-area")).toHaveCount(5);
  });

  test("wählt jeden Bereich und Platz im Plan", async ({ page }) => {
    const targets = page.locator("#seatmap [role='button']");
    await expect(targets).toHaveCount(14);

    for (const target of await targets.all()) {
      await target.tap();
      await expect(target).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.locator("#seatmap [aria-pressed='true']")
      ).toHaveCount(1);
    }
  });

  test("trifft Plätze auch am Rand der Tippfläche", async ({ page }) => {
    // Ohne weiches Scrollen bleiben die gemessenen Positionen gültig.
    await page.emulateMedia({ reducedMotion: "reduce" });

    const seats = page.locator(".official");
    await expect(seats).toHaveCount(9);

    for (const seat of await seats.all()) {
      await seat.scrollIntoViewIfNeeded();
      const box = await seat.locator(".official-hit-area").boundingBox();

      await page.touchscreen.tap(
        box.x + box.width / 2,
        box.y + box.height - 3
      );
      await expect(seat).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("wählt mit jedem Knopf und zeigt die Details", async ({ page }) => {
    const buttons = page.locator(".legend-button");
    await expect(buttons).toHaveCount(8);

    for (const button of await buttons.all()) {
      await button.tap();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("#detailName")).toBeInViewport({
        ratio: 1
      });
    }
  });

  test("führt zu den Details und wieder zurück", async ({ page }) => {
    const button = page.locator('.legend-button[data-faction-id="csu"]');

    await button.tap();
    await expect(page.locator("#detailName")).toBeInViewport({ ratio: 1 });

    await page.locator("#backToSelection").tap();
    await expect(button).toBeInViewport({ ratio: 1 });
  });
});
