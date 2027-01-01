import { expect, test } from "@playwright/test";

async function open(page) {
  await page.goto("/haushalt.html");
  await expect(page.locator("#budgetContent")).toBeVisible();
}

async function openYear(page, year) {
  await page.goto(`/haushalt/${year}.html`);
  await expect(page.locator("#budgetContent")).toBeVisible();
}

test.describe("Haushaltsseite", () => {
  test("nennt die Einwohnerzahl mit dem Stichtag des Jahres", async ({ page }) => {
    for (const [year, text] of [
      [2022, "(11.367 am 31.12.2022)"],
      [2025, "(11.331 am 31.12.2025)"],
      [2026, "(11.365 am 31.12.2024)"],
      [2027, "(11.331 am 31.12.2025)"]
    ]) {
      await page.goto(`/haushalt/${year}.html`);
      await expect(page.locator("#residentsCount")).toHaveText(text);
    }
  });

  test("ist von der Übersicht aus erreichbar", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: "Haushalt", exact: true }).click();

    await expect(page.locator("h1")).toHaveText("Haushalt der Stadt Rothenburg ob der Tauber");
    await expect(page.locator("#budgetContent")).toBeVisible();
  });

  test("zeigt den aktuellen Stand und alle Jahre", async ({ page }) => {
    await open(page);

    const current = page.getByRole("region", { name: "Haushalt 2027" });
    await expect(current).toContainText("Entwurf");
    await expect(current).toContainText("64,2\u00a0Mio.");

    const cards = page.locator(".year-card");
    await expect(cards).toHaveCount(17);
    await expect(cards.first()).toContainText("Haushalt 2027");
    await expect(cards.filter({ hasText: "Haushalt 2025" })).toContainText(
      "66,3\u00a0Mio.\u00a0€ Ergebnis"
    );
    // Einzelheiten stehen nur auf den Jahresseiten.
    await expect(page.locator("#budgetAreas, #budgetFacilities")).toHaveCount(0);
    await expect(page.locator("#budgetDocuments li")).toHaveCount(7);
  });

  test("führt zu allen Jahren und nennt, was fehlt", async ({ page }) => {
    await open(page);

    const cards = page.locator(".year-card");
    await expect(cards).toHaveCount(17);
    await expect(cards.filter({ hasText: "Haushalt 2018" })).toContainText(/Ergebnis\s*Eckwerte und Bereiche/);

    const missing = page.getByRole("region", { name: "Was noch fehlt" });
    await expect(missing.getByRole("listitem").first()).toHaveText(/Kreisumlage\s*2011 bis 2017/);

    await cards.filter({ hasText: "Haushalt 2017" }).click();
    await expect(page.locator("h1")).toHaveText("Haushalt 2017");
    await expect(
      page.getByRole("row", { name: /^Gesamthaushalt/ }).getByRole("cell")
    ).toHaveText(["50.339.220\u00a0€", "48.739.527\u00a0€", "−1.599.693\u00a0€"]);
    await page.getByRole("link", { name: "Jahresrechnung vom 31.01.2019" }).click();
    await expect(page.locator('[id="top-5"] details')).toHaveAttribute("open", "");
  });

  test("zeigt die Entwicklung als Linien und Tabelle", async ({ page }) => {
    await open(page);

    const figures = page.locator("#budgetFigures");
    await expect(figures.locator(".chart-marker")).toHaveCount(27);
    // Nur 2026 und 2027 sind noch kein Ergebnis.
    await expect(figures.locator(".chart-marker.is-planned")).toHaveCount(6);
    await figures.locator(".chart-group").nth(6).click();
    await expect(figures.locator(".chart-readout")).toHaveText(
      "2025 (Ergebnis): Gewerbesteuer 17,39\u00a0Mio.\u00a0€ · " +
      "Kreisumlage 6,85\u00a0Mio.\u00a0€ · Personal 11,46\u00a0Mio.\u00a0€"
    );

    await figures.getByText("Werte als Tabelle").click();
    await expect(
      figures.getByRole("row", { name: /2027 \(Entwurf\)/ })
    ).toContainText("11.850.000");

    await expect(page.locator("#budgetTrends .chart")).toHaveCount(4);
    await expect(page.locator("#budgetDebt .chart")).toHaveCount(3);
  });

  test("zeigt den Einsatz pro Person und die Gewerbesteuer im Vergleich", async ({
    page
  }) => {
    await open(page);

    await expect(page.locator("#budgetPerResidentText")).toHaveText(
      "Entwurf 2027: 1.241\u00a0€ pro Person im Jahr, " +
      "das sind 3,40\u00a0€ am Tag."
    );
    await expect(page.locator("#residentsCount")).toHaveText(
      "(11.331 am 31.12.2025)"
    );
    const residents = page.locator("#budgetPerResident");
    await expect(residents.locator(".chart-bar")).toHaveCount(9);
    await residents.getByText("Werte als Tabelle").click();
    // 2024 war ein Schaltjahr: 1.058 Euro durch 366 Tage
    await expect(
      residents.getByRole("row", { name: /2024 \(Ergebnis\)/ })
    ).toContainText("1.0582,89");

    const tax = page.locator("#budgetTradeTax");
    await tax.getByText("Werte als Tabelle").click();
    await expect(tax.getByRole("row", { name: /^2023/ })).toContainText(
      "\u221234\u00a0%"
    );
    await expect(tax.getByRole("row", { name: /^2025/ })).toContainText(
      "+60\u00a0%"
    );
  });

  test("nennt den Wert einer angetippten Säule", async ({ page }) => {
    await open(page);

    const chart = page.locator("#budgetComparison .chart").nth(1);
    await chart.locator(".chart-group").nth(5).click();
    await expect(chart.locator(".chart-readout")).toHaveText(
      "2024: Plan 15,89\u00a0Mio.\u00a0€ · Ergebnis 9,11\u00a0Mio.\u00a0€"
    );
  });

  test("zeigt ältere Haushalte mit ihren Beschlüssen", async ({ page }) => {
    await open(page);

    const section = page.getByRole("region", { name: /^Ältere Haushalte/ });
    await expect(section).not.toContainText("noch nicht eingepflegt");
    await expect(section.locator(".chart-block")).toHaveCount(3);
    await expect(section.locator(".chart-readout").first()).toHaveText(
      "2018: Plan 36,42\u00a0Mio.\u00a0€ · Ergebnis 34,94\u00a0Mio.\u00a0€"
    );
    await section.locator(".chart-group").nth(6).click();
    await expect(section.locator(".chart-readout").first()).toHaveText(
      "2017: Plan 35,62\u00a0Mio.\u00a0€ · Ergebnis 36,54\u00a0Mio.\u00a0€"
    );

    await section.locator(".budget-values > summary").last().click();
    await expect(section.getByRole("row", { name: /^2018/ })).toContainText(
      "19.129.688"
    );

    const decisions = section.locator("#budgetHistoryDecisions > li");
    await expect(decisions).toHaveCount(8);
    await expect(decisions.last()).toHaveText(
      "Haushalt 2018: verabschiedet am 22.03.2018. Ergebnis: Jahresrechnung vom 24.10.2019, PDF-Seite\u00a0211."
    );
    await decisions
      .filter({ hasText: "Haushalt 2014" })
      .getByRole("link", { name: "geändert am 22.05.2014" })
      .click();
    await expect(page.locator('[id="top-14"] details')).toHaveAttribute("open", "");
  });

  test("zeigt auf Wunsch alle Jahre ab 2011 mit sichtbaren Lücken", async ({
    page
  }) => {
    await open(page);

    const figures = page.locator("#budgetFigures");
    const all = figures.getByRole("button", { name: "Alle Jahre ab 2011" });
    await expect(
      figures.getByRole("button", { name: "Ab 2019" })
    ).toHaveAttribute("aria-pressed", "true");
    await all.focus();
    await page.keyboard.press("Enter");
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(all).toBeFocused();

    // 17 Jahre mit drei Größen, die Kreisumlage erst ab 2018
    await expect(figures.locator(".chart-marker")).toHaveCount(17 * 3 - 7);
    await expect(figures.locator("line.line-1")).toHaveCount(9);
    await figures.locator(".chart-group").first().click();
    await expect(figures.locator(".chart-readout")).toHaveText(
      "2011 (Ergebnis): Gewerbesteuer 4,80\u00a0Mio.\u00a0€ · " +
      "Kreisumlage noch nicht eingepflegt · Personal 7,48\u00a0Mio.\u00a0€"
    );
    await figures.getByText("Werte als Tabelle").click();
    await expect(
      figures.getByRole("row", { name: /^2018 \(Ergebnis\)/ })
    ).toHaveText("2018 (Ergebnis)7.381.9856.321.2369.218.549");

    const debt = page.locator("#budgetDebt");
    await debt.getByRole("button", { name: "Alle Jahre ab 2011" }).click();
    await expect(debt.locator(".chart-bar.bar-missing")).toHaveCount(0);
    await debt.getByText("Werte als Tabelle").first().click();
    await expect(debt.getByRole("row", { name: /^2011/ })).toContainText(
      "13.228.502"
    );

    const tax = page.locator("#budgetTradeTax");
    await tax.getByRole("button", { name: "Alle Jahre ab 2011" }).click();
    await tax.getByText("Werte als Tabelle").click();
    await expect(tax.getByRole("row", { name: /^2013/ })).toContainText(
      "rund 7.035.000"
    );
    await expect(tax.getByRole("row", { name: /^2018/ })).toHaveText(
      /^20188\.500\.0007\.381\.985/
    );

    await figures.getByRole("button", { name: "Ab 2019" }).click();
    await expect(figures.locator(".chart-marker")).toHaveCount(27);
  });

  test("lange Diagramme lassen sich auf schmalen Seiten verschieben", async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page);

    const figures = page.locator("#budgetFigures");
    await figures.getByRole("button", { name: "Alle Jahre ab 2011" }).click();
    await expect(figures.getByText(/^Verschiebe das Diagramm/)).toBeVisible();
    // Die neuesten Jahre sind zuerst zu sehen, die Seite selbst rollt nicht.
    await expect
      .poll(() =>
        figures.locator(".chart-scroll").evaluate((element) => element.scrollLeft)
      )
      .toBeGreaterThan(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
  });

  test("zeigt ohne ältere Haushalte den Rest der Seite", async ({ page }) => {
    await page.route("**/data/budget-history.json", (route) =>
      route.fulfill({ status: 500 })
    );
    await open(page);

    await expect(page.locator("#budgetFigures .chart")).toBeVisible();
    await expect(page.locator("#budgetHistory")).toBeHidden();
  });

  test("meldet fehlende Daten", async ({ page }) => {
    await page.route("**/data/budget.json", (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/haushalt.html");

    await expect(page.getByRole("alert")).toContainText(
      "Haushaltszahlen sind gerade nicht verfügbar"
    );
    await expect(page.locator("#budgetContent")).toBeHidden();
  });

  for (const width of [320, 375, 768, 844]) {
    test(`passt auf ${width} Pixel Breite`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page);
      await page.locator(".budget-values > summary").first().click();

      const { overflow, heights } = await page.evaluate(() => ({
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        heights: [...document.querySelectorAll(".budget-page summary")]
          .map((element) => element.getBoundingClientRect().height)
          .filter((height) => height > 0)
      }));

      expect(overflow).toBeLessThanOrEqual(0);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Seiten der Haushaltsjahre", () => {
  test("zeigt 2018 das Ergebnis nach Aufgaben auch auf 320 Pixel Breite", async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/haushalt/2018.html");

    const section = page.getByRole("region", { name: "Ergebnis nach Aufgaben" });
    await expect(section.getByRole("table")).toHaveCount(2);
    await expect(
      section.getByRole("row", { name: /^Schulen/ }).last().getByRole("cell")
    ).toHaveText(["\u2212451.000\u00a0€", "107.649\u00a0€", "558.649\u00a0€"]);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
    ).toBeLessThanOrEqual(0);
  });

  test("vergleicht 2019 Plan und Ergebnis je Aufgabenbereich", async ({ page }) => {
    await page.goto("/haushalt/2019.html");

    const area = page.locator("#budgetAreas .area").filter({ hasText: "Schulen" });
    await area.locator("summary").first().click();
    await expect(
      area.getByRole("row", { name: /^Betrieb: Ausgaben/ }).first().getByRole("cell")
    ).toHaveText(["945.966", "926.410"]);
    // Die einzelnen Vorhaben zum Plan 2019 liegen nicht vor.
    await expect(
      page.getByRole("row", { name: /^Investitionen/ }).getByRole("cell").first()
    ).toHaveText("fehlt noch");
  });

  test("kennzeichnet den Entwurf und nennt die Eckwerte", async ({ page }) => {
    await openYear(page, 2027);

    const notice = page.locator(".budget-notice").first();
    await expect(notice).toContainText("Das ist ein Entwurf.");
    await expect(notice).toContainText("18.02.2027");
    await expect(
      page.locator("#budgetKeyFigures").getByRole("row", { name: /Kreisumlage/ })
    ).toContainText("+3.333.000\u00a0€");
  });

  test("verlinken den Beschluss des Stadtrats", async ({ page }) => {
    await openYear(page, 2026);
    await page.getByRole("link", { name: "26.02.2026" }).click();
    await expect(page.locator('[id="top-3"] summary')).toContainText(
      "Haushaltsverabschiedung 2026"
    );
    await expect(page.locator('[id="top-3"] details')).toHaveAttribute("open");

    // Eckwerte zum Vorjahr und Ausblick gibt es nur im neuesten Haushalt.
    await openYear(page, 2025);
    await expect(page.locator("#budgetKeyFigures, #budgetOutlook")).toHaveCount(0);
  });

  test("sortiert die Bereiche nach Ausgaben", async ({ page }) => {
    await openYear(page, 2027);

    const names = page.locator("#budgetAreas .area-name");
    await expect(names).toHaveCount(9);
    await expect(names.first()).toContainText("Öffentliche Einrichtungen");
    await expect(names.last()).toContainText("Gesundheit");
    await expect(page.locator("#budgetFinance .area")).toHaveCount(1);
  });

  test("zeigt Verlauf und Tabelle per Tastatur", async ({ page }) => {
    await openYear(page, 2027);

    const area = page.locator("#budgetAreas .area").filter({ hasText: "Soziale Sicherung" });
    await area.locator("> summary").focus();
    await page.keyboard.press("Enter");

    const chart = area.locator(".chart").first();
    await expect(chart).toBeVisible();
    await expect(chart.locator(".chart-bar")).toHaveCount(12);

    await area.locator(".budget-values > summary").focus();
    await page.keyboard.press("Enter");
    await expect(
      area.getByRole("row", { name: /2025 \(Ergebnis\)/ })
    ).toContainText("5.374.971");
  });

  test("zeichnet negative Ergebnisse unter der Nulllinie", async ({ page }) => {
    await openYear(page, 2027);

    const area = page.locator("#budgetAreas .area").filter({ hasText: "Wissenschaft" });
    await area.locator("> summary").click();

    const { bar, zero } = await area
      .locator(".chart")
      .nth(1)
      .evaluate((chart) => ({
        bar: chart.querySelectorAll(".chart-bar")[2].getBoundingClientRect().top,
        zero: [...chart.querySelectorAll(".chart-line")]
          .at(-1)
          .getBoundingClientRect().top
      }));
    expect(Math.abs(bar - zero)).toBeLessThanOrEqual(2);
  });

  test("zeigt Kosten und Überschüsse der Einrichtungen", async ({ page }) => {
    await openYear(page, 2027);

    const costs = page.locator("#budgetFacilities .area");
    await expect(costs.first()).toContainText("Kindertagesstätten");

    const museum = costs.filter({ hasText: "RothenburgMuseum" });
    await expect(museum).toContainText("Die Stadt trägt 469.435\u00a0€");
    await expect(museum).toContainText("41,43\u00a0€ pro Person");
    await museum.locator("> summary").click();
    await expect(museum.locator(".chart-bar")).toHaveCount(12);

    const surplus = page.locator("#budgetSurplus .area");
    await expect(surplus).toHaveCount(2);
    await expect(surplus.first()).toContainText("Überschuss 1.321.449\u00a0€");

    // Der Campus hatte früher ein Defizit: Achse auch unter null beschriftet
    await surplus.last().locator("> summary").click();
    await expect(
      surplus.last().locator(".chart-axis > span").filter({ hasText: "−150" })
    ).toBeVisible();
  });

  test("zeigt im Ausblick die größten Investitionen mit Einzelposten", async ({ page }) => {
    await openYear(page, 2027);

    const projects = page.locator("#budgetOutlook .area");
    await expect(projects).toHaveCount(10);

    // Eine interne Buchung von 6,3 Mio. Euro darf nicht oben stehen.
    await expect(page.locator("#budgetOutlook")).not.toContainText(
      "Wohnungsbauförderung"
    );

    const hall = projects.filter({ hasText: "Reichsstadthalle" });
    await expect(hall).toContainText("Ausgaben 2,85\u00a0Mio.\u00a0€");
    await hall.locator("summary").click();
    await expect(hall.locator(".chart-bar")).toHaveCount(6);
    await expect(
      hall.getByRole("row", { name: /StBauF - Ausführung/ })
    ).toContainText("1.050.000");
    await expect(hall.locator(".budget-legend li")).toHaveCount(3);
  });

  test("verbinden Vorhaben und Tagesordnung in beide Richtungen", async ({ page }) => {
    await page.goto("/haushalt/2026.html#vorhaben-2110");

    const school = page.locator("#vorhaben-2110");
    await expect(school.locator("details")).toHaveAttribute("open", "");
    await expect(school.locator("summary")).toBeFocused();
    await expect(school).toBeInViewport();
    await school.getByRole("link", { name: /Landschaftsbauarbeiten/ }).click();

    const item = page.locator('[id="top-9.1"]');
    await expect(item.locator("details")).toHaveAttribute("open", "");
    await expect(item.locator(".agenda-projects")).toHaveText(
      "Im Haushalt 2026: Grundschule"
    );
    await item.getByRole("link", { name: "Grundschule" }).click();
    await expect(page).toHaveURL(/haushalt\/2026\.html#vorhaben-2110$/);

    // Auch von den größten Investitionen führt ein Link dorthin.
    const project = page.locator("#budgetInvestments > li", {
      hasText: "Reichsstadthalle"
    });
    await project.locator("summary").click();
    await project.getByRole("link", { name: "Dieses Vorhaben im Stadtrat" }).click();
    await expect(page.locator("#vorhaben-7621 details")).toHaveAttribute("open", "");
  });

  test("zeigt Zuschüsse nach Geldgeber und Vorhaben", async ({ page }) => {
    await openYear(page, 2027);

    await expect(page.locator("#budgetGrantsText")).toHaveText(
      "Von 2027 bis 2030 plant die Stadt 12,21\u00a0Mio.\u00a0€ Zuschüsse ein. " +
      "Im selben Zeitraum will sie 27,10\u00a0Mio.\u00a0€ investieren."
    );
    await expect(
      page.getByRole("region", { name: /^Wer zahlt mit/ })
    ).toContainText("nicht der Eigenanteil der Stadt");

    // Jeder Posten hat einen Geldgeber.
    const sources = page.locator("#budgetGrantSources > li");
    await expect(sources).toHaveCount(7);
    await expect(sources.first()).toContainText("Freistaat Bayern");
    await expect(page.locator("#budgetGrantSources")).not.toContainText(
      "nicht zugeordnet"
    );

    const projects = page.locator("#budgetGrants .area");
    await expect(projects).toHaveCount(10);
    // Pauschalen gehören zu keinem Vorhaben.
    await expect(page.locator("#budgetGrants")).not.toContainText("Umlage");

    const hall = projects.first();
    await expect(hall).toContainText("Reichsstadthalle");
    await expect(hall).toContainText("mehr Zuschüsse als Ausgaben");
    await hall.locator("summary").click();
    await hall.locator(".chart-group").nth(3).click();
    await expect(hall.locator(".chart-readout")).toHaveText(
      "2028 (Finanzplanung): Ausgaben 0,00\u00a0Mio.\u00a0€ · " +
      "Zuschüsse 0,41\u00a0Mio.\u00a0€"
    );
    await expect(hall.getByRole("row", { name: /EFRE-Förderung/ })).toContainText(
      "1.541.000"
    );

    await page.getByText("Alle 19 Vorhaben mit Zuschüssen als Tabelle").click();
    await expect(
      page
        .getByRole("region", { name: /^Vorhaben mit Zuschüssen/ })
        .getByRole("row", { name: /Reichsstadthalle/ })
    ).toContainText("\u2212463.030");

    await openYear(page, 2026);
    await expect(page.locator("#budgetGrants")).toHaveCount(0);
  });

  test("vergleichen die Vorhaben mit dem Entwurf davor", async ({ page }) => {
    await openYear(page, 2027);

    // Die Gruppen ergeben zusammen die Investitionen beider Entwürfe.
    const groups = page.locator("#budgetChangeGroups");
    await expect(groups.getByRole("row", { name: /Alle Vorhaben/ })).toContainText(
      /12\.593\.030\u00a0€.*11\.910\.760\u00a0€.*\u2212682\.270\u00a0€/
    );
    await expect(
      groups.getByRole("row", { name: /Höherer Betrag/ })
    ).toContainText("38 Vorhaben");

    const changes = page.locator("#budgetChanges > li");
    await expect(changes).toHaveCount(10);
    await expect(changes.first()).toContainText(
      "\u22121.455.000\u00a0€ · bisher 2.125.000\u00a0€, jetzt 670.000\u00a0€"
    );
    await changes.first().locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(
      changes.first().getByRole("row", { name: /Zusammen/ })
    ).toContainText(/7\.525\.000.*6\.020\.000/);

    // Gleiche Nummer, aber ein anderes Vorhaben: nicht vergleichen
    await page.getByText("Alle 55 geänderten Beträge").click();
    await expect(
      page.getByRole("table", { name: /^Geänderte Beträge/ })
    ).not.toContainText("Vorbachstraße");
    await page.getByText("Gleiche Nummer, anderer Name (5)").click();
    await expect(
      page.getByRole("row", { name: /^6358/ })
    ).toContainText(/Fußgängerampel.*Vorbachstraße/);

    await openYear(page, 2026);
    await expect(page.locator("#budgetChanges")).toHaveCount(0);
  });

  test("sind über die Übersicht und untereinander erreichbar", async ({
    page
  }) => {
    await open(page);

    const years = page.getByRole("navigation", {
      name: "Einzelne Haushaltsjahre"
    });
    await expect(years.getByRole("link")).toHaveCount(17);
    await years.getByRole("link", { name: "Haushalt 2024" }).click();
    await expect(page.locator("h1")).toHaveText("Haushalt 2024");
    await expect(page.locator("[aria-current=page]")).toHaveText("2024");

    await page.getByRole("link", { name: "Haushalt 2025" }).click();
    await expect(page.locator("h1")).toHaveText("Haushalt 2025");

    await page.getByRole("link", { name: "Zurück zur Haushaltsübersicht" }).click();
    await expect(page.locator("h1")).toHaveText("Haushalt der Stadt Rothenburg ob der Tauber");
  });

  test("vergleichen Entwurf, Plan und Ergebnis", async ({ page }) => {
    await page.goto("/haushalt/2025.html");

    const row = page.getByRole("row", { name: /Gewerbesteuer/ });
    await expect(row.getByRole("cell")).toHaveText([
      "8.900.000\u00a0€",
      "10.900.000\u00a0€",
      "17.386.449\u00a0€"
    ]);
    await expect(page.locator("#budgetYearEnd")).toContainText("1.465\u00a0€");
    await expect(page.locator("#budgetAreas .area")).toHaveCount(9);
  });

  for (const [year, kinds, hasYearEnd] of [
    [2019, ["Plan", "Ergebnis"], false],
    [2020, ["Plan", "Ergebnis"], false],
    [2021, ["Entwurf", "Plan", "Ergebnis"], false],
    [2026, ["Entwurf", "Plan"], true],
    [2027, ["Entwurf"], true]
  ]) {
    test(`zeigen für ${year} nur vorhandene Angaben`, async ({ page }) => {
      await page.goto(`/haushalt/${year}.html`);
      await expect(page.locator("#budgetContent")).toBeVisible();

      await expect(page.locator("#budgetYearHead th")).toHaveText([
        "Ausgaben und Eckwerte",
        ...kinds
      ]);
      await expect(page.locator("#overviewTitle")).toHaveText(
        `Überblick: ${kinds.at(-1)}`
      );
      await expect(page.locator("#budgetYearEnd")).toBeVisible({
        visible: hasYearEnd
      });
    });
  }

  test("vergleichen geplante und tatsächliche Investitionen", async ({ page }) => {
    await open(page);
    await expect(page.locator("#budgetPlanResultText")).toContainText(
      "zwischen 58 und 80\u00a0%"
    );
    const block = page.locator("#budgetPlanResult");
    await expect(block.locator(".chart-bar")).toHaveCount(12);
    await block.getByText("Werte als Tabelle").click();
    await expect(
      block.getByRole("row", { name: /^2023/ }).getByRole("cell")
    ).toHaveText(["8.199.825", "4.791.465", "−3.408.360", "58\u00a0%"]);

    await openYear(page, 2023);
    const projects = page.locator("#budgetPlanResult > li");
    await expect(projects).toHaveCount(10);
    await expect(projects.filter({ hasText: "Wertstoffhof" })).toContainText(
      "(im Plan: Wertstoffhöfe)Plan 825.000\u00a0€ · Ergebnis 654.495\u00a0€"
    );
    await expect(page.locator("#budgetPlanResultEqual")).toHaveText(
      /^Bei \d+ von \d+ geplanten Vorhaben/
    );
    await page.getByText(/^Alle \d+ Vorhaben mit Plan und Ergebnis/).click();
    await expect(
      page.getByRole("row", { name: /ohne Namen \(7054\)/ })
    ).toContainText("nicht aufgeführt");

    // Ohne Ergebnis gibt es nichts zu vergleichen.
    await openYear(page, 2026);
    await expect(page.locator("#budgetPlanResult")).toHaveCount(0);
  });

  test("teilen den Einsatz pro Person nach Bereichen auf", async ({ page }) => {
    await openYear(page, 2027);

    const areas = page.locator("#budgetPerResident > li");
    await expect(areas).toHaveCount(9);
    await expect(areas.first()).toContainText("Allgemeine Verwaltung");
    await expect(areas.first()).toContainText("417\u00a0€");
    // Der Überschuss steht am Ende und hat keinen Balken.
    await expect(areas.last()).toContainText("Überschuss 86\u00a0€");
    await expect(areas.last().locator(".area-bar")).toHaveCount(0);

    // Für 2021 fehlt die Einwohnerzahl.
    await openYear(page, 2021);
    await expect(page.locator("#budgetPerResident")).toHaveCount(0);
  });

  test("nennen die Kosten der Einrichtungen", async ({ page }) => {
    await page.goto("/haushalt/2025.html");

    const library = page
      .locator("#budgetFacilities .area")
      .filter({ hasText: "Stadtbücherei" });
    await expect(library).toContainText("Die Stadt trägt 248.507\u00a0€");
    await library.locator("> summary").click();
    await expect(library.locator("table").first().getByRole("columnheader")).toHaveText([
      "Angabe", "Entwurf", "Plan", "Ergebnis"
    ]);

    // 2022 lag auch der Campus im Minus, nur die Parkplätze im Plus.
    await page.goto("/haushalt/2022.html");
    await expect(page.locator("#budgetSurplus .area")).toHaveCount(1);
  });

  test("nennen die Investitionen des Jahres", async ({ page }) => {
    await page.goto("/haushalt/2025.html");

    const projects = page.locator("#budgetInvestments .area");
    await expect(projects).toHaveCount(10);
    await expect(projects.first()).toContainText("Grundschule");
    await projects.first().locator("summary").click();
    await expect(projects.first().locator(".chart-bar")).toHaveCount(6);
    await expect(
      page.getByRole("row", { name: /^Investitionen/ }).getByRole("cell")
    ).toHaveCount(3);

    await page.getByText("Alle Vorhaben als Tabelle").click();
    await expect(
      page.getByRole("columnheader", { name: "Seite im PDF 2027" })
    ).toBeVisible();
  });

  test("führen über das Inhaltsverzeichnis zu den Abschnitten", async ({
    page
  }) => {
    await openYear(page, 2027);

    const contents = page.getByRole("navigation", { name: "Auf dieser Seite" });
    await expect(contents.getByRole("link")).toHaveCount(12);
    await contents.getByRole("link", { name: /^Wer zahlt mit/ }).click();
    await expect(page.locator("#grantsTitle")).toBeInViewport();

    // Auch ein direkter Link trifft, obwohl die Zahlen erst nachgeladen werden.
    await page.goto("/haushalt.html#termsTitle");
    await expect(page.locator("#termsTitle")).toBeInViewport();
  });

  test("passen auf schmale Bildschirme", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/haushalt/2025.html");
    await page.locator("#budgetAreas summary").first().click();

    const { overflow, heights } = await page.evaluate(() => ({
      overflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      heights: [...document.querySelectorAll(
        ".budget-years a, .budget-contents a"
      )].map((element) => element.getBoundingClientRect().height)
    }));

    expect(overflow).toBeLessThanOrEqual(0);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  });
});

test.describe("Haushalt bei doppelter Schriftgröße", () => {
  for (const path of ["haushalt", "haushalt/2027", "haushalt/2024", "haushalt/2018", "haushalt/2013"]) {
    for (const width of [320, 390, 768]) {
      test(`${path}.html passt bei ${width} Pixeln in die Breite`, async ({
        page
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${path}.html`);
        await page.waitForLoadState("networkidle");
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
    }
  }
});
