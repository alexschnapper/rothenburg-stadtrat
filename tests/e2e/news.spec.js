import { expect, test } from "@playwright/test";

const entry = (date, area, title, href = "haushalt.html") => ({
  date,
  area,
  title,
  text: `Text zu ${title}`,
  href
});
const NEWS = [
  entry("2027-01-05", "sessions", "Eins", "sitzungen.html#archive"),
  entry("2027-01-05", "budget", "Zwei"),
  entry("2026-12-31", "seatmap", "Drei"),
  entry("2026-12-30", "website", "Vier")
];

const useNews = (page) =>
  page.route("**/data/news.json", (route) => route.fulfill({ json: NEWS }));

test.describe("Neuigkeiten", () => {
  test("stehen nach Tagen sortiert auf einer eigenen Seite", async ({ page }) => {
    await useNews(page);
    await page.goto("/");
    await page.getByRole("link", { name: "Alle Neuigkeiten" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Neuigkeiten");
    await expect(page.locator("#newsList h2")).toHaveText([
      "5. Januar 2027",
      "31. Dezember 2026",
      "30. Dezember 2026"
    ]);
    await expect(page.locator("#newsList section").first().locator("li")).toHaveText([
      "SitzungenEinsText zu Eins",
      "HaushaltZweiText zu Zwei"
    ]);
    await page.getByRole("link", { name: "Eins" }).click();
    await expect(page).toHaveURL(/\/sitzungen\.html#archive$/);
  });

  test("zeigt die Übersicht nur die neuesten drei", async ({ page }) => {
    await useNews(page);
    await page.goto("/");

    await expect(page.locator("#overviewNewsList li")).toHaveText([
      "Sitzungen Eins",
      "Haushalt Zwei",
      "Sitzplan Drei"
    ]);
    await expect(page.locator("#overviewNewsDate")).toHaveText("05.01.2027");
    // Oben neben oder unter der Überschrift, vor den Karten
    const news = await page.locator("#overviewNews").boundingBox();
    const cards = await page.locator(".overview-grid").first().boundingBox();
    expect(news.y + news.height).toBeLessThanOrEqual(cards.y);
  });

  test("sind von jeder Fußzeile aus erreichbar", async ({ page }) => {
    await page.goto("/haushalt/2025.html");
    await page.getByRole("contentinfo").getByRole("link", { name: "Neuigkeiten" }).click();
    await expect(page).toHaveURL(/\/neuigkeiten\.html$/);
    await expect(
      page.getByRole("contentinfo").locator('[aria-current="page"]')
    ).toHaveText("Neuigkeiten");
  });

  test("melden fehlende Daten", async ({ page }) => {
    await page.route("**/data/news.json", (route) => route.fulfill({ status: 500 }));
    await page.goto("/neuigkeiten.html");
    await expect(page.getByRole("alert")).toContainText("gerade nicht verfügbar");

    await page.goto("/");
    await expect(page.locator("#overviewNews")).toBeHidden();
  });

  // Prüft auch, dass jeder Link sein Ziel wirklich zeigt.
  test("führen mit echten Daten zum richtigen Abschnitt", async ({ page }) => {
    await page.goto("/neuigkeiten.html");
    const links = await page
      .locator("#newsList a")
      .evaluateAll((elements) => elements.map((element) => element.href));

    for (const href of new Set(links.filter((link) => link.includes("#")))) {
      await page.goto("about:blank");
      await page.goto(href);
      await expect(page.locator(new URL(href).hash)).toBeInViewport();
    }
  });

  for (const width of [320, 768]) {
    test(`passen auf ${width} Pixel Breite`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });

      for (const path of ["/", "/neuigkeiten.html"]) {
        await page.goto(path);
        await expect(page.locator(".news-area").first()).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth)
        ).toBeLessThanOrEqual(width);
      }
    });
  }
});
