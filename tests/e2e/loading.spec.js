import { expect, test } from "@playwright/test";

const NOTICE = "Daten werden geladen …";
const PAGES = [
  ["index.html", "budget.json"],
  ["stadtrat.html", "meetings.json"],
  ["sitzplan.html", "people.json"],
  ["sitzungen.html", "past-meetings.json"],
  ["haushalt.html", "budget.json"],
  ["haushalt/2027.html", "budget.json"],
  ["haushalt/2018.html", "budget-history.json"],
  ["vorhabenkarte.html", "project-map.json"],
  ["quiz.html", "quiz-timeline.json"],
  ["neuigkeiten.html", "news.json"]
];

const notice = (page) => page.locator(".loading-notice");

// Hält eine Datei zurück, bis der Test sie freigibt.
async function holdBack(page, pattern) {
  let release;
  const released = new Promise((resolve) => { release = resolve; });

  await page.route(pattern, async (route) => {
    await released;
    await route.continue();
  });

  return release;
}

for (const [path, file] of PAGES) {
  test(`${path} zeigt bei langsamem Netz, dass Daten laden`, async ({ page }) => {
    const release = await holdBack(page, `**/data/${file}`);

    await page.goto(`/${path}`, { waitUntil: "domcontentloaded" });
    await expect(notice(page)).toHaveText(NOTICE);
    await expect(notice(page)).toBeInViewport({ ratio: 1 });
    await expect(notice(page)).toHaveRole("status");

    release();
    await expect(notice(page)).toBeEmpty();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
}

test("zeigt bei schnellem Netz keinen Hinweis", async ({ page }) => {
  // Auch ein kurzes Aufblitzen zählt.
  await page.addInitScript(() => {
    window.loadingTexts = [];
    new MutationObserver(() => {
      const text = document.querySelector(".loading-notice")?.textContent;

      if (text) {
        window.loadingTexts.push(text);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.clock.install();
  await page.goto("/neuigkeiten.html");
  await expect(page.locator("#newsList h3").first()).toBeVisible();
  await page.clock.runFor(2000);

  expect(await page.evaluate(() => window.loadingTexts)).toEqual([]);
});

test("ersetzt den Hinweis durch die Fehlermeldung", async ({ page }) => {
  let release;
  const released = new Promise((resolve) => { release = resolve; });

  await page.route("**/data/quiz-timeline.json", async (route) => {
    await released;
    await route.fulfill({ status: 500 });
  });
  await page.goto("/quiz.html", { waitUntil: "domcontentloaded" });
  await expect(notice(page)).toHaveText(NOTICE);

  release();
  await expect(page.getByRole("alert")).toContainText(
    "Das Quiz ist gerade nicht verfügbar."
  );
  await expect(notice(page)).toBeEmpty();
  await expect(page.locator("#quizContent")).toBeHidden();
});

for (const [file, parts, hidden] of [
  [
    "agendas/index.json",
    "Suche, Themen im Stadtrat, Vergangene Sitzungen",
    ["#search", "#topics", "#archive"]
  ],
  ["agenda-tags.json", "Themen im Stadtrat, Schlagwörter", ["#topics"]],
  ["past-meetings.json", "Vergangene Sitzungen", []],
  ["resolutions/index.json", "Beschlüsse", []],
  ["resolutions/2026-11-26.json", "Beschlüsse", []],
  ["faction-motions.json", "Anträge der Fraktionen", []],
  ["project-links.json", "Links zum Haushalt", []],
  ["meeting-counts.json", "Zahl der Punkte", []]
]) {
  test(`Sitzungen nennen, was ohne ${file} fehlt`, async ({ page }) => {
    // Der Kalender liegt nicht im Repository und nennt auch vergangene Sitzungen.
    await page.route("**/data/meetings.json", (route) =>
      route.fulfill({
        json: {
          updatedAt: "2026-12-28T03:17:00.000Z",
          previousCouncil: "2026-12-17T18:00:00.000Z",
          pastMeetings: [
            { date: "2026-12-17", committee: "council", title: "Stadtrat", agendaUrl: null }
          ],
          meetings: []
        }
      })
    );
    await page.route(`**/data/${file}`, (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/sitzungen.html?sitzung=2026-11-26");

    await expect(page.getByRole("alert")).toHaveText(
      "Einige Daten konnten nicht geladen werden. " +
        `Hier fehlen deshalb Angaben: ${parts}. Versuche es später noch einmal.`
    );

    for (const id of ["#search", "#topics", "#archive"]) {
      await expect(page.locator(id)).toBeVisible({
        visible: !hidden.includes(id)
      });
    }
  });
}

test("Haushaltsjahre nennen, dass Daten fehlen", async ({ page }) => {
  await page.route("**/data/budget.json", (route) =>
    route.fulfill({ status: 500 })
  );
  await page.goto("/haushalt/2027.html");
  await expect(page.getByRole("alert")).toContainText("nicht verfügbar");
});

// Die Zahlen stehen im HTML, es entfällt nur die Ansicht als Ring.
test("Haushaltsjahre vor 2019 bleiben ohne Daten vollständig", async ({ page }) => {
  await page.route("**/data/budget-history.json", (route) =>
    route.fulfill({ status: 500 })
  );
  await page.goto("/haushalt/2018.html");
  await expect(
    page.locator('table[aria-labelledby="operatingAreasTitle"] tbody tr')
  ).toHaveCount(10);
});

test("die Suche zeigt beim Laden nur ihren eigenen Hinweis", async ({ page }) => {
  await page.goto("/sitzungen.html");
  await expect(page.locator("#search")).toBeVisible();
  await expect(notice(page)).toBeEmpty();

  const release = await holdBack(page, /\/data\/agendas\/\d{4}-/);

  await page.locator("#searchForm [name=suche]").fill("Radweg");
  await page.locator("#searchForm [name=suche]").press("Enter");
  await expect(page.locator("#searchStatus")).toHaveText("Suche läuft …");
  // Länger als die Wartezeit, nach der der allgemeine Hinweis käme.
  await page.waitForTimeout(700);
  await expect(notice(page)).toBeEmpty();

  release();
  await expect(page.locator("#searchStatus")).toContainText("Treffer");
});

test.describe("ohne JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("nennt der Sitzplan, was fehlt", async ({ page }) => {
    await page.goto("/sitzplan.html");

    const note = page.locator("noscript p");

    await expect(note).toBeVisible();
    await expect(note).toContainText("wird JavaScript benötigt");
  });
});
