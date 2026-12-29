import { expect, test } from "@playwright/test";

const agenda = (date, title) => ({
  meeting: { date, time: "19:00", location: "Rathaus" },
  exportedAt: date,
  sourceUrl: "https://ratsinfo.rothenburg.de/tops/?__=abc",
  items: [{ number: "1", title, reference: null, proposal: null }]
});
const past = (date, title = "Stadtrat") => ({
  date,
  title,
  agendaUrl: `https://ratsinfo.rothenburg.de/tops/?__=${date}`
});

async function open(
  page,
  path = "/sitzungen.html",
  calendar = null,
  older = []
) {
  const files = {
    "agendas/index.json": [
      ...older.map(({ date }) => date),
      "2025-03-27",
      "2026-11-26"
    ],
    "agendas/2025-03-27.json": agenda("2025-03-27", "Alter Punkt"),
    "agendas/2026-11-26.json": agenda("2026-11-26", "Neuer Punkt"),
    "council-meetings.json": [
      ...older,
      past("2025-02-27", "Stadtrat – Verabschiedung Haushalt"),
      past("2025-03-27"),
      past("2026-11-26")
    ],
    "meetings.json": calendar ?? {
      updatedAt: "2027-01-10T03:17:00Z",
      previousCouncil: "2026-12-17T18:00:00Z",
      pastCouncil: [past("2026-11-26"), past("2026-12-17")],
      meetings: []
    }
  };

  await page.clock.install({ time: new Date("2027-01-10T12:00:00Z") });

  for (const [file, json] of Object.entries(files)) {
    await page.route(`**/data/${file}`, (route) => route.fulfill({ json }));
  }

  await page.goto(path);
  await expect(page.locator("#archive")).toBeVisible();
}

test.describe("Vergangene Sitzungen", () => {
  test("nennt eingepflegte und fehlende Sitzungen", async ({ page }) => {
    await open(page);

    // Gespeicherte Sitzungen und Kalender zusammen, ohne Doppelte.
    await expect(page.locator("#archiveSummary")).toHaveText(
      "2 von 4 Stadtratssitzungen seit Februar 2025 sind eingepflegt."
    );
    expect(
      await page
        .locator("#archiveBar")
        .evaluate(
          (bar) => bar.offsetWidth / bar.parentElement.clientWidth
        )
    ).toBeCloseTo(0.5, 1);

    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveText(["2026 1 von 2", "2025 1 von 2"]);
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");

    const items = page.locator(".archive-item:visible");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("17. Dezember 2026");
    await expect(items.nth(0)).toContainText("Noch nicht eingepflegt");
    await expect(
      items.nth(0).getByRole("link", {
        name: "Original ansehen: 17. Dezember 2026"
      })
    ).toHaveAttribute("href", /2026-12-17$/);
    await expect(items.nth(1)).toContainText("Tagesordnung eingepflegt");
  });

  test("öffnet eine ältere Tagesordnung", async ({ page }) => {
    await open(page);
    await expect(page.locator("#agendaList")).toContainText("Neuer Punkt");

    await page.getByRole("tab", { name: "2025" }).click();
    await expect(page.getByText("Verabschiedung Haushalt")).toBeVisible();
    await page.getByRole("link", { name: "27. März 2025", exact: true }).click();

    await expect(page).toHaveURL(/\?sitzung=2025-03-27#agenda$/);
    await expect(page.locator("#agendaTitle")).toHaveText(
      "Tagesordnung vom 27.03.2025"
    );
    await expect(page.locator("#agendaList")).toContainText("Alter Punkt");
    await expect(page.locator("#agendaTitle")).toBeInViewport();
    await expect(page.locator("#agenda")).toBeFocused();
    await expect(page.locator(".archive-item a[aria-current]")).toHaveText(
      "27. März 2025"
    );
    await expect(page.locator(".archive-item:visible")).toHaveCount(2);
    await expect(page.getByRole("tab", { name: "2025" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  test("wechselt die Jahre per Pfeiltasten", async ({ page }) => {
    await open(page);
    await page.getByRole("tab", { name: "2026" }).focus();

    for (const [key, year] of [
      ["ArrowRight", "2025"],
      ["ArrowRight", "2026"],
      ["End", "2025"],
      ["Home", "2026"],
      ["ArrowLeft", "2025"]
    ]) {
      await page.keyboard.press(key);
      await expect(page.getByRole("tab", { name: year })).toBeFocused();
      await expect(page.getByRole("tabpanel")).toHaveCount(1);
      await expect(page.getByRole("tabpanel")).toContainText(year);
    }
  });

  test("zeigt bei unbekannter Sitzung einen Hinweis", async ({ page }) => {
    await open(page, "/sitzungen.html?sitzung=2025-02-27");

    await expect(page.locator("#agendaEmpty")).toBeVisible();
    await expect(page.locator("#agenda")).toBeHidden();
  });

  test("nennt Jahre ohne vollständige Terminliste", async ({ page }) => {
    await page.route("**/data/agendas/2011-01-27.json", (route) =>
      route.fulfill({
        json: { ...agenda("2011-01-27", "Uralt"), sourceUrl: null }
      })
    );
    await open(page, "/sitzungen.html?sitzung=2011-01-27", null, [
      { date: "2011-01-27", title: "Stadtrat", agendaUrl: null, manual: true }
    ]);

    await expect(page.getByRole("tab", { name: "2011" })).toHaveText(
      "2011 1 eingepflegt"
    );
    await expect(page.getByRole("tabpanel")).toContainText(
      "Für 2011 liegt keine vollständige Terminliste vor."
    );
    await expect(page.locator("#agendaList")).toContainText("Uralt");
    await expect(page.locator("#agendaSource")).toBeHidden();
    // Ältere Sitzungen zählen nicht zur bekannten Gesamtzahl.
    await expect(page.locator("#archiveSummary")).toContainText("2 von 4");
    await expect(page.locator("#archiveOlder")).toContainText(
      "eingepflegt: 1."
    );
  });

  test("funktioniert ohne Kalender", async ({ page }) => {
    await open(page, "/sitzungen.html", {});

    await expect(page.locator("#archiveSummary")).toContainText("2 von 3");
  });

  test("passt auf schmale Bildschirme", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page);
    await page.getByRole("tab", { name: "2025" }).click();

    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
    ).toBeLessThanOrEqual(0);
  });
});
