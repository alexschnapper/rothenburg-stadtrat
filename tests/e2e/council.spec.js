import { expect, test } from "@playwright/test";

const calendar = {
  updatedAt: "2027-01-05T09:00:00.000Z",
  meetings: [
    ["bau", "2027-01-05T17:00:00.000Z"],
    ["finanz", "2027-01-06T17:00:00.000Z"],
    ["kultur", "2027-01-25T17:00:00.000Z"],
    ["kultur", "2027-02-25T17:00:00.000Z"]
  ].map(([committee, start]) => ({
    committee,
    start,
    end: start.replace("T17", "T19")
  }))
};

async function useCalendar(page, agendaIds = []) {
  await page.clock.setFixedTime(new Date("2027-01-05T10:00:00Z"));
  await page.route("**/data/meetings.json", (route) =>
    route.fulfill({ json: calendar })
  );
  await page.route("**/data/agendas/index.json", (route) =>
    route.fulfill({ json: agendaIds })
  );
}

test.describe("Seite Stadtrat", () => {
  test("zeigt alle Mitglieder und Ausschüsse ohne Auswahl", async ({ page }) => {
    await page.goto("/stadtrat.html");

    await expect(page.locator(".person-card:visible")).toHaveCount(24);
    await expect(page.locator(".council-map-leaders li:visible")).toHaveCount(3);
    await expect(page.locator('[id^="ausschuss-"]:visible')).toHaveCount(5);
    await expect(page.locator(".council-share")).toHaveText(
      "7 Frauen und 17 Männer, Frauenanteil 29 %"
    );
  });

  test("hat für jeden Sprung ein Ziel", async ({ page }) => {
    await page.goto("/stadtrat.html");

    const missing = await page
      .locator('main a[href^="#"]')
      .evaluateAll((links) =>
        links
          .map((link) => link.getAttribute("href"))
          .filter((href) => !document.getElementById(href.slice(1)))
      );

    expect(missing).toEqual([]);
  });

  test("führt vom Fächer und von der Liste zur Fraktion", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await page.locator(".council-fan a").first().click();
    await expect(page).toHaveURL(/#fraktion-csu$/);
    await expect(page.locator("#fraktion-csu")).toBeInViewport();

    await page.locator(".council-fan-legend").getByRole("link", { name: "UR 3" }).click();
    await expect(page.locator("#fraktion-ur")).toBeInViewport();
  });

  test("nennt die nächste Sitzung je Ausschuss", async ({ page }) => {
    await useCalendar(page, ["2027-01-06-finanz"]);
    await page.goto("/stadtrat.html");

    const next = (id) => page.locator(`[data-committee="${id}"]`);
    const short = (id) => page.locator(`[data-committee-short="${id}"]`);

    await expect(next("bau")).toHaveText(
      "Nächste Sitzung am Dienstag, 5. Januar 2027, 18:00 Uhr (heute)"
    );
    await expect(next("finanz")).toContainText("(morgen). Tagesordnung ansehen");
    await expect(next("finanz").getByRole("link")).toHaveAttribute(
      "href",
      "sitzungen.html?sitzung=2027-01-06-finanz#agenda"
    );
    await expect(next("kultur")).toHaveText(
      "Nächste Sitzung am Montag, 25. Januar 2027, 18:00 Uhr (in 20 Tagen)"
    );
    await expect(short("kultur")).toHaveText("Sitzung in 20 Tagen");
    await expect(next("pruefung")).toBeHidden();
    await expect(short("pruefung")).toBeEmpty();
    await expect(page.locator("#committeeDates")).toContainText("Stand 05.01.2027");
  });

  test("bleibt ohne Kalender vollständig", async ({ page }) => {
    await page.route("**/data/meetings.json", (route) =>
      route.fulfill({ status: 404 })
    );
    await page.goto("/stadtrat.html");
    await page.waitForLoadState("networkidle");

    await expect(page.locator(".committee-next:visible")).toHaveCount(0);
    await expect(page.locator("#committeeDates")).toBeHidden();
    await expect(page.locator('[id^="ausschuss-"]')).toHaveCount(5);
  });

  test("nennt den Stand und einen Weg, Fehler zu melden", async ({ page }) => {
    await page.goto("/stadtrat.html");

    const section = page.getByRole("region", { name: "Stand und Korrekturen" });

    await expect(section).toContainText("Beschluss vom 12.05.2026, Punkt 10");
    await expect(
      section.getByRole("link", { name: "Fehler auf GitHub melden" })
    ).toHaveAttribute("href", /\/issues\/new\/choose$/);
  });

  test("führt von der Person zu ihren weiteren Aufgaben", async ({ page }) => {
    await page.goto("/stadtrat.html");

    const person = page.locator("#person-l01");

    await expect(
      person.getByRole("list", { name: "Weitere Aufgaben" }).getByRole("listitem")
    ).toHaveText([
      "Zweckverband Industrie-/Gewerbepark Rothenburg und Umland Vertretung",
      "Pflegschaft Musikschule",
      "Familienbeirat Vertretung",
      "Verein für Städtepartnerschaften und internationale Begegnungen"
    ]);
    await person.getByRole("link", { name: "Pflegschaft Musikschule" }).click();

    const duty = page.locator("#aufgabe-pflegschaften");

    await expect(duty).toBeInViewport();
    await expect(duty.getByRole("listitem")).toHaveCount(9);
    await expect(
      duty.getByRole("link", { name: "Beschluss vom 12.05.2026, Punkt 16" })
    ).toHaveAttribute("href", "sitzungen.html?sitzung=2026-05-12#top-16");
  });

  test("nennt Bestellungen, deren Beschlusstext fehlt", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await expect(
      page.getByRole("region", { name: "Weitere Aufgaben" })
    ).toContainText("Noch nicht eingepflegt: Zweckverband Vereinigte Sparkassen");
  });

  test("führt zum Sitzplan", async ({ page }) => {
    await page.goto("/stadtrat.html");
    await page.locator(".council-room").getByRole("link", { name: "Sitzplan" }).click();
    await expect(page.locator("#seatmap")).toBeVisible();
    await expect(
      page.getByRole("navigation").locator('[aria-current="true"]')
    ).toHaveText("Stadtrat");
  });
});
