import { expect, test } from "@playwright/test";

async function open(page) {
  await page.goto("/vorhabenkarte.html");
  await expect(page.locator("#budgetContent")).toBeVisible();
}

test.describe("Karte der Vorhaben", () => {
  test("zeigt jeden Ort auf der Karte und in der Liste", async ({ page }) => {
    await open(page);
    const markers = page.locator(".map-marker");
    const places = page.locator(".place-list > li");

    await expect(places).toHaveCount(26);
    // Eine Kreuzung liegt außerhalb der beiden Karten.
    await expect(markers).toHaveCount(25);
    await expect(
      places.filter({ hasText: "Liegt außerhalb der beiden Karten." })
    ).toHaveCount(1);
    await expect(page.locator("#mapSummary")).toContainText(
      "31 Vorhaben an 26 Orten"
    );
    await expect(places.first()).toContainText("Baugebiet Am Himmelweiher");
    await expect(places.first()).toContainText("6.170.000\u00a0€");

    // Karte und Liste nennen dieselben Nummern und Namen.
    const names = await page.locator(".place-list h3").evaluateAll((headings) =>
      headings.map((heading) => heading.firstChild.textContent)
    );
    for (const label of await markers.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("aria-label"))
    )) {
      const [, number, name] = label.match(/^(\d+)\. (.+), \d+ Vorhaben, /);
      expect(names[Number(number) - 1]).toBe(name);
    }
  });

  test("lässt sich per Tastatur bedienen", async ({ page }) => {
    await open(page);
    const details = page.locator("#placeDetails");
    const hall = page.getByRole("button", { name: /Reichsstadthalle/ });
    const school = page.getByRole("button", { name: /Mittelschule/ });

    await expect(details).toContainText("Eine Nummer auswählen");
    await hall.focus();
    await page.keyboard.press("Enter");
    await expect(hall).toHaveAttribute("aria-pressed", "true");
    await expect(details).toContainText("2.847.680\u00a0€");

    await school.focus();
    await page.keyboard.press("Space");
    await expect(hall).toHaveAttribute("aria-pressed", "false");
    await expect(details).toContainText("Mittelschule");

    await page.keyboard.press("Escape");
    await expect(school).toHaveAttribute("aria-pressed", "false");
    await expect(details).toContainText("Eine Nummer auswählen");
  });

  test("zeigt die Angaben nach dem Antippen im Bild", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: /Himmelweiher/ }).click();
    await expect(page.locator("#placeDetails h3")).toBeInViewport();
  });

  test("lädt nichts von fremden Servern", async ({ page, baseURL }) => {
    const foreign = [];

    page.on("request", (request) => {
      if (!request.url().startsWith(baseURL)) {
        foreign.push(request.url());
      }
    });
    await open(page);
    await expect(page.locator(".map-marker").first()).toBeVisible();
    expect(foreign).toEqual([]);
    await expect(
      page.getByRole("link", { name: /OpenStreetMap-Mitwirkende/ })
    ).toBeVisible();
  });

  test("ist vom Haushalt aus erreichbar", async ({ page }) => {
    await page.goto("/haushalt.html");
    await page.getByRole("link", { name: "Karte der Vorhaben" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Karte der Vorhaben"
    );
  });

  test("meldet fehlende Daten", async ({ page }) => {
    await page.route("**/data/project-map.json", (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/vorhabenkarte.html");
    await expect(page.locator("#budgetError")).toBeVisible();
    await expect(page.locator("#budgetContent")).toBeHidden();
  });

  for (const width of [320, 375, 768, 1200]) {
    test(`passt bei ${width} Pixeln, ohne verdeckte Nummern`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);

      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        )
      ).toBeLessThanOrEqual(0);

      const discs = await page.locator(".map-disc").evaluateAll((elements) =>
        elements.map((element) => {
          const { x, y, width: size } = element.getBoundingClientRect();
          return { x, y, size };
        })
      );

      discs.forEach((disc, index) => {
        expect(disc.size).toBeGreaterThanOrEqual(24);

        for (const other of discs.slice(index + 1)) {
          expect(
            Math.hypot(disc.x - other.x, disc.y - other.y)
          ).toBeGreaterThanOrEqual(disc.size * 0.95);
        }
      });
    });
  }
});
