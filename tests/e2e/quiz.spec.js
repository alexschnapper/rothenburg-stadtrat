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
    await expect(page.locator(".quiz-comfort")).toHaveCount(0);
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

  test("Schätzrunde bietet drei Beträge und zeigt die Quelle", async ({ page }) => {
    await start(page, "Schätzrunde");
    const choices = page.locator(".quiz-choices button");

    await expect(choices).toHaveText([/^rund .+€$/, /^rund .+€$/, /^rund .+€$/]);
    // Alle Antworten sind ohne Scrollen zu sehen.
    await expect(choices.last()).toBeInViewport({ ratio: 1 });
    await choices.first().click();
    await expect(choices).toHaveCount(0);
    await expect(page.locator(".quiz-countdown")).toHaveCount(0);
    await expect(page.locator(".quiz-verdict")).toHaveText(
      /^(Richtig\. 3|Knapp daneben\. 1|Leider nicht\. 0) von 3 Punkten\.$/
    );
    await expect(page.locator("#quizAnswer a")).toHaveAttribute(
      "href",
      /^(haushalt\/\d{4}\.html#facilitiesTitle|vorhabenkarte\.html#ort=.+)$/
    );
  });

  test("nach 60 Sekunden folgt die Auflösung", async ({ page }) => {
    await page.clock.install();
    await start(page, "Gemischt");
    const countdown = page.getByRole("timer");
    const verdict = page.locator(".quiz-verdict");

    // Zeitstrahl: es zählt die Reihenfolge, wie sie ist.
    await expect(countdown).toContainText(/Noch (60|59) Sekunden/);
    await page.clock.runFor(51000);
    await expect(page.locator("#quizStatus")).toHaveText(/^Noch \d+ Sekunden$/);
    await expect(verdict).toHaveCount(0);
    await page.clock.runFor(10000);
    await expect(verdict).toHaveText(/^Die Zeit ist um\. .+ von 3 Punkten\.$/);
    await expect(countdown).toHaveCount(0);

    // Schätzen: ohne Antwort keine Punkte
    await page.getByRole("button", { name: "Nächste Frage" }).click();
    await expect(countdown).toBeVisible();
    await page.clock.runFor(61000);
    await expect(verdict).toHaveText("Die Zeit ist um. 0 von 3 Punkten.");
    await expect(page.locator(".quiz-comfort")).toHaveText(/^Nichts ist verloren/);
    await expect(page.locator("#quizStatus")).toContainText("Nichts ist verloren");
    await expect(page.locator(".quiz-bars li")).toHaveCount(1);
  });

  for (const [reducedMotion, name] of [
    ["no-preference", "quiz-countdown"],
    ["reduce", "none"]
  ]) {
    test(`Balken des Countdowns bei Bewegung "${reducedMotion}"`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await start(page, "Schätzrunde");
      const bar = page.locator(".quiz-countdown-bar");
      const left = () => bar.evaluate((element) => element.getBoundingClientRect().left);

      await expect(bar).toHaveCSS("animation-name", name);
      const first = await left();
      await expect.poll(left).toBeLessThan(first);
    });
  }

  test("lässt sich ohne Countdown spielen", async ({ page }) => {
    await page.clock.install();
    await page.goto("/quiz.html");
    await page.getByRole("checkbox", { name: /Mit Countdown/ }).uncheck();
    await page.getByRole("button", { name: /^Schätzrunde/ }).click();
    await expect(page.getByRole("timer")).toHaveCount(0);
    await page.clock.runFor(120000);
    await expect(page.locator(".quiz-choices button")).toHaveCount(3);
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
        await page.locator(".quiz-choices button").first().click();
      }

      await page
        .getByRole("button", { name: /Nächste Frage|Ergebnis ansehen/ })
        .click();
    }

    await expect(heading).toHaveText(/^\d+ von 18 Punkten$/);
    await expect(page.locator(".quiz-solution > li")).toHaveCount(6);

    await expect(page.getByRole("img", { name: /^Bild zum Teilen: \d+ von 18/ })).toBeVisible();
    // Die Zwischenablage ist nicht in jedem Testbrowser erlaubt.
    await page.evaluate(() => {
      window.copied = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (text) => window.copied.push(text) }
      });
    });
    await page.getByRole("button", { name: "Text kopieren" }).click();
    await expect(page.locator(".quiz-share-status")).toHaveText("Text kopiert.");
    const text = await page.locator(".quiz-share-text").textContent();
    expect(text).toMatch(/^Ich habe \d+ von 18 Punkten .+ https:\/\/quiz\.rothenburg\.digital\/$/);
    expect(await page.evaluate(() => window.copied)).toEqual([text]);

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Bild herunterladen" }).click();
    expect((await download).suggestedFilename()).toMatch(
      /^rothenburg-quiz-\d{4}-\d{2}-\d{2}-\d{4}\.png$/
    );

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
