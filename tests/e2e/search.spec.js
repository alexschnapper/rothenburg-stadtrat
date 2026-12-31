import { expect, test } from "@playwright/test";

const agenda = (date, committee, items) => ({
  meeting: { committee, date, time: "19:00", location: "Rathaus" },
  exportedAt: date,
  sourceUrl: null,
  items: items.map(([title, background], index) => ({
    number: String(index + 1),
    title,
    reference: background ? `VL-${index + 1}/${date.slice(0, 4)}` : null,
    proposal: background
      ? {
          kind: "Beschlussvorlage",
          department: "Kämmerei",
          background: [background],
          costs: [],
          decision:
            title === "Spielplatz"
              ? ["Der Spielplatz kostet 5 Euro."]
              : title === "Weg" ? ["Dem Weg wird zugestimmt"] : []
        }
      : null
  }))
});

const agendas = {
  "2012-05-24": agenda("2012-05-24", "council", [
    ["Kanalarbeiten", "Die Straße <b>Vorbach</b> wird saniert."],
    ["Anfragen"]
  ]),
  "2026-09-28-bau": agenda("2026-09-28", "bau", [
    ["Spielplatz", `${"Vorher steht viel Text. ".repeat(20)}Dann folgt der Kanal.`],
    ["Weg", "Der Fußgängerweg wird breiter."]
  ]),
  "2026-11-26": agenda(
    "2026-11-26",
    "council",
    Array.from({ length: 25 }, (_, index) => [`Zuschuss ${index + 1}`])
  )
};

const tags = {
  "2012-05-24": { 1: ["umwelt", "verkehr"] },
  "2026-09-28-bau": { 1: ["bildung"], 2: ["verkehr"] },
  "2026-11-26": { 1: ["finanzen"] }
};

const motions = {
  "2012-05-24": { 1: ["csu", "gruene"] },
  "2026-09-28-bau": { 2: ["csu"] }
};

const resolutions = {
  "2012-05-24": {
    1: [
      { text: ["Die Brücke wird gebaut."], result: ["Einstimmig"] },
      { text: ["Die Mauer bleibt."], result: ["18 Ja-Stimmen, 3 Gegenstimmen"] }
    ]
  },
  "2026-09-28-bau": {
    1: [{ text: ["Der Spielplatz kostet 6 Euro."], result: ["keine Gegenstimme."] }],
    2: [{ text: ["Dem Weg wird zugestimmt."], result: ["8 Ja-Stimmen, 1 Gegenstimme"] }]
  }
};

async function open(page, hash = "", failing = []) {
  const requested = [];

  await page.route("**/data/resolutions/*.json", (route) => {
    const id = route.request().url().match(/([^/]+)\.json/)[1];

    if (id === "index") {
      return route.fulfill({ json: Object.keys(resolutions) });
    }

    return failing.includes(`resolutions/${id}`)
      ? route.fulfill({ status: 500 })
      : route.fulfill({ json: resolutions[id] });
  });

  await page.route("**/data/agendas/*.json", (route) => {
    const id = route.request().url().match(/([^/]+)\.json/)[1];

    if (id === "index") {
      return route.fulfill({ json: Object.keys(agendas) });
    }

    requested.push(id);

    return failing.includes(id)
      ? route.fulfill({ status: 500 })
      : route.fulfill({ json: agendas[id] });
  });
  await page.route("**/data/agenda-tags.json", (route) =>
    route.fulfill({ json: tags })
  );
  await page.route("**/data/faction-motions.json", (route) =>
    route.fulfill({ json: motions })
  );
  await page.goto(`/sitzungen.html${hash}`);
  await expect(page.locator("#search")).toBeVisible();

  return requested;
}

async function search(page, query) {
  await page.getByLabel("Suchbegriff").fill(query);
  await page.getByRole("button", { name: "Suchen" }).click();
}

test.describe("Suche in Tagesordnungen", () => {
  test("findet Punkte aus allen Sitzungen", async ({ page }) => {
    const requested = await open(page);

    // Erst die Suche lädt die Tagesordnungen.
    expect(requested).toEqual([]);
    await search(page, "kanal");

    const status = page.locator("#searchStatus");
    await expect(status).toHaveText("2 Treffer für „kanal“");
    await expect(status).toBeFocused();
    await expect(page).toHaveURL(/sitzungen\.html#suche=kanal$/);

    const results = page.locator(".search-result");
    await expect(results.nth(0)).toContainText("28. September 2026 Bauausschuss");
    await expect(results.nth(0)).toContainText("… ");
    await expect(results.nth(0).locator("mark")).toHaveText("Kanal");
    await expect(results.nth(1).locator("a mark")).toHaveText("Kanal");
  });

  test("beachtet weder Umlaute noch Großschreibung", async ({ page }) => {
    await open(page);
    await search(page, "FUSSGANGER breiter");
    await expect(page.locator(".search-result mark")).toHaveText([
      "Fußgänger",
      "breiter"
    ]);

    // Text aus den Daten bleibt Text.
    await search(page, "strasse");
    await expect(page.locator(".search-excerpt")).toContainText("<b>Vorbach</b>");
  });

  test("grenzt nach Gremium und Jahr ein", async ({ page }) => {
    await open(page);
    const form = page.locator("#searchForm");

    await form.getByLabel("Gremium").selectOption("bau");
    await search(page, "kanal");
    await expect(page.locator(".search-result")).toHaveCount(1);

    await form.getByRole("button", { name: "Jahr: Alle Jahre" }).click();
    await form.getByRole("button", { name: "2012", exact: true }).click();
    await search(page, "kanal");
    await expect(page.locator("#searchStatus")).toHaveText(
      "Keine Treffer für „kanal“."
    );
  });

  test("öffnet den gefundenen Punkt und führt zurück", async ({ page }) => {
    await open(page);
    await search(page, "vorbach");
    await page.getByRole("link", { name: "Kanalarbeiten" }).click();

    await expect(page).toHaveURL(/\?sitzung=2012-05-24#top-1$/);
    await expect(page.locator("#top-1 details")).toHaveAttribute("open", "");
    await expect(page.locator("#top-1 summary")).toBeFocused();
    await expect(page.locator("#top-1")).toBeInViewport();

    await page.goBack();
    await expect(page.getByLabel("Suchbegriff")).toHaveValue("vorbach");
    await expect(page.locator(".search-result")).toHaveCount(1);
  });

  test("löscht die Eingabe mit dem x", async ({ page }) => {
    await open(page);
    const field = page.getByLabel("Suchbegriff");
    const clear = page.getByRole("button", { name: "Suche löschen" });

    await expect(clear).toBeHidden();
    await search(page, "kanal");
    await expect(page.locator(".search-result")).toHaveCount(2);
    await clear.click();

    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    await expect(clear).toBeHidden();
    await expect(page.locator("#searchStatus")).toBeHidden();
    await expect(page.locator(".search-result")).toHaveCount(0);
    await expect(page).toHaveURL(/sitzungen\.html$/);

    await page.goBack();
    await expect(field).toHaveValue("kanal");
    await expect(page.locator(".search-result")).toHaveCount(2);
  });

  test("blendet das Beispiel beim Fokus aus", async ({ page }) => {
    await open(page);
    const field = page.getByLabel("Suchbegriff");
    const color = () =>
      field.evaluate((input) => getComputedStyle(input, "::placeholder").color);

    await expect(field).toHaveAttribute("placeholder", /Stadion/);
    expect(await color()).toBe("rgb(108, 104, 97)");
    await field.focus();
    expect(await color()).toBe("rgba(0, 0, 0, 0)");
  });

  test("zeigt alle Punkte zu einem Schlagwort", async ({ page }) => {
    await open(page, "?sitzung=2012-05-24");
    await expect(page.locator("#agendaUpdated")).toContainText(
      "Die Schlagwörter vergibt dieses Projekt, nicht die Stadt."
    );
    await page.locator("#top-1").getByRole("link", { name: "Verkehr" }).click();

    await expect(page).toHaveURL(/#schlagwort=verkehr$/);
    await expect(page.locator("#searchStatus")).toHaveText(
      "2 Punkte zum Schlagwort „Verkehr“"
    );
    await expect(page.locator("#searchStatus")).toBeInViewport();
    await expect(page.locator(".search-meta").nth(1)).toContainText(
      "VL-1/2012 · Umwelt & Energie, Verkehr · Antrag: CSU, Antrag: Grüne"
    );
    await expect(page.getByLabel("Schlagwort", { exact: true })).toHaveValue(
      "verkehr"
    );

    // Mit Suchbegriff grenzt das Schlagwort ein.
    await search(page, "weg");
    await expect(page.locator("#searchStatus")).toHaveText(
      "1 Treffer für „weg“"
    );
  });

  test("zeigt alle Anträge einer Fraktion", async ({ page }) => {
    await open(page, "?sitzung=2012-05-24");
    await page.locator("#top-1").getByRole("link", { name: "Antrag: CSU" }).click();

    await expect(page).toHaveURL(/#antrag=csu$/);
    await expect(page.locator("#searchStatus")).toHaveText(
      "2 Punkte zu „Antrag: CSU“"
    );

    const field = page.getByLabel("Antrag von");
    await expect(field).toHaveValue("csu");
    // Nur Fraktionen mit eingetragenen Anträgen stehen zur Wahl.
    await expect(field.locator("option")).toHaveText([
      "Alle Punkte",
      "CSU",
      "Grüne"
    ]);

    await field.selectOption("gruene");
    await page.getByRole("button", { name: "Suchen" }).click();
    await expect(page.locator("#searchStatus")).toHaveText(
      "1 Punkt zu „Antrag: Grüne“"
    );
  });

  test("durchsucht Beschlüsse und nennt das Ergebnis", async ({ page }) => {
    await open(page);
    await search(page, "mauer bleibt");

    const result = page.locator(".search-result");
    await expect(result).toHaveCount(1);
    await expect(result.locator(".search-excerpt")).toHaveText("Die Mauer bleibt.");
    await expect(result.locator(".search-outcome")).toHaveText(
      "Ergebnis: 2 Abstimmungen, davon 1 mit Gegenstimmen"
    );
  });

  test("filtert nach Gegenstimmen und geändertem Wortlaut", async ({ page }) => {
    await open(page);
    const field = page.getByLabel("Ergebnis", { exact: true });
    const submit = page.getByRole("button", { name: "Suchen" });
    const results = page.locator(".search-result");

    await field.selectOption({ label: "Mit Gegenstimmen" });
    await submit.click();
    await expect(page).toHaveURL(/#ergebnis=gegenstimmen$/);
    await expect(page.locator("#searchStatus")).toHaveText(
      "2 Punkte zu „Mit Gegenstimmen“"
    );
    // "keine Gegenstimme" zählt nicht.
    await expect(results.locator("a")).toHaveText(["Weg", "Kanalarbeiten"]);

    // Ein fehlender Punkt am Satzende ist keine Änderung.
    await field.selectOption({ label: "Anders als vorgeschlagen" });
    await submit.click();
    await expect(results.locator("a")).toHaveText(["Spielplatz"]);
    await expect(results.locator(".search-outcome")).toContainText(
      "anders als vorgeschlagen"
    );
    await results.locator("a").click();
    await expect(page.locator(".agenda-change")).toHaveText(
      "Der Wortlaut weicht vom Vorschlag der Verwaltung ab."
    );
  });

  test("durchsucht Tagesordnungen auch ohne Beschlüsse", async ({ page }) => {
    await open(page, "#suche=kanal", ["resolutions/2012-05-24"]);
    await expect(page.locator("#searchStatus")).toContainText(
      "2 Treffer für „kanal“ Nicht alle"
    );
  });

  test("übergeht unbekannte Fraktionen in der Adresse", async ({ page }) => {
    await open(page, "#antrag=kegeln");
    await expect(page.locator("#searchStatus")).toBeHidden();
    await expect(page.locator(".search-result")).toHaveCount(0);
  });

  test("führt vom Sitzplan zu den Anträgen", async ({ page }) => {
    await page.route("**/data/faction-motions.json", (route) =>
      route.fulfill({ json: motions })
    );
    await page.goto("/sitzplan.html");

    const legend = page.locator("#legend");
    const link = page.getByRole("link", { name: "Anträge dieser Fraktion" });

    await legend.getByRole("button", { name: /^SPD/ }).click();
    await expect(page.locator("#personDetails")).toBeVisible();
    await expect(link).toBeHidden();
    await legend.getByRole("button", { name: /^CSU/ }).click();
    await expect(link).toHaveAttribute("href", "sitzungen.html#antrag=csu");
  });

  test("verlangt Suchbegriff oder Schlagwort", async ({ page }) => {
    await open(page);
    const field = page.getByLabel("Suchbegriff");
    const submit = page.getByRole("button", { name: "Suchen" });

    await submit.click();
    expect(await field.evaluate((input) => input.validationMessage)).toContain(
      "einen Suchbegriff, ein Schlagwort, eine Fraktion oder ein Ergebnis"
    );
    await expect(page).toHaveURL(/sitzungen\.html$/);

    await page.getByLabel("Schlagwort", { exact: true }).selectOption("bildung");
    await submit.click();
    await expect(page.locator(".search-result")).toHaveCount(1);
  });

  test("zeigt viele Treffer schrittweise", async ({ page }) => {
    await open(page, "#suche=zuschuss&jahr=2026&gremium=unbekannt");
    const results = page.locator(".search-result");

    await expect(page.locator("#searchStatus")).toHaveText(
      "25 Treffer für „zuschuss“"
    );
    await expect(results).toHaveCount(20);
    await page.getByRole("button", { name: "Weitere Treffer" }).click();
    await expect(results).toHaveCount(25);
    await expect(results.nth(20).locator("a")).toBeFocused();
    await expect(page.locator("#searchMore")).toBeHidden();
  });

  test("weist auf fehlende Dateien hin", async ({ page }) => {
    await open(page, "#suche=kanal", ["2012-05-24"]);

    await expect(page.locator("#searchStatus")).toHaveText(
      "1 Treffer für „kanal“ Nicht alle Tagesordnungen konnten geladen werden, " +
      "es können Treffer fehlen."
    );
  });

  test("passt auf schmale Bildschirme", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, `#suche=${"x".repeat(100)}`);
    await expect(page.locator("#searchStatus")).toContainText("Keine Treffer");

    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
    ).toBeLessThanOrEqual(0);
  });

  test("hat gleich hohe Felder, die ihre Zeile füllen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page);

    const form = await page.locator("#searchForm").boundingBox();

    for (const id of ["searchQuery", "searchTag", "searchMotion", "searchOutcome"]) {
      const field = await page.locator(`#${id}`).boundingBox();
      expect(field.height, id).toBeGreaterThanOrEqual(43.5);
      expect(field.width, id).toBeCloseTo(form.width, 0);
    }
  });

  test("passt auch bei doppelter Schriftgröße auf das Smartphone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, "#suche=zuschuss");
    await expect(page.locator(".search-result").first()).toBeVisible();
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
