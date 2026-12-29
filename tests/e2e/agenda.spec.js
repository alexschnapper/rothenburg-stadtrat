import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Feste Beispieldaten, damit neue Tagesordnungen die Tests nicht brechen.
const agenda = {
  meeting: { committee: "council", date: "2027-01-28", time: "19:00", location: "Rathaus" },
  exportedAt: "2027-01-22",
  sourceUrl: "https://ratsinfo.rothenburg.de/tops/?__=abc",
  items: [
    { number: "1", title: "Genehmigung", reference: null, proposal: null },
    {
      number: "2",
      title: "Antrag des VZV Westmittelfranken/Nordschwaben auf Erhöhung",
      reference: "VL-1/2027",
      proposal: {
        kind: "Beschlussvorlage",
        department: "Kämmerei",
        background: ["Erster Absatz.", "Zweiter Absatz."],
        costs: [],
        decision: ["Der Stadtrat stimmt zu."]
      }
    },
    { number: "2.1", title: "Unterpunkt", reference: null, proposal: null }
  ]
};

async function mockAgenda(page) {
  await page.route("**/data/agendas/index.json", (route) =>
    route.fulfill({ json: ["2027-01-28"] })
  );
  await page.route("**/data/agendas/2027-01-28.json", (route) =>
    route.fulfill({ json: agenda })
  );
}

async function open(
  page,
  now = "2027-01-25T12:00:00Z",
  { councilDates = ["2027-01-28", "2027-02-18"], previousCouncil = null } = {}
) {
  await page.clock.install({ time: new Date(now) });
  await mockAgenda(page);
  await page.route("**/data/meetings.json", (route) =>
    route.fulfill({
      json: {
        updatedAt: "2027-01-25T03:17:00Z",
        previousCouncil,
        meetings: councilDates.map((date) => ({
          id: date,
          type: "council",
          title: "Stadtrat",
          start: `${date}T18:00:00Z`,
          end: `${date}T21:00:00Z`,
          location: "Rathaus",
          agendaUrl: null
        }))
      }
    })
  );
  // Vergangene Tagesordnungen erscheinen nur auf Wunsch.
  await page.goto(
    now < "2027-01-28T23"
      ? "/sitzungen.html"
      : "/sitzungen.html?sitzung=2027-01-28"
  );
  await expect(page.locator("#agenda")).toBeVisible();
}

test.describe("Tagesordnung", () => {
  for (const [name, now, title, notice, isToday] of [
    ["vor der Sitzung", "2027-01-27T22:59:00Z", "Nächste Sitzung", "kann anders entscheiden", false],
    ["am Sitzungstag", "2027-01-27T23:01:00Z", "Heute im Stadtrat", "kann anders entscheiden", true],
    ["nach der Sitzung", "2027-01-28T23:01:00Z", "Letzte Sitzung", "steht hier nicht", false]
  ]) {
    test(`ist ${name} richtig beschriftet`, async ({ page }) => {
      await open(page, now);

      await expect(page.locator("#agendaTitle")).toContainText(title);
      await expect(page.locator("#agendaNotice")).toContainText(notice);
      await expect(page.locator("#agendaMeeting")).toContainText(
        "Donnerstag, 28. Januar 2027"
      );
      await expect(page.locator(".agenda-today")).toHaveCount(
        isToday ? 1 : 0
      );
    });
  }

  for (const [name, now, calendar, title] of [
    ["einer älteren Sitzung", "2027-02-19T12:00:00Z", { councilDates: ["2027-02-25"], previousCouncil: "2027-02-18T18:00:00Z" }, "Tagesordnung vom 28.01.2027"],
    ["der letzten Sitzung", "2027-01-30T12:00:00Z", { councilDates: ["2027-02-18"], previousCouncil: "2027-01-28T18:00:00Z" }, "Letzte Sitzung: Tagesordnung"],
    ["der übernächsten Sitzung", "2027-01-10T12:00:00Z", { councilDates: ["2027-01-14", "2027-01-28"] }, "Tagesordnung vom 28.01.2027"],
    ["einer abgesagten Sitzung", "2027-01-28T12:00:00Z", { councilDates: ["2027-02-18"] }, "Tagesordnung vom 28.01.2027"],
    ["ohne Angaben im Kalender", "2027-01-30T12:00:00Z", { councilDates: [] }, "Tagesordnung vom 28.01.2027"]
  ]) {
    test(`überschreibt die Tagesordnung ${name} passend`, async ({ page }) => {
      await open(page, now, calendar);

      await expect(page.locator("#agendaTitle")).toHaveText(title);
      await expect(page.locator(".agenda-today")).toHaveCount(0);
    });
  }

  test("klappt Vorlagen per Tastatur auf", async ({ page }) => {
    await open(page);

    await expect(page.locator(".agenda-item")).toHaveCount(3);
    await expect(page.locator("#agenda details")).toHaveCount(1);

    const decision = page.getByText("Der Stadtrat stimmt zu.");
    await expect(decision).toBeHidden();

    await page.locator("#agenda summary").focus();
    await page.keyboard.press("Enter");

    await expect(decision).toBeVisible();
    await expect(page.locator("#agenda details")).toContainText(
      "Beschlussvorlage VL-1/2027 · Kämmerei"
    );
    // Leere Abschnitte erscheinen nicht.
    await expect(page.getByText("Finanzielle Auswirkungen")).toHaveCount(0);
  });

  test.describe("mit Beschlusstexten", () => {
    const openPast = async (page, votes) => {
      await page.route("**/data/resolutions/index.json", (route) =>
        route.fulfill({ json: ["2027-01-28"] })
      );
      await page.route("**/data/resolutions/2027-01-28.json", (route) =>
        route.fulfill({ json: votes })
      );
      await open(page, "2027-02-01T12:00:00Z");
    };

    test("zeigt Wortlaut und Ergebnis", async ({ page }) => {
      await openPast(page, {
        1: [{ text: ["Die Niederschrift wird genehmigt."], result: ["Einstimmig"] }],
        2: [{
          text: ["Der Stadtrat stimmt mit Auflagen zu."],
          result: ["20 Ja-Stimmen, 3 Gegenstimmen", "Abstimmung ohne Stadtrat Muster"]
        }]
      });

      await expect(page.locator("#agendaNotice")).toContainText("Beschluss und Ergebnis");
      const item = page.locator('[id="top-2"]');
      const short = item.locator(".agenda-result");

      await expect(short).toHaveText("Ergebnis: 20 Ja-Stimmen, 3 Gegenstimmen");
      await item.locator("summary").click();
      await expect(short).toBeHidden();
      await expect(item.locator(".agenda-resolution")).toContainText("mit Auflagen");
      await expect(item.locator(".agenda-vote")).toHaveText(
        "Ergebnis: 20 Ja-Stimmen, 3 Gegenstimmen · Abstimmung ohne Stadtrat Muster"
      );
      // Der Vorschlag bleibt zum Vergleich stehen.
      await expect(item.locator(".agenda-decision")).toContainText("Der Stadtrat stimmt zu.");

      // Auch Punkte ohne Vorlage lassen sich aufklappen.
      await page.locator('[id="top-1"] summary').click();
      await expect(page.getByText("Die Niederschrift wird genehmigt.")).toBeVisible();

      const { violations } = await new AxeBuilder({ page })
        .include("#agenda")
        .analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
    });

    test("wiederholt einen unveränderten Vorschlag nicht", async ({ page }) => {
      await openPast(page, {
        2: [{ text: ["Der Stadtrat stimmt zu."], result: ["Einstimmig"] }]
      });
      await page.locator('[id="top-2"] summary').click();

      await expect(page.getByText("unveränderten Vorschlag")).toBeVisible();
      await expect(page.getByText("Der Stadtrat stimmt zu.")).toHaveCount(1);
    });
  });

  test("nennt fehlende Ergebnisse nur nach der Sitzung", async ({ page }) => {
    await open(page);
    await expect(page.locator(".agenda-result-missing")).toHaveCount(0);

    await page.clock.setFixedTime(new Date("2027-02-01T12:00:00Z"));
    await page.goto("/sitzungen.html?sitzung=2027-01-28");
    await page.locator("#agenda summary").click();
    await expect(page.locator(".agenda-result-missing")).toBeVisible();
  });

  test("ist aus dem Terminbereich erreichbar", async ({ page }) => {
    await open(page);

    await page.getByRole("link", { name: "Tagesordnung hier lesen" }).click();
    await expect(page.locator("#agendaTitle")).toBeInViewport();
  });

  test("weist auf eine fehlende Tagesordnung hin", async ({ page }) => {
    await page.route("**/data/agendas/*.json", (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/sitzungen.html?sitzung=2026-11-26");

    await expect(page.locator("#agendaEmpty")).toBeVisible();
    await expect(page.locator("#agenda")).toBeHidden();
    await expect(page.locator("#agendaLink")).toBeHidden();
  });

  test("ist barrierearm und passt auf schmale Bildschirme", async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, "2027-01-28T12:00:00Z");
    await page.locator("#agenda summary").click();

    const { violations } = await new AxeBuilder({ page })
      .include("#agenda")
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);

    const { overflow, summaryHeight, numberHeights } = await page.evaluate(
      () => ({
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        summaryHeight: document
          .querySelector("#agenda summary")
          .getBoundingClientRect().height,
        numberHeights: [...document.querySelectorAll(".agenda-number")].map(
          (element) => element.getClientRects().length
        )
      })
    );

    expect(overflow).toBeLessThanOrEqual(0);
    expect(summaryHeight).toBeGreaterThanOrEqual(44);
    expect(numberHeights).toEqual([1, 1, 1]);
  });
});
