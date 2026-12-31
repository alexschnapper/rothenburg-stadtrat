import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const agendaUrl = "https://ratsinfo.rothenburg.de/tops/?__=abc";

function meeting(start, end, title, type = "council") {
  return {
    id: start,
    type,
    title,
    start,
    end,
    location: "Rathaus, Sitzungssaal",
    agendaUrl
  };
}

const committee = meeting(
  "2027-01-18T17:00:00Z",
  "2027-01-18T19:30:00Z",
  "Ausschuss für Bau, Umwelt und Klimaschutz sowie Liegenschaftsangelegenheiten",
  "other"
);
const january = meeting(
  "2027-01-28T18:00:00Z",
  "2027-01-28T21:00:00Z",
  "Stadtrat"
);
const april = meeting(
  "2027-04-22T17:00:00Z",
  "2027-04-22T20:00:00Z",
  "Stadtrat – Verabschiedung Haushalt"
);

async function open(page, now, meetings = [committee, january, april]) {
  await page.clock.install({ time: new Date(now) });
  await page.route("**/data/meetings.json", (route) =>
    route.fulfill({
      json: { updatedAt: "2027-01-10T03:17:00Z", meetings }
    })
  );
  await page.goto("/sitzungen.html");
  await expect(page.locator("#archive")).toBeVisible();
}

test.describe("Nächste Sitzung", () => {
  test("zeigt den Stadtrat groß und den Ausschuss davor", async ({
    page
  }) => {
    await open(page, "2027-01-10T12:00:00Z");

    const section = page.getByRole("region", {
      name: "Nächste Stadtratssitzung"
    });

    await expect(section).toContainText("Noch 18 Tage");
    await expect(section).toContainText(
      "Donnerstag, 28. Januar 2027, 19:00 Uhr"
    );
    await expect(section).toContainText("Rathaus, Sitzungssaal");
    await expect(page.locator("#earlierMeeting")).toContainText(
      /Davor: Ausschuss für Bau.*18\.01\.2027, 18:00\sUhr/
    );
    await expect(section).toContainText("Stand 10.01.2027");
    await expect(
      section.getByRole("link", { name: /Ratsinformationssystem/ })
    ).toHaveAttribute("href", agendaUrl);
  });

  for (const [name, now, text] of [
    ["am Vortag kurz vor Mitternacht", "2027-01-27T22:59:00Z", "Morgen"],
    ["am Sitzungstag ab Mitternacht", "2027-01-27T23:01:00Z", "Heute um 19:00 Uhr"],
    ["während der Sitzung", "2027-01-28T20:59:00Z", "Heute um 19:00 Uhr"],
    ["über die Zeitumstellung hinweg", "2027-03-27T12:00:00Z", "Noch 26 Tage"],
    ["über den Jahreswechsel hinweg", "2026-12-31T22:59:00Z", "Noch 28 Tage"]
  ]) {
    test(`zählt ${name} richtig`, async ({ page }) => {
      await open(page, now);
      await expect(page.locator("#nextMeetingCountdown")).toHaveText(text);
    });
  }

  test("weist erst bei altem Stand darauf hin", async ({ page }) => {
    // Abgerufen am 10. Januar: Am 19. ist der Stand neun Tage alt.
    await open(page, "2027-01-19T22:58:00Z");
    await expect(page.locator("#nextMeetingUpdated")).toBeVisible();
    await expect(page.locator("#meetingsStale")).toBeHidden();

    await page.clock.runFor(3 * 60 * 1000);

    await expect(page.locator("#meetingsStale")).toHaveText(
      "Seit 10 Tagen nicht aktualisiert. Bitte prüfe den Termin im Ratsinformationssystem."
    );
    await expect(page.locator("#nextMeetingUpdated")).toContainText(
      "Stand 10.01.2027"
    );

    const { violations } = await new AxeBuilder({ page })
      .include("#nextMeeting")
      .analyze();

    expect(violations).toEqual([]);
  });

  test("wechselt nach dem Ende von selbst zur nächsten", async ({ page }) => {
    await open(page, "2027-01-28T20:58:00Z");
    await expect(page.locator("#nextMeetingDate")).toContainText("28. Januar");

    await page.clock.runFor(3 * 60 * 1000);

    await expect(page.locator("#nextMeetingDate")).toContainText(
      "22. April 2027, 19:00 Uhr"
    );
    await expect(page.locator("#nextMeetingSubject")).toHaveText(
      "Verabschiedung Haushalt"
    );
    await expect(page.locator("#earlierMeeting")).toBeHidden();
  });

  for (const { width, beside } of [
    { width: 1280, beside: true },
    { width: 901, beside: true },
    { width: 900, beside: false }
  ]) {
    test(`steht bei ${width}px ${beside ? "neben" : "unter"} der Überschrift`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page, "2027-01-10T12:00:00Z");

      const intro = await page.locator(".intro").boundingBox();
      const box = await page.locator("#nextMeeting").boundingBox();

      if (beside) {
        expect(box.x).toBeGreaterThanOrEqual(intro.x + intro.width);
        expect(box.y).toBeLessThan(intro.y + intro.height);
      } else {
        expect(box.y).toBeGreaterThanOrEqual(intro.y + intro.height);
      }
    });
  }

  test("zeigt ohne Stadtratstermin das nächste Gremium", async ({ page }) => {
    await open(page, "2027-01-10T12:00:00Z", [committee]);

    await expect(page.locator("#nextMeetingTitle")).toHaveText(
      "Nächste Sitzung"
    );
    await expect(page.locator("#nextMeetingSubject")).toContainText(
      "Ausschuss für Bau"
    );
  });

  test("zeigt nach dem letzten Termin nichts Veraltetes", async ({ page }) => {
    await open(page, "2027-05-01T12:00:00Z");
    await expect(page.locator("#nextMeeting")).toBeHidden();
    await expect(page.locator("#meetingsEmpty")).toBeVisible();
  });

  for (const status of [404, 500]) {
    test(`weist bei Status ${status} auf fehlende Termine hin`, async ({ page }) => {
      await page.route("**/data/meetings.json", (route) =>
        route.fulfill({ status })
      );
      await page.goto("/sitzungen.html");

      // Suche und vergangene Sitzungen erscheinen trotzdem.
      await expect(page.locator("#search")).toBeVisible();
      await expect(page.locator("#archive")).toBeVisible();
      await expect(page.locator("#nextMeeting")).toBeHidden();
      await expect(page.locator("#meetingsEmpty")).toBeVisible();
      await expect(page.getByRole("alert")).toHaveCount(0);
    });
  }

  test("ist barrierearm und passt auf schmale Bildschirme", async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, "2027-01-10T12:00:00Z");

    const { violations } = await new AxeBuilder({ page })
      .include("#nextMeeting")
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);

    await expect(page.locator("#nextMeeting [aria-live]")).toHaveCount(0);

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
