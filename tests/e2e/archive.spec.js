import { expect, test } from "@playwright/test";

const agenda = (date, title, committee = "council") => ({
  meeting: { committee, date, time: "19:00", location: "Rathaus" },
  exportedAt: date,
  sourceUrl: "https://ratsinfo.rothenburg.de/tops/?__=abc",
  items: [{ number: "1", title, reference: null, proposal: null }]
});
const past = (date, title = "Stadtrat", committee = "council") => ({
  date,
  committee,
  title,
  agendaUrl: `https://ratsinfo.rothenburg.de/tops/?__=${date}`
});

async function open(
  page,
  path = "/sitzungen.html",
  calendar = null,
  older = [],
  ids = null
) {
  const files = {
    "agendas/index.json": ids ?? [
      ...older.map(({ date }) => date),
      "2025-03-27",
      "2026-11-26"
    ],
    "agendas/2025-03-27.json": agenda("2025-03-27", "Alter Punkt"),
    "agendas/2026-11-26.json": agenda("2026-11-26", "Neuer Punkt"),
    "meeting-counts.json": {
      "2026-11-26": { items: 12, resolutions: 10 },
      "2025-03-27": { items: 1, resolutions: 0 }
    },
    "past-meetings.json": [
      ...older,
      past("2025-02-27", "Stadtrat – Verabschiedung Haushalt"),
      past("2025-03-27"),
      past("2026-11-26")
    ],
    "meetings.json": calendar ?? {
      updatedAt: "2027-01-10T03:17:00Z",
      previousCouncil: "2026-12-17T18:00:00Z",
      pastMeetings: [past("2026-11-26"), past("2026-12-17")],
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

const yearToggle = (page) => page.locator("#archiveYear .year-picker-toggle");
const previousMonth = (page) =>
  page.getByRole("button", { name: "Vorheriger Monat mit Sitzungen" });
const nextMonth = (page) =>
  page.getByRole("button", { name: "Nächster Monat mit Sitzungen" });

async function pickYear(page, year) {
  await yearToggle(page).click();
  await page
    .locator("#archiveYearPanel")
    .getByRole("button", { name: year })
    .click();
}

test.describe("Vergangene Sitzungen", () => {
  test("füllt das Formular für eine fehlende Sitzung aus", async ({ page }) => {
    await open(page, "/sitzungen.html", null, [], ["2026-11-26"]);

    const href = await page
      .getByRole("link", {
        name: "Unterlagen beitragen (externer Link): 17. Dezember 2026, Stadtrat"
      })
      .getAttribute("href");
    const footer = await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Unterlagen beitragen" })
      .getAttribute("href");

    expect(href.startsWith(`${footer}&`)).toBe(true);
    expect(href).not.toContain("+");
    expect(Object.fromEntries(new URL(href).searchParams)).toEqual({
      template: "missing_documents.yml",
      title: "[Unterlagen]: Stadtrat 17.12.2026",
      datum: "17.12.2026",
      link: "https://ratsinfo.rothenburg.de/tops/?__=2026-12-17"
    });
  });

  test("nennt eingepflegte und fehlende Sitzungen", async ({ page }) => {
    await open(page);

    // Gespeicherte Sitzungen und Kalender zusammen, ohne Doppelte.
    await expect(page.locator("#archiveSummary")).toHaveText(
      "2 von 4 Stadtratssitzungen seit Februar 2025 sind eingepflegt."
    );
    expect(
      await page
        .locator(".archive-bar")
        .evaluate(
          (bar) => bar.offsetWidth / bar.parentElement.clientWidth
        )
    ).toBeCloseTo(0.5, 1);

    await expect(yearToggle(page)).toHaveText("Jahr: 2026");
    await expect(page.locator("#archiveYearStatus")).toHaveText(
      "2026: 1 von 2 Tagesordnungen eingepflegt."
    );
    await expect(page.locator("#archivePeriod")).toHaveText(
      "Dezember 2026: 1 Sitzung"
    );

    const items = page.locator(".archive-item");
    await expect(items).toHaveCount(1);
    await expect(items).toContainText("17. Dezember");
    await expect(items).toContainText("Noch nicht eingepflegt");
    await expect(
      items.getByRole("link", {
        name: "Original bei der Stadt ansehen (externer Link): 17. Dezember 2026, Stadtrat"
      })
    ).toHaveAttribute("href", /2026-12-17$/);

    await previousMonth(page).click();
    await expect(items).toContainText("12 Punkte · 10 mit Beschlusstext");
    await expect(
      items.getByRole("link", { name: /Unterlagen beitragen/ })
    ).toHaveCount(0);

    // Ohne Beschlusstexte steht nur die Zahl der Punkte.
    await pickYear(page, "2025");
    await expect(page.locator("#archivePeriod")).toHaveText("März 2025: 1 Sitzung");
    await expect(items.locator(".archive-available")).toHaveText("1 Punkt");
  });

  test("zeigt den Monat als Kalender", async ({ page }) => {
    await open(page, "/sitzungen.html", null, [
      past("2026-12-07", "Ausschuss für Kultur", "kultur"),
      past("2026-12-17", "Ausschuss für Bau", "bau")
    ]);

    const table = page.getByRole("table", { name: "Dezember 2026" });
    const rows = table.getByRole("row");
    // Der 1. Dezember 2026 ist ein Dienstag.
    await expect(rows.nth(1).getByRole("cell")).toHaveText([
      "", "1", "2", "3", "4", "5", "6"
    ]);
    await expect(table.getByRole("button")).toHaveCount(2);

    const day = table.getByRole("button", {
      name: "17. Dezember: Bauausschuss, Stadtrat, Noch nicht eingepflegt"
    });
    const items = page.locator(".archive-item");
    await expect(items).toHaveCount(3);
    await expect(items.first()).toContainText("7. Dezember");
    await day.click();
    await expect(day).toBeFocused();
    await expect(day).toHaveAttribute("aria-pressed", "true");
    await expect(items).toHaveCount(2);
    await expect(page.locator("#archivePeriod")).toHaveText(
      "Donnerstag, 17. Dezember 2026: 2 Sitzungen"
    );
    await page.getByRole("button", { name: "Ganzen Monat zeigen" }).click();
    await expect(items).toHaveCount(3);
    await expect(day).toBeFocused();
  });

  test("blättert zu Monaten mit Sitzungen", async ({ page }) => {
    await open(page);

    const previous = previousMonth(page);
    const next = nextMonth(page);
    await expect(next).toBeDisabled();

    for (const name of ["November 2026", "März 2025", "Februar 2025"]) {
      await previous.click();
      await expect(page.locator("#archiveMonth")).toHaveText(name);
    }

    await expect(previous).toBeDisabled();
    await expect(yearToggle(page)).toHaveText("Jahr: 2025");
    await next.click();
    await expect(page.locator("#archiveMonth")).toHaveText("März 2025");
  });

  test("behält den Tastaturfokus am Ende des Blätterns", async ({ page }) => {
    await open(page);

    const month = page.locator("#archiveMonth");
    await previousMonth(page).focus();

    for (const name of ["November 2026", "März 2025", "Februar 2025"]) {
      await expect(previousMonth(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(month).toHaveText(name);
    }

    // Der Pfeil ist jetzt gesperrt, der Fokus steht auf dem Namen des Monats.
    await expect(previousMonth(page)).toBeDisabled();
    await expect(month).toBeFocused();

    const arrow = page
      .locator("#archiveYear")
      .getByRole("button", { name: "Nächstes Jahr" });
    await arrow.focus();
    await page.keyboard.press("Enter");
    await expect(arrow).toBeDisabled();
    await expect(yearToggle(page)).toBeFocused();
    await expect(yearToggle(page)).toHaveText("Jahr: 2026");
  });

  test("öffnet eine ältere Tagesordnung", async ({ page }) => {
    await open(page);
    // Ohne Auswahl steht hier keine vergangene Sitzung.
    await expect(page.locator("#agenda")).toBeHidden();
    await expect(page.locator("#agendaEmpty")).toBeHidden();

    await pickYear(page, "2025");
    await previousMonth(page).click();
    await expect(page.getByText("Verabschiedung Haushalt")).toBeVisible();
    await nextMonth(page).click();
    await page.getByRole("link", { name: "27. März 2025, Stadtrat", exact: true }).click();

    await expect(page).toHaveURL(/\?sitzung=2025-03-27#agenda$/);
    await expect(page.locator("#agendaTitle")).toHaveText(
      "Tagesordnung vom 27.03.2025"
    );
    await expect(page.locator("#agendaList")).toContainText("Alter Punkt");
    await expect(page.locator("#agendaTitle")).toBeInViewport();
    await expect(page.locator("#agenda")).toBeFocused();
    await expect(page.locator(".archive-item a[aria-current]")).toHaveText(
      "27. März"
    );
    await expect(page.locator("#archiveMonth")).toHaveText("März 2025");
  });

  test("wählt das Jahr mit der Tastatur", async ({ page }) => {
    await open(page);

    const toggle = yearToggle(page);
    const panel = page.getByRole("group", { name: "Jahr wählen" });
    const year = (name) => panel.getByRole("button", { name });

    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(year("2026")).toBeFocused();
    await expect(year("2026")).toHaveAttribute("aria-pressed", "true");

    for (const [key, name] of [
      ["ArrowRight", "2025"],
      ["ArrowLeft", "2026"],
      ["End", "2025"]
    ]) {
      await page.keyboard.press(key);
      await expect(year(name)).toBeFocused();
    }

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveText("Jahr: 2026");

    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveText("Jahr: 2025");

    // Ein Klick daneben schließt das Feld.
    await toggle.click();
    await page.locator("#archiveTitle").click();
    await expect(panel).toBeHidden();

    const next = page
      .locator("#archiveYear")
      .getByRole("button", { name: "Nächstes Jahr" });
    await next.click();
    await expect(toggle).toHaveText("Jahr: 2026");
    await expect(next).toBeDisabled();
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
      { ...past("2011-01-27"), agendaUrl: null, manual: true }
    ]);

    await expect(page.locator("#archiveYearStatus")).toHaveText(
      "2011: 1 Tagesordnungen eingepflegt, weitere Sitzungen können fehlen."
    );
    await expect(page.locator("#agendaList")).toContainText("Uralt");
    await expect(page.locator("#agendaSource")).toBeHidden();
    // Ältere Sitzungen zählen nicht zur bekannten Gesamtzahl.
    await expect(page.locator("#archiveSummary")).toContainText("2 von 4");
    await expect(page.locator("#archiveOlder")).toContainText(
      "eingepflegt: 1."
    );
  });

  test("kennzeichnet und filtert Ausschüsse", async ({ page }) => {
    const id = "2026-11-26-bau";

    await page.route(`**/data/agendas/${id}.json`, (route) =>
      route.fulfill({ json: agenda("2026-11-26", "Bauantrag", "bau") })
    );
    await open(page, "/sitzungen.html", null, [
      past("2025-05-12", "Ausschuss für Kultur und Tourismus", "kultur"),
      past("2026-11-26", "Ausschuss für Bau", "bau")
    ], ["2026-11-26", id]);

    await expect(page.locator("#archiveSummary li")).toHaveText([
      "1 von 4 Stadtratssitzungen seit Februar 2025 sind eingepflegt.",
      "1 von 2 Ausschusssitzungen seit Mai 2025 sind eingepflegt."
    ]);

    const filter = page.getByRole("group", { name: "Nach Gremium filtern" });
    const chip = (name) => filter.getByRole("button", { name, exact: true });
    const items = page.locator(".archive-item");
    const status = page.locator("#archiveStatus");

    await expect(filter.getByRole("button")).toHaveText([
      "Alle Gremien", "Stadtrat", "Bauausschuss", "Kulturausschuss"
    ]);
    await expect(chip("Alle Gremien")).toHaveAttribute("aria-pressed", "true");
    await previousMonth(page).click();
    await expect(items).toHaveCount(2);

    // 2026 gibt es keinen Kulturausschuss: Das passende Jahr geht auf.
    await chip("Kulturausschuss").click();
    await expect(page.locator("#archiveMonth")).toHaveText("Mai 2025");
    await expect(items).toHaveCount(1);
    await expect(status).toHaveText("1 Sitzung in dieser Auswahl.");
    await expect(chip("Alle Gremien")).toHaveAttribute("aria-pressed", "false");

    // Gremien lassen sich verbinden und einzeln wieder herausnehmen.
    await chip("Bauausschuss").click();
    await expect(status).toHaveText("2 Sitzungen in dieser Auswahl.");
    await pickYear(page, "2026");
    await expect(items).toHaveCount(1);
    await chip("Kulturausschuss").click();
    await expect(status).toHaveText("1 Sitzung in dieser Auswahl.");
    await pickYear(page, "2025");
    await expect(page.locator("#archiveYearStatus")).toHaveText(
      "Für diese Auswahl sind keine Sitzungen bekannt."
    );

    // "Alle Gremien" setzt die Auswahl zurück.
    await chip("Alle Gremien").click();
    await expect(status).toHaveText("");
    await expect(chip("Bauausschuss")).toHaveAttribute("aria-pressed", "false");

    await chip("Bauausschuss").click();
    await expect(items).toHaveCount(1);
    await page
      .getByRole("link", { name: "26. November 2026, Bauausschuss", exact: true })
      .click();

    await expect(page).toHaveURL(/\?sitzung=2026-11-26-bau#agenda$/);
    await expect(page.locator("#agendaMeeting")).toContainText("Bauausschuss");
    await expect(page.locator("#agendaList")).toContainText("Bauantrag");
    await expect(page.locator("#agendaTitle")).toHaveText(
      "Tagesordnung vom 26.11.2026"
    );
    await expect(page.locator("#agenda")).toContainText(
      "Wie der Ausschuss entschieden hat"
    );
  });

  test("steht zwischen Suche und Tagesordnung", async ({ page }) => {
    await open(page, "/sitzungen.html?sitzung=2025-03-27");

    expect(
      await page
        .locator("#search, #archive, #agenda")
        .evaluateAll((sections) => sections.map(({ id }) => id))
    ).toEqual(["search", "archive", "agenda"]);
  });

  test("funktioniert ohne Kalender", async ({ page }) => {
    await open(page, "/sitzungen.html", {});

    await expect(page.locator("#archiveSummary")).toContainText("2 von 3");
  });

  test("passt auf schmale Bildschirme", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page);
    await yearToggle(page).click();
    const panel = await page.locator("#archiveYearPanel").boundingBox();
    expect(panel.x + panel.width).toBeLessThanOrEqual(320);
    await page.keyboard.press("Escape");

    for (const day of await page.locator(".calendar-day, .calendar-arrow").all()) {
      expect((await day.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }

    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
    ).toBeLessThanOrEqual(0);
  });
});
