import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const timeline = JSON.parse(readFileSync("data/quiz-timeline.json", "utf8"));
const { places } = JSON.parse(readFileSync("data/project-places.json", "utf8"));
const [city] = JSON.parse(readFileSync("data/project-map.json", "utf8")).views;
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
  test("Auswahl beginnt mit der Karte und zeigt Vorschauen", async ({ page }) => {
    await page.goto("/quiz.html");
    const modes = page.locator(".quiz-modes button");

    await expect(modes.locator("strong")).toHaveText([
      "Wo liegt das?",
      "Zeitstrahl",
      "Schätzrunde",
      "Gemischt"
    ]);
    await expect(modes.locator(".quiz-preview")).toHaveCount(4);
    await expect(modes.last().locator(".quiz-preview .quiz-icon")).toHaveCount(3);
    await expect(
      page.getByRole("button", {
        name: "Schätzrunde Beträge aus dem Haushalt schätzen",
        exact: true
      })
    ).toBeVisible();
  });

  test("Zeitstrahl mit der Tastatur, volle Punktzahl mit Ausruf", async ({ page }) => {
    await start(page, "Zeitstrahl");
    await expect(page.locator(".quiz-order li")).toHaveCount(4);
    await solveTimeline(page);
    await page.getByRole("button", { name: "Reihenfolge prüfen" }).click();

    const cheer = page.locator("#quizCheer");
    await expect(cheer).toHaveText("Es lebe Rothenburg!");
    await expect(cheer).toBeVisible();
    await expect(page.locator(".quiz-comfort")).toHaveCount(0);
    await expect(page.locator(".quiz-verdict > span:last-child")).toHaveText(
      "Alles richtig. 3 von 3 Punkten."
    );
    await expect(page.locator(".quiz-solution a").first()).toHaveAttribute(
      "href",
      /^sitzungen\.html\?sitzung=.+#top-\d/
    );
    await expect(cheer).toBeHidden({ timeout: 6000 });
    await expect(page.locator(".quiz-verdict > span:last-child")).toBeVisible();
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
    await expect(page.locator(".quiz-verdict > span:last-child")).toHaveText(
      /^(Richtig\. 3|Knapp daneben\. 1|Leider nicht\. 0) von 3 Punkten\.$/
    );
    await expect(page.locator("#quizAnswer a")).toHaveAttribute(
      "href",
      /^(haushalt\/\d{4}\.html#facilitiesTitle|vorhabenkarte\.html#ort=.+)$/
    );
  });

  test("Wo liegt das: Antwort auf der Karte", async ({ page }) => {
    await start(page, "Wo liegt das");
    const map = page.locator(".quiz-map");
    const check = page.getByRole("button", { name: "Antwort prüfen" });
    const name = (await page.locator("#quiz h2").textContent())
      .replace("Frage 1 von 6", "")
      .replace(": Wo liegt das?", "")
      .trim();
    const place = places.find((entry) => entry.name === name);
    const [south, west, north, east] = city.bounds;

    await expect(check).toBeDisabled();
    const { width, height } = await map.boundingBox();
    await map.click({ position: { x: 5, y: 5 } });
    await expect(page.locator(".quiz-mark")).toHaveCount(1);
    // Ein zweiter Klick verschiebt den Punkt.
    await map.click({
      position: {
        x: ((place.lon - west) / (east - west)) * width,
        y: ((north - place.lat) / (north - south)) * height
      }
    });
    await expect(page.locator(".quiz-mark")).toHaveCount(1);
    await check.click();
    await expect(page.locator(".quiz-verdict > span:last-child")).toContainText("3 von 3 Punkten.");
    await expect(page.locator(".quiz-mark.is-target")).toHaveCount(1);
    await expect(page.locator(".quiz-mark.is-guess")).toHaveText("3");
    await expect(page.locator(".quiz-map-label")).toHaveText([
      "Richtige Lage",
      "Deine Antwort"
    ]);
    await expect(page.locator("#quizAnswer")).toContainText("vom Marktplatz");
    await expect(
      page.locator("#quizAnswer").getByRole("link", { name: /^Karte der Vorhaben/ })
    ).toHaveAttribute("href", /^vorhabenkarte\.html#ort=.+$/);
  });

  test("Wo liegt das: am Desktop ist die Karte groß", async ({ page, isMobile }) => {
    test.skip(isMobile, "nur Desktop");
    await page.setViewportSize({ width: 1280, height: 800 });
    await start(page, "Wo liegt das");
    const map = page.locator(".quiz-map");
    const before = await map.boundingBox();

    expect(before.width).toBeGreaterThan(550);
    await map.click();
    await page.getByRole("button", { name: "Antwort prüfen" }).click();
    expect((await map.boundingBox()).width).toBeCloseTo(before.width, 0);
  });

  test("Wo liegt das: Antwort nur mit der Tastatur", async ({ page }) => {
    await start(page, "Wo liegt das");
    await page.getByRole("button", { name: "Ohne Karte antworten" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Mit Karte antworten" })).toBeFocused();

    const choices = page.locator(".quiz-choices button");
    await expect(choices).toHaveText([/Marktplatz$/, /Marktplatz$/, /Marktplatz$/]);
    await choices.first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".quiz-verdict > span:last-child")).toContainText("von 3 Punkten.");
    // Die Wahl gilt auch für die nächste Frage.
    await page.keyboard.press("Enter");
    await expect(choices).toHaveCount(3);
  });

  test("Wo liegt das: nach Ablauf zählt der gesetzte Punkt", async ({ page }) => {
    await page.clock.install();
    await start(page, "Wo liegt das");
    await page.clock.runFor(61000);
    await expect(page.locator(".quiz-verdict > span:last-child")).toHaveText(
      "Die Zeit ist um. 0 von 3 Punkten."
    );
    await expect(page.locator(".quiz-mark")).toHaveCount(1);
    await page.getByRole("button", { name: "Nächste Frage" }).click();
    await page.locator(".quiz-map").click();
    await page.clock.runFor(61000);
    await expect(page.locator(".quiz-verdict > span:last-child")).toContainText("Deine Antwort liegt rund");
  });

  test("nach 60 Sekunden folgt die Auflösung", async ({ page }) => {
    await page.clock.install();
    await start(page, "Gemischt");
    const countdown = page.getByRole("timer");
    const verdict = page.locator(".quiz-verdict > span:last-child");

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

      if (round % 3 === 1) {
        await page.getByRole("button", { name: "Reihenfolge prüfen" }).click();
      } else if (round % 3 === 2) {
        await page.locator(".quiz-choices button").first().click();
      } else {
        await page.locator(".quiz-map").click();
        await page.getByRole("button", { name: "Antwort prüfen" }).click();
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
      /^quiz\.rothenburg\.digital-\d{4}-\d{2}-\d{2}-\d{4}\.png$/
    );

    await page.getByRole("button", { name: "Neue Runde" }).click();
    await expect(heading).toContainText("Frage 1 von 6");
  });

  test("Spielanleitung erscheint mit Teams und Moderation", async ({ page }) => {
    await page.goto("/quiz.html");
    const rules = page.locator(".quiz-rules");
    const teams = page.getByLabel("Wer spielt?");
    const moderation = page.getByRole("checkbox", { name: /^Mit Moderation/ });
    const timing = page.getByRole("checkbox", { name: /Mit Countdown/ });

    await expect(rules).toBeHidden();
    await teams.selectOption("4 Teams");
    await expect(page.getByRole("region", { name: "So spielt ihr in Teams" })).toBeVisible();
    await expect(rules).toContainText("Bildet 4 Teams");
    await expect(rules).toContainText("60 Sekunden");
    await expect(page.locator("#quizStatus")).toContainText("Spielanleitung");
    await timing.uncheck();
    await expect(rules).not.toContainText("Sekunden");

    await moderation.check();
    await expect(
      page.getByRole("region", { name: "So läuft das Quiz mit Moderation" })
    ).toContainText("kreuzt an");
    await teams.selectOption("Ohne Teams");
    await expect(rules).toContainText("Handzeichen");
    await expect(rules).not.toContainText("Punkt");
    await moderation.uncheck();
    await expect(rules).toBeHidden();
  });

  test("zwei Teams spielen reihum bis zum Ergebnis", async ({ page }) => {
    await page.goto("/quiz.html");
    await page.getByLabel("Wer spielt?").selectOption("2 Teams");
    await page.getByRole("button", { name: /^Schätzrunde/ }).click();

    const heading = page.locator("#quiz h2");
    const table = page.getByRole("table", { name: "Punktestand" });
    const totals = [0, 0];

    for (let index = 0; index < 6; index += 1) {
      const team = index % 2;
      const round = Math.floor(index / 2);

      await expect(heading).toContainText(`Team ${team + 1} Frage ${round + 1} von 3`);
      await expect(heading).toBeFocused();

      if (round > 0) {
        await expect(heading).toContainText(
          `bisher ${totals[team]} von ${round * 3} Punkten`
        );
      }

      await page.locator(".quiz-choices button").first().click();
      totals[team] += Number(await page.locator(".quiz-verdict .quiz-badge").textContent());

      if (index < 5) {
        await expect(table.locator("tbody tr").nth(team).locator("td").last()).toHaveText(
          String(totals[team])
        );
        await page
          .getByRole("button", { name: `Weiter mit Team ${((index + 1) % 2) + 1}` })
          .click();
      }
    }

    await page.getByRole("button", { name: "Ergebnis ansehen" }).click();

    const [first, second] = totals;
    const result =
      first === second
        ? `Unentschieden: alle Teams mit ${first} von 9 Punkten`
        : `Team ${first > second ? 1 : 2} gewinnt mit ${Math.max(first, second)} von 9 Punkten`;

    await expect(heading).toHaveText(result);
    await expect(table.locator("tbody td:last-child")).toHaveText(totals.map(String));
    await expect(
      page.getByRole("img", { name: `Bild zum Teilen: ${result}, mit QR-Code zum Quiz` })
    ).toBeVisible();
    await expect(page.locator(".quiz-share-text")).toContainText(`${result}. So ging`);
    await page.getByText("Alle Fragen zum Nachlesen").click();
    await expect(page.locator(".quiz-solution > li")).toHaveCount(6);
    await expect(page.locator(".quiz-solution > li").nth(1)).toContainText("Team 2: ");

    // Die Wahl gilt auch für die nächste Runde und lässt sich wieder ändern.
    await page.getByRole("button", { name: "Neue Runde" }).click();
    await expect(heading).toContainText("Team 1 Frage 1 von 3");
    await page.reload();
    await expect(page.getByLabel("Wer spielt?")).toHaveValue("1");
  });

  test("mit Moderation: Auflösung auf Knopfdruck, Punkte von Hand", async ({ page }) => {
    await page.goto("/quiz.html");
    const moderation = page.getByRole("checkbox", { name: /^Mit Moderation/ });
    const timing = page.getByRole("checkbox", { name: /Mit Countdown/ });

    await moderation.check();
    await expect(timing).toBeHidden();
    await expect(page.getByLabel("Wer spielt?").locator("option").first()).toHaveText("Ohne Teams");
    await page.getByLabel("Wer spielt?").selectOption("3 Teams");
    await page.getByRole("button", { name: /^Gemischt/ }).click();

    const heading = page.locator("#quiz h2");
    const letters = page.locator(".quiz-letter");

    for (let index = 0; index < 6; index += 1) {
      await expect(heading).toContainText(`Frage ${index + 1} von 6`);
      await expect(heading).toBeFocused();
      await expect(page.getByRole("timer")).toHaveCount(0);
      await expect(letters).toHaveText(index % 3 === 0 ? ["A", "B", "C", "D"] : ["A", "B", "C"]);
      await expect(page.locator(".quiz-call")).toContainText("Sagt den Buchstaben laut");
      await expect(page.locator(".quiz-verdict, .is-correct, #quiz .is-target")).toHaveCount(0);

      // Alles mit der Tastatur
      await page.getByRole("button", { name: "Auflösung zeigen" }).focus();
      await page.keyboard.press("Enter");

      const verdict = page.locator(".quiz-verdict");
      await expect(verdict).toBeFocused();

      if (index % 3 === 0) {
        // Die Buchstaben bleiben bei ihren Titeln.
        await expect(verdict).toHaveText(
          `Richtige Reihenfolge: ${(await letters.allTextContents()).join(", ")}`
        );
      } else {
        const letter = await page.locator(".is-correct .quiz-letter").textContent();
        await expect(verdict).toContainText(`Richtig ist ${letter}: `);
      }

      await expect(page.locator("#quiz a[href^='sitzungen'], #quiz a[href^='haushalt'], #quiz a[href^='vorhabenkarte']").first()).toBeVisible();
      await page.getByRole("checkbox", { name: "Team 2" }).focus();
      await page.keyboard.press("Space");

      if (index === 0) {
        await page.getByRole("checkbox", { name: "Team 3" }).check();
      }

      await page.getByRole("button", { name: /Nächste Frage|Ergebnis ansehen/ }).click();
    }

    await expect(heading).toHaveText("Team 2 gewinnt mit 6 von 6 Punkten");
    await expect(page.locator(".quiz-score tbody td")).toHaveText(["0", "6", "1"]);
    await page.getByText("Alle Fragen zum Nachlesen").click();
    await expect(page.locator(".quiz-solution > li").first()).toContainText("Team 2 und 3 lagen richtig.");
    await expect(page.locator(".quiz-solution > li").last()).toContainText("Team 2 lag richtig.");

    await page.getByRole("button", { name: "Anderes Spiel wählen" }).click();
    await expect(page.locator(".quiz.is-large")).toHaveCount(0);
    await moderation.uncheck();
    await expect(timing).toBeVisible();
  });

  test("mit Moderation ohne Teams gibt es keine Punkte", async ({ page }) => {
    await page.goto("/quiz.html");
    await page.getByRole("checkbox", { name: /^Mit Moderation/ }).check();
    await page.getByRole("button", { name: /^Schätzrunde/ }).click();

    for (let index = 0; index < 6; index += 1) {
      await page.getByRole("button", { name: "Auflösung zeigen" }).click();
      await expect(page.locator(".quiz-award")).toHaveCount(0);
      await page.getByRole("button", { name: /Nächste Frage|Ergebnis ansehen/ }).click();
    }

    await expect(page.locator("#quiz h2")).toHaveText("Das waren alle 6 Fragen");
    await expect(page.locator(".quiz-share, .quiz-score")).toHaveCount(0);
  });

  for (const [width, height] of [[320, 568], [390, 844], [1280, 720], [1920, 1080]]) {
    test(`mit Moderation passt bei ${width} mal ${height} Pixeln`, async ({ page, isMobile }) => {
      test.skip(isMobile && width > 1000, "Beamer nur am Desktop");
      await page.setViewportSize({ width, height });
      await page.goto("/quiz.html");
      await page.getByRole("checkbox", { name: /^Mit Moderation/ }).check();
      await page.getByLabel("Wer spielt?").selectOption("6 Teams");
      await page.getByRole("button", { name: /^Gemischt/ }).click();

      for (let index = 0; index < 3; index += 1) {
        for (const name of ["Auflösung zeigen", "Nächste Frage"]) {
          const button = page.getByRole("button", { name });

          await expect(button).toBeVisible();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth)
          ).toBeLessThanOrEqual(width);

          // Auf dem Beamer ist alles ohne Scrollen zu sehen.
          if (width > 1000) {
            await expect(page.locator("#quiz h2")).toBeInViewport({ ratio: 1 });
            await expect(button).toBeInViewport({ ratio: 1 });
          }

          await button.click();
        }
      }
    });
  }

  for (const width of [320, 375, 768, 1280]) {
    test(`sechs Teams passen bei ${width} Pixeln`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/quiz.html");
      await page.getByLabel("Wer spielt?").selectOption("6 Teams");
      await page.getByRole("button", { name: /^Schätzrunde/ }).click();

      const expectFit = async () => {
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth)
        ).toBeLessThanOrEqual(width);
        expect(
          await page.locator(".quiz-score").evaluate((table) => {
            const card = table.closest(".budget-card");

            return (
              table.getBoundingClientRect().right <=
              card.getBoundingClientRect().right
            );
          })
        ).toBe(true);
      };

      for (let index = 0; index < 18; index += 1) {
        await page.locator(".quiz-choices button").first().click();
        if (index === 0) {
          await expectFit();
        }
        await page.locator("#quizAnswer .quiz-actions button").click();
      }

      await expect(page.locator(".quiz-score tbody tr")).toHaveCount(6);
      await expectFit();
    });
  }

  for (const width of [320, 375, 768, 1280]) {
    test(`passt bei ${width} Pixeln`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/quiz.html");
      // Kein Text ragt aus den Knöpfen der Auswahl.
      expect(
        await page.locator(".quiz-modes button").evaluateAll((buttons) =>
          buttons.every((button) => button.scrollWidth <= button.clientWidth)
        )
      ).toBe(true);
      for (const mode of ["Zeitstrahl", "Schätzrunde", "Wo liegt das"]) {
        await start(page, mode);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth)
        ).toBeLessThanOrEqual(width);
      }
    });
  }
});
