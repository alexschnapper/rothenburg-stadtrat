import { expect, test } from "@playwright/test";

const meeting = (type, title, day) => ({
  id: day,
  type,
  title,
  start: `${day}T18:00:00Z`,
  end: `${day}T21:00:00Z`,
  location: "Rathaus",
  agendaUrl: null
});

async function open(
  page,
  meetings,
  now = "2027-01-10T12:00:00Z",
  updatedAt = now
) {
  await page.clock.install({ time: new Date(now) });
  await page.route("**/data/meetings.json", (route) =>
    route.fulfill({ json: { updatedAt, previousCouncil: null, meetings } })
  );
  await page.goto("/");
}

test.describe("Übersicht", () => {
  test("weist auf lange nicht aktualisierte Termine hin", async ({ page }) => {
    const council = [meeting("council", "Stadtrat", "2027-01-28")];

    await open(page, council, "2027-01-20T12:00:00Z", "2027-01-08T03:17:00Z");
    await expect(page.locator("#overviewMeeting")).toContainText(
      "Seit 12 Tagen nicht aktualisiert."
    );
  });

  test("zeigt aktuelle Angaben aus allen Bereichen", async ({ page }) => {
    await open(page, [
      meeting("other", "Ausschuss für Kultur", "2027-01-18"),
      meeting("council", "Stadtrat", "2027-01-28")
    ]);

    await expect(page.locator("#overviewCouncil .council-fan")).toBeVisible();
    // Nach Sitzen, bei Gleichstand nach dem Alphabet
    await expect(page.locator("#overviewCouncil p")).toHaveText(
      "24 Mitglieder in 5 Fraktionen: CSU 7, SPD 6, FRV 5, Grüne 3, UR 3"
    );
    await expect(page.locator("#overviewMeeting")).toContainText(
      "Noch 18 Tage"
    );
    await expect(page.locator("#overviewMeeting")).toContainText(
      "Stadtratssitzung: Donnerstag, 28. Januar 2027, 19:00\u00a0Uhr"
    );
    await expect(page.locator("#overviewBudget")).toContainText(
      "64,2\u00a0Mio.\u00a0€"
    );
    await expect(page.locator("#overviewBudget")).toContainText("Entwurf");
    await expect(page.locator("#overviewBudget")).toContainText(
      "voraussichtlich 22,8\u00a0Mio.\u00a0€"
    );
  });

  test("aktualisiert den Termin, wenn die Sitzung vorbei ist", async ({
    page
  }) => {
    await open(
      page,
      [meeting("council", "Stadtrat", "2027-01-28")],
      "2027-01-28T20:59:30Z"
    );

    await expect(page.locator("#overviewMeeting")).toContainText(
      "Heute um 19:00 Uhr"
    );
    await page.clock.runFor(61_000);
    await expect(page.locator("#overviewMeeting")).toBeHidden();
  });

  test("sucht direkt auf der Seite Sitzungen", async ({ page }) => {
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));

    await page.goto("/");
    await expect(page.locator("#overviewCounts")).toContainText(
      /^[\d.]+ Punkte aus \d+ Sitzungen, \d+ mit Beschlusstext$/
    );
    await page.getByRole("searchbox", { name: "Suchbegriff" }).fill("Grüngut & Co");
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/sitzungen\.html#suche=Gr%C3%BCngut\+%26\+Co$/);
    await expect(page.locator("#searchQuery")).toHaveValue("Grüngut & Co");
    // Der Suchbegriff erreicht keinen Server.
    expect(requests.filter((url) => url.includes("Gr%C3%BCngut"))).toEqual([]);
  });

  test("führt zu Suche, Themen und Karte", async ({ page }) => {
    for (const [name, target] of [
      ["Suche", "#searchTitle"],
      ["Themen im Stadtrat", "#topicsTitle"],
      ["Karte der Vorhaben", "h1"]
    ]) {
      await page.goto("/");
      await page.getByRole("link", { name, exact: true }).click();
      await expect(page).not.toHaveURL(/\/$/);
      await expect(page.locator(target)).toBeInViewport();
    }
  });

  test("führt unter der Einleitung zum Quiz", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /^Entdecke spielerisch im Quiz/ }).click();
    await expect(page).toHaveURL(/\/quiz\.html$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Quiz");
  });

  test("bleibt ohne Daten als Einstieg nutzbar", async ({ page }) => {
    await page.route("**/data/*.json", (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/");

    const cards = page.locator(".overview-card");
    await expect(cards).toHaveCount(7);
    // Die Sitzverteilung steht fest im HTML, alles andere fehlt.
    await expect(page.locator(".overview-data:visible")).toHaveCount(1);
    await expect(page.locator("#overviewCouncil")).toBeVisible();
    await cards.nth(1).click();
    await expect(page).toHaveURL(/\/sitzungen\.html$/);
  });
});
