import { expect, test } from "@playwright/test";

const ids = [
  "2016-01-28",
  "2025-03-27",
  "2026-10-01",
  "2026-10-19-bau",
  "2026-11-26",
  "2027-01-28"
];
const tags = {
  "2016-01-28": { 1: ["kultur"] },
  "2025-03-27": { 1: ["bauen"] },
  "2026-10-01": { 1: ["verkehr", "bauen"], 2: ["verkehr"] },
  // Ausschüsse und bevorstehende Sitzungen zählen nicht.
  "2026-10-19-bau": { 1: ["sport"] },
  "2026-11-26": { 1: ["verkehr"], 2: ["finanzen"] },
  "2027-01-28": { 1: ["sport"] }
};
const meeting = (date, extra = {}) => ({
  date,
  committee: "council",
  title: "Stadtrat",
  agendaUrl: null,
  ...extra
});

async function open(page, itemTags = tags) {
  const files = {
    "agendas/index.json": ids,
    "agenda-tags.json": itemTags,
    "resolutions/index.json": [],
    "past-meetings.json": [
      meeting("2016-01-28", { manual: true }),
      ...["2025-03-27", "2026-10-01", "2026-11-26", "2026-12-17"].map((date) =>
        meeting(date)
      )
    ],
    "meetings.json": {
      updatedAt: "2027-01-10T03:17:00Z",
      pastMeetings: [],
      meetings: []
    }
  };

  await page.clock.install({ time: new Date("2027-01-10T12:00:00Z") });
  await page.route("**/data/agendas/*.json", (route) => {
    const id = route.request().url().match(/([^/]+)\.json/)[1];

    return route.fulfill({
      json: {
        meeting: {
          committee: id.slice(11) || "council",
          date: id.slice(0, 10),
          time: "19:00",
          location: "Rathaus"
        },
        exportedAt: id.slice(0, 10),
        sourceUrl: null,
        items: Object.keys(tags[id] ?? {}).map((number) => ({
          number,
          title: `Punkt ${number}`,
          reference: null,
          proposal: null
        }))
      }
    });
  });

  for (const [file, json] of Object.entries(files)) {
    await page.route(`**/data/${file}`, (route) => route.fulfill({ json }));
  }

  await page.goto("/sitzungen.html");
  await expect(page.locator("#archive")).toBeVisible();
}

test.describe("Themen im Stadtrat", () => {
  test("zählt die Punkte des neuesten Jahres", async ({ page }) => {
    await open(page);

    await expect(page.locator(".topic")).toHaveText([
      "Verkehr3",
      "Bauen & Wohnen1",
      "Finanzen1"
    ]);
    await expect(page.locator("#topicsBasis")).toHaveText(
      "Eingepflegte Stadtratssitzungen 2026: 2 von 3. Punkte mit Schlagwort: 4."
    );
    const width = (index) =>
      page
        .locator(".topic-bar")
        .nth(index)
        .evaluate((bar) => bar.offsetWidth / bar.parentElement.offsetWidth);
    expect(await width(0)).toBeCloseTo(1, 1);
    expect(await width(1)).toBeCloseTo(1 / 3, 1);
  });

  test("führt zu genau den gezählten Punkten", async ({ page }) => {
    await open(page);
    await page
      .locator("#topicsList")
      .getByRole("link", { name: "Verkehr" })
      .click();

    await expect(page).toHaveURL(
      /#schlagwort=verkehr&gremium=council&jahr=2026$/
    );
    await expect(page.locator("#searchStatus")).toHaveText(
      "3 Punkte zum Schlagwort „Verkehr“"
    );
  });

  test("wechselt den Zeitraum und nennt Lücken", async ({ page }) => {
    await open(page);
    const select = page.getByLabel("Zeitraum");

    await expect(select.locator("option")).toHaveText([
      "2026",
      "2025",
      "2016",
      "Alle Jahre"
    ]);
    await select.selectOption("2016");
    await expect(page.locator(".topic")).toHaveText(["Kultur & Tourismus1"]);
    await expect(page.locator("#topicsBasis")).toContainText(
      "Stadtratssitzungen 2016: 1, weitere können fehlen."
    );

    await select.selectOption({ label: "Alle Jahre" });
    await expect(page.locator(".topic").first()).toHaveText("Verkehr3");
    await expect(page.locator(".topic a").first()).toHaveAttribute(
      "href",
      "#schlagwort=verkehr&gremium=council"
    );
  });

  test("zeigt alle Jahre als Tabelle ohne seitliches Scrollen der Seite", async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page);
    await page.getByText("Alle Jahre als Tabelle").click();

    const table = page.locator(".topic-table");
    await expect(table.getByRole("row", { name: /Verkehr/ })).toHaveText(
      "Verkehr300"
    );
    await expect(
      table.getByRole("row", { name: /Eingepflegte Sitzungen/ })
    ).toHaveText("Eingepflegte Sitzungen211");
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
    ).toBeLessThanOrEqual(0);
  });

  test("entfällt ohne Schlagwörter", async ({ page }) => {
    await open(page, {});
    await expect(page.locator("#topics")).toBeHidden();
  });
});
