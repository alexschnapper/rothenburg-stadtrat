import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const timeline = JSON.parse(readFileSync("data/quiz-timeline.json", "utf8"));
const meetingOf = (title) =>
  timeline.find((entry) => entry.title === title).meeting;

async function start(page, mode) {
  await page.goto("/quiz.html");
  await page.getByRole("button", { name: new RegExp(`^${mode}`) }).click();
}

// Bringt den Zeitstrahl nur mit der Tastatur in die richtige Reihenfolge.
async function solveTimeline(page) {
  const titles = page.locator(".quiz-order-title");
  const wanted = (await titles.allTextContents()).sort((first, second) =>
    meetingOf(first).localeCompare(meetingOf(second))
  );

  for (const [place, title] of wanted.entries()) {
    const button = page.getByRole("button", {
      name: `Nach oben: ${title}`,
      exact: true
    });

    await button.focus();
    while ((await titles.allTextContents()).indexOf(title) > place) {
      await page.keyboard.press("Enter");
      await expect(button).toBeFocused();
    }
  }

  await expect(titles).toHaveText(wanted);
}

test.describe("Quiz", () => {
  test("Zeitstrahl mit der Tastatur, volle Punktzahl mit Ausruf", async ({ page }) => {
    await start(page, "Zeitstrahl");
    await expect(page.locator(".quiz-order li")).toHaveCount(4);
    await solveTimeline(page);
    await page.getByRole("button", { name: "Reihenfolge prüfen" }).click();

    const cheer = page.locator("#quizCheer");
    await expect(cheer).toHaveText("Es lebe Rothenburg!");
    await expect(cheer).toBeVisible();
    await expect(page.locator(".quiz-verdict")).toHaveText(
      "Alles richtig. 3 von 3 Punkten."
    );
    await expect(page.locator(".quiz-solution a").first()).toHaveAttribute(
      "href",
      /^sitzungen\.html\?sitzung=.+#top-\d/
    );
    await expect(cheer).toBeHidden({ timeout: 6000 });
    await expect(page.locator(".quiz-verdict")).toBeVisible();
  });

  test("Schätzrunde prüft die Eingabe und zeigt die Quelle", async ({ page }) => {
    await start(page, "Schätzrunde");
    const input = page.getByLabel("Deine Schätzung in Euro");
    const submit = page.getByRole("button", { name: "Schätzung prüfen" });

    // Öffnet auf Smartphones das Zahlenfeld.
    await expect(input).toHaveAttribute("inputmode", "numeric");
    await input.pressSequentially("viel-€,");
    await expect(input).toHaveValue("");
    await submit.click();
    await expect(page.locator("#quizEstimateError")).toContainText("Bitte gib einen Betrag");
    await expect(input).toBeFocused();

    await input.pressSequentially("30a0.0b00");
    await expect(input).toHaveValue("300.000");
    // Eine Ziffer in der Mitte ändern, der Cursor springt nicht ans Ende.
    await input.evaluate((element) => element.setSelectionRange(1, 1));
    await input.pressSequentially("12");
    await expect(input).toHaveValue("31.200.000");

    // Extrem daneben: einmal ein Hinweis neben der Frage, dann zählt es.
    const hint = page.locator("#quiz h2 .quiz-extreme");
    await input.fill("999999999");
    await submit.click();
    await expect(hint).toHaveText(/^\(999\.999\.999\s€ ist viel zu hoch, .+\)$/);
    await expect(input).toBeFocused();
    await page.keyboard.type("1");
    await expect(input).toHaveValue("1");
    await submit.click();
    await expect(hint).toHaveCount(0);
    await expect(page.locator(".quiz-verdict")).toHaveText(/zu niedrig\. 0 von 3 Punkten\./);
    await expect(page.locator("#quizCheer")).toBeHidden();
    await expect(page.locator("#quizAnswer a")).toHaveAttribute(
      "href",
      /^(haushalt\/\d{4}\.html#facilitiesTitle|vorhabenkarte\.html#ort=.+)$/
    );
  });

  test("gemischte Runde bis zum Ergebnis", async ({ page }) => {
    await start(page, "Gemischt");
    const heading = page.locator("#quiz h2");

    for (let round = 1; round <= 6; round += 1) {
      await expect(heading).toContainText(`Frage ${round} von 6`);
      await expect(heading).toBeFocused();

      if (round % 2 === 1) {
        await page.getByRole("button", { name: "Reihenfolge prüfen" }).click();
      } else {
        await page.getByLabel("Deine Schätzung in Euro").fill("300.000");
        await page.keyboard.press("Enter");
        // Bei einem Hinweis zählt erst der zweite Versuch.
        if (await page.locator(".quiz-extreme").count()) {
          await page.keyboard.press("Enter");
        }
      }

      await page
        .getByRole("button", { name: /Nächste Frage|Ergebnis ansehen/ })
        .click();
    }

    await expect(heading).toHaveText(/^\d+ von 18 Punkten$/);
    await expect(page.locator(".quiz-solution > li")).toHaveCount(6);

    await expect(page.getByRole("img", { name: /^Bild zum Teilen: \d+ von 18/ })).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Bild herunterladen" }).click();
    expect((await download).suggestedFilename()).toBe("rothenburg-quiz.png");

    await page.getByRole("button", { name: "Neue Runde" }).click();
    await expect(heading).toContainText("Frage 1 von 6");
  });

  for (const width of [320, 375, 768, 1280]) {
    test(`passt bei ${width} Pixeln`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      for (const mode of ["Zeitstrahl", "Schätzrunde"]) {
        await start(page, mode);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth)
        ).toBeLessThanOrEqual(width);
      }
    });
  }
});
