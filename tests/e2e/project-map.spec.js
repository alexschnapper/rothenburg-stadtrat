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
    // Eine Kreuzung liegt außerhalb der Karte.
    await expect(markers).toHaveCount(25);
    await expect(
      places.filter({ hasText: "Liegt außerhalb der Karte." })
    ).toHaveCount(1);
    await expect(page.locator("#mapSummary")).toContainText(
      "31 Vorhaben an 26 Orten"
    );
    await expect(places.first()).toContainText("Baugebiet Am Himmelweiher");
    await expect(places.first()).toContainText("6.170.000\u00a0€");

    // Karte und Liste nennen dieselben Orte.
    const names = await page.locator(".place-list h3").evaluateAll((headings) =>
      headings.map((heading) => heading.firstChild.textContent)
    );
    for (const label of await markers.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("aria-label"))
    )) {
      expect(names.some((name) => label.startsWith(`${name}, `))).toBe(true);
    }
  });

  test("lässt sich per Tastatur bedienen", async ({ page }) => {
    await open(page);
    const details = page.locator("#placeDetails");
    const hall = page.getByRole("button", { name: /^Reichsstadthalle, / });
    const school = page.getByRole("button", { name: /^Valentin-Ickelsamer-Mittelschule, / });

    await expect(details).toContainText("Wähle einen Ort");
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
    await expect(details).toContainText("Wähle einen Ort");
  });

  test("zeigt die Angaben nach dem Antippen im Bild", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: /^Baugebiet Am Himmelweiher, / }).click();
    await expect(page.locator("#placeDetails h3").first()).toBeInViewport();
  });

  test("zeigt einzelne Jahre und Bereiche", async ({ page }) => {
    await open(page);
    const summary = page.locator("#mapSummary");
    const radius = () =>
      page
        .locator('.map-halo[data-place="himmelweiher"]')
        .evaluate((element) => Number(element.getAttribute("r")));
    const all = await radius();

    // Kommende Jahre: Der rechte Pfeil beginnt vorn.
    await page.getByRole("button", { name: "Nächstes Jahr" }).click();
    await expect(summary).toContainText("2027: ");
    await page.getByRole("button", { name: "Jahr: 2027" }).click();
    await page.getByRole("button", { name: "2028", exact: true }).click();
    await expect(summary).toContainText("2028: ");
    expect(await radius()).toBeLessThan(all);
    // Für die Reichsstadthalle sind 2028 nur 420 Euro geplant.
    await expect(
      page.getByRole("button", { name: /Reichsstadthalle, .* 2028: 420\s€/ })
    ).toBeVisible();

    await page.getByRole("button", { name: "Schulen", exact: true }).click();
    await expect(page.locator(".map-marker:visible")).toHaveCount(2);
    await expect(summary).toContainText("an 2 Orten");

    await page.getByRole("button", { name: "Alle Bereiche" }).click();
    await page.getByRole("button", { name: "Jahr: 2028" }).click();
    await page.getByRole("button", { name: "Alle Jahre", exact: true }).click();
    await expect(summary).toContainText("31 Vorhaben an 26 Orten");
  });

  test("nennt den Namen eines angetippten Orts", async ({ page }) => {
    await open(page);
    const name = page.locator(".map-name");

    await expect(name).toBeHidden();
    await page.getByRole("button", { name: /^Reichsstadthalle, / }).click();
    await expect(name).toContainText("Reichsstadthalle");
    // Der ruhende Mauszeiger liegt danach vielleicht über einem anderen Ort.
    await page.waitForTimeout(800);
    await expect(name).toContainText("Reichsstadthalle");
    await page.keyboard.press("Escape");
    await expect(name).toBeHidden();
  });

  test("hebt den gewählten Ort dauerhaft hervor", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Zufälliger Ort" }).click();
    const chosen = page.locator('.map-marker[aria-pressed="true"]');
    const place = await page.locator("#placeDetails h3").first().textContent();

    // Die Kreuzung außerhalb der Karte hat kein Zeichen.
    if ((await chosen.count()) === 0) {
      return;
    }

    await expect(chosen.locator(".map-pulse")).toBeVisible();
    await expect(page.locator(".map-name")).toBeVisible();
    expect(place).toContain(
      await page.locator(".map-name strong").textContent()
    );
    await expect(page.locator(".project-map")).toBeInViewport();
  });

  test("zeigt nach der Auswahl die Karte ab der Jahresauswahl", async ({
    page,
    isMobile
  }) => {
    test.skip(isMobile, "Auf schmalen Seiten beginnt der Ausschnitt mit der Karte.");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await page.locator("#listTitle").scrollIntoViewIfNeeded();
    await page
      .getByRole("group", { name: "Darstellung: Alle Orte" })
      .getByRole("button", { name: "Liste" })
      .click();
    await page
      .getByRole("button", { name: /^Mehr zu diesem Ort.*Reichsstadthalle/ })
      .click();
    const top = await page
      .locator("#mapFilters")
      .evaluate((element) => element.getBoundingClientRect().top);
    expect(Math.abs(top - 12)).toBeLessThanOrEqual(2);

    // Auch nach einem Klick in die Karte bleibt die Zeile "Jahr" im Bild.
    await page.evaluate(() => window.scrollBy(0, 120));
    await page.getByRole("button", { name: /^Musikschule, / }).click();
    await expect(page.getByRole("button", { name: "Abspielen" })).toBeInViewport();
  });

  test("zeigt alle Orte als Balken, Ring und Liste und sortiert sie", async ({
    page
  }) => {
    await open(page);
    const views = page.locator("#placeViews");
    const names = views.locator(".entry-bars .area-name");
    const sorting = views.getByRole("group", { name: "Sortierung: Alle Orte" });

    await expect(names).toHaveCount(26);
    // Leere Angaben dürfen nicht als Text erscheinen.
    await expect(page.locator("main")).not.toContainText(
      /\b(false|undefined|null|NaN)\b/
    );
    await expect(names.first()).toHaveText("Baugebiet Am Himmelweiher");
    await sorting.getByRole("button", { name: "Höchste zuerst" }).click();
    await expect(sorting.getByRole("button")).toHaveText("Niedrigste zuerst");
    await expect(names.last()).toHaveText("Baugebiet Am Himmelweiher");
    await views.locator(".entry-bars summary").last().click();
    await expect(
      views.getByRole("button", { name: /^Mehr zu diesem Ort.*Himmelweiher/ })
    ).toBeVisible();

    // Die Sortierung gilt auch für die Liste.
    await views.getByRole("button", { name: "Liste" }).click();
    await expect(views.locator(".place-list h3").last()).toContainText("Himmelweiher");
    await sorting.getByRole("button", { name: "Niedrigste zuerst" }).click();
    await expect(views.locator(".place-list h3").first()).toContainText("Himmelweiher");

    await views.getByRole("button", { name: "Ring" }).click();
    await expect(sorting).toBeHidden();
    await expect(views.locator(".ring-button")).toHaveCount(6);
    await views.locator(".ring-button").last().click();
    await expect(views.locator(".ring-detail .area")).toHaveCount(21);
  });

  test("zeigt Vorhaben ohne Ort als Balken und Ring", async ({ page }) => {
    await open(page);
    const list = page.locator("#unlocatedList");

    await expect(list.locator(".entry-bars > li")).toHaveCount(35);
    await expect(list).toContainText("Radwege");
    await list.getByRole("button", { name: "Ring" }).click();
    await expect(list.locator(".ring")).toBeVisible();
    await expect(list.locator(".entry-bars").first()).toBeHidden();
  });

  test("erklärt die Zeichen in einer Legende", async ({ page }) => {
    await open(page);
    const legend = page.locator(".map-legend");

    if (!(await legend.evaluate((element) => element.open))) {
      await legend.locator("summary").click();
    }

    for (const text of ["Abwasser", "Musikschule (Kultur)", "Stadttor (Straßen und Bauen)", "Friedhof (Einrichtungen)", "gewählter Ort", "Stadtmauer"]) {
      await expect(legend).toContainText(text);
    }
  });

  test("lässt sich vergrößern und verschieben", async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const map = page.locator(".project-map");
    const smaller = page.getByRole("button", { name: "Karte verkleinern" });
    const box = () => map.getAttribute("viewBox");
    const whole = await box();

    await expect(smaller).toHaveAttribute("aria-disabled", "true");
    await page.getByRole("button", { name: "Karte vergrößern" }).click();
    const zoomed = await box();
    expect(zoomed).not.toBe(whole);

    if (!isMobile) {
      await map.scrollIntoViewIfNeeded();
      const { x, y, width, height } = await map.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(x + width / 2 - 60, y + height / 2 - 40, { steps: 4 });
      await page.mouse.up();
      expect(await box()).not.toBe(zoomed);
      // Verschieben wählt nichts aus.
      await expect(page.locator("#placeDetails")).toContainText("Wähle einen Ort");
    }

    // Mit der Tastatur erreichte Orte kommen ins Bild.
    const outside = page.getByRole("button", { name: /^Bauschuttdeponie/ });
    await outside.focus();
    await expect
      .poll(() =>
        outside.evaluate((element) => {
          const frame = element.closest("svg").getBoundingClientRect();
          const { left, right } = element.getBoundingClientRect();

          return left >= frame.left && right <= frame.right;
        })
      )
      .toBe(true);

    await smaller.click();
    expect(await box()).toBe(whole);
  });

  test("spielt die Jahre ab und hält an", async ({ page }) => {
    await open(page);
    const summary = page.locator("#mapSummary");

    await page.getByRole("button", { name: "Abspielen" }).click();
    await expect(summary).toContainText("2027: ");
    await expect(summary).toContainText("2028: ");
    await page.getByRole("button", { name: "Anhalten" }).click();
    await expect(page.getByRole("button", { name: "Abspielen" })).toBeVisible();
  });

  test("führt durch die Orte", async ({ page }) => {
    // Weiches Scrollen kann den nächsten Klick ins Leere gehen lassen.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const details = page.locator("#placeDetails h3").first();

    await page.getByRole("button", { name: "Nächster Ort" }).click();
    await expect(details).toContainText("Baugebiet Am Himmelweiher");
    await page.getByRole("button", { name: "Vorheriger Ort" }).click();
    await expect(details).toContainText("Bauschuttdeponie");
    await page.getByRole("button", { name: "Zufälliger Ort" }).click();
    await expect(page.locator(".map-marker.is-found")).not.toHaveCount(0);
    await expect(page).toHaveURL(/#ort=/);
  });

  test("öffnet einen Ort über die Adresse und verlinkt Tagesordnungen", async ({
    page
  }) => {
    await page.goto("/vorhabenkarte.html#ort=reichsstadthalle");
    const details = page.locator("#placeDetails");

    await expect(details.locator("h3").first()).toBeInViewport();
    await expect(details.locator(".chart-group")).toHaveCount(6);
    // Alle Links bleiben auf dieser Website.
    for (const link of await details.getByRole("link").all()) {
      expect(await link.getAttribute("href")).toMatch(/^sitzungen\.html[?#]/);
    }

    const search = details.getByRole("link", { name: /^Suche nach/ });
    const count = (await search.textContent()).match(/(\d+) Punkte/)[1];
    await search.click();
    await expect(page.locator("#searchStatus")).toContainText(`${count} `);
  });

  test("zeigt die Karte auch ohne die Liste der Tagesordnungspunkte", async ({
    page
  }) => {
    await page.route("**/data/place-items.json", (route) =>
      route.fulfill({ status: 404 })
    );
    await open(page);
    await page.getByRole("button", { name: /^Reichsstadthalle, / }).click();
    await expect(page.locator("#placeDetails")).toContainText("2.847.680\u00a0€");
    await expect(page.locator("#placeDetails").getByRole("link")).toHaveCount(0);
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
    test(`passt bei ${width} Pixeln, ohne verdeckte Zeichen`, async ({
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

      const discs = await page.locator(".project-map .map-disc").evaluateAll((elements) =>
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

test.describe("Karte der Vorhaben auf dem Smartphone", () => {
  test("füllt unter der Karte jede Zeile mit Knöpfen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/vorhabenkarte.html");
    await expect(page.locator("#tourButtons button")).toHaveCount(3);

    const free = await page.locator("#tourButtons").evaluate((row) => {
      const edge = row.getBoundingClientRect().right;

      return edge - row.lastElementChild.getBoundingClientRect().right;
    });

    expect(Math.abs(free)).toBeLessThan(1);
  });

  test("passt auch bei doppelter Schriftgröße in die Breite", async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/vorhabenkarte.html");
    await expect(page.locator("#tourButtons button")).toHaveCount(3);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        )
      )
      .toBeLessThanOrEqual(0);
  });
});
