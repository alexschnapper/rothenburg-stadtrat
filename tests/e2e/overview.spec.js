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

async function open(page, meetings, now = "2027-01-10T12:00:00Z") {
  await page.clock.install({ time: new Date(now) });
  await page.route("**/data/meetings.json", (route) =>
    route.fulfill({ json: { updatedAt: now, previousCouncil: null, meetings } })
  );
  await page.goto("/");
}

test.describe("Übersicht", () => {
  test("zeigt aktuelle Angaben aus allen Bereichen", async ({ page }) => {
    await open(page, [
      meeting("other", "Ausschuss für Kultur", "2027-01-18"),
      meeting("council", "Stadtrat", "2027-01-28")
    ]);

    await expect(page.locator("#overviewSeatmap")).toContainText(
      "24 Mitglieder"
    );
    await expect(page.locator(".overview-factions li")).toHaveText([
      // Nach Sitzen, bei Gleichstand nach dem Alphabet
      "CSU 7",
      "SPD 6",
      "FRV 5",
      "Grüne 3",
      "UR 3"
    ]);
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

  test("bleibt ohne Daten als Einstieg nutzbar", async ({ page }) => {
    await page.route("**/data/*.json", (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/");

    const cards = page.locator(".overview-card");
    await expect(cards).toHaveCount(3);
    await expect(page.locator(".overview-data:visible")).toHaveCount(0);
    await cards.nth(1).click();
    await expect(page).toHaveURL(/\/sitzungen\.html$/);
  });
});
