import { expect, test } from "@playwright/test";

test.describe("Quiz", () => {
  test("stellt fünf Fragen und zeigt das Ergebnis", async ({ page }) => {
    await page.goto("/quiz.html");
    const quiz = page.locator("#quiz");

    await quiz.getByRole("button", { name: "Los geht’s" }).click();
    for (let round = 1; round <= 5; round += 1) {
      await expect(quiz).toContainText(`Frage ${round} von 5`);
      await quiz.locator(".quiz-options button").first().click();
      await expect(quiz.locator(".is-correct")).toHaveCount(1);
      await expect(page.locator("#quizStatus")).toHaveText(
        /^(Richtig|Leider nicht)\..+€/
      );
      await expect(
        quiz.getByRole("link", { name: "Auf der Karte zeigen" })
      ).toHaveAttribute("href", /^vorhabenkarte\.html#ort=/);
      await quiz
        .getByRole("button", { name: /Nächste Frage|Ergebnis ansehen/ })
        .click();
    }
    await expect(quiz.getByRole("heading")).toHaveText(/^[0-5] von 5 richtig$/);
    await expect(quiz.getByRole("button", { name: "Neue Runde" })).toBeVisible();
  });
});
