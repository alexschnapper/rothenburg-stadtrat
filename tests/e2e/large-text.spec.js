import { expect, test } from "@playwright/test";

const PAGES = ["index", "stadtrat", "sitzplan", "quiz", "neuigkeiten", "barrierefreiheit", "datenschutz"];

test.describe("Doppelte Schriftgröße", () => {
  for (const name of PAGES) {
    for (const width of [320, 390, 768]) {
      test(`${name}.html passt bei ${width} Pixeln in die Breite`, async ({
        page
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${name}.html`);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "200%";
        });

        await expect
          .poll(() =>
            page.evaluate(
              () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth
            )
          )
          .toBeLessThanOrEqual(0);
      });
    }
  }

  test("Quiz mit Moderation passt bei 320 Pixeln in die Breite", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/quiz.html");
    await page.getByRole("checkbox", { name: /^Mit Moderation/ }).check();
    await page.getByLabel("Wer spielt?").selectOption("6 Teams");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await page.getByRole("button", { name: /^Gemischt/ }).click();

    for (let index = 0; index < 3; index += 1) {
      for (const name of ["Auflösung zeigen", "Nächste Frage"]) {
        await expect(page.getByRole("button", { name })).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth)
        ).toBeLessThanOrEqual(320);
        await page.getByRole("button", { name }).click();
      }
    }
  });

  for (const width of [320, 390]) {
    test(`Punktestand der Teams passt bei ${width} Pixeln in die Breite`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/quiz.html");
      await page.getByLabel("Wer spielt?").selectOption("6 Teams");
      await page.getByRole("button", { name: /^Schätzrunde/ }).click();
      await page.locator(".quiz-choices button").first().click();
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });

      await expect(page.locator(".quiz-score tbody tr")).toHaveCount(6);
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth
          )
        )
        .toBeLessThanOrEqual(0);
    });
  }
});
