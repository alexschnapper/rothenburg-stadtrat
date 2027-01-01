import { expect, test } from "@playwright/test";

const PAGES = ["index", "stadtrat", "sitzplan", "quiz", "neuigkeiten", "barrierefreiheit"];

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
