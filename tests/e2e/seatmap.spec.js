import { expect, test } from "@playwright/test";

test("lädt die Sitzplanseite", async ({ page }) => {
  await page.goto("/sitzplan.html");

  await expect(
    page.getByRole("heading", {
      name: "Sitzordnung des Rothenburger Stadtrats"
    })
  ).toBeVisible();
});

test("enthält auch ohne Auswahl keine leeren Überschriften", async ({
  page
}) => {
  await page.goto("/sitzplan.html");
  await expect(page.locator(".faction-area").first()).toBeVisible();

  const emptyHeadings = await page
    .locator("h1, h2, h3, h4, h5, h6")
    .evaluateAll((headings) =>
      headings
        .filter((heading) => !heading.textContent.trim())
        .map((heading) => heading.outerHTML)
    );

  expect(emptyHeadings).toEqual([]);
});

test("zeigt lokal Version und Entwicklungshinweis im Footer", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  const footer = page.getByRole("contentinfo");

  await expect(footer.locator("#appVersion")).toHaveText("v0.6.0");

  await expect(
    footer.locator("#localBuildHint")
  ).toContainText("Lokale Entwicklung");

  await expect(
    footer.locator("#buildDetails")
  ).toBeHidden();

  await expect(
    footer.getByRole("link", { name: "Projekt auf GitHub" })
  ).toHaveAttribute(
    "href",
    "https://github.com/alexschnapper/rothenburg-stadtrat"
  );
});

test("zeigt automatisch erzeugte Buildinformationen", async ({
  page
}) => {
  await page.route("**/data/build-info.json", async (route) => {
    await route.fulfill({
      json: {
        version: "0.6.0",
        buildNumber: "42",
        buildDate: "04.08.2026"
      }
    });
  });

  await page.goto("/sitzplan.html");

  const footer = page.getByRole("contentinfo");

  await expect(footer.locator("#appVersion")).toHaveText("v0.6.0");
  await expect(footer.locator("#appBuildNumber")).toHaveText("42");
  await expect(footer.locator("#appBuildDate")).toHaveText(
    "04.08.2026"
  );

  await expect(
    footer.locator("#buildDetails")
  ).toContainText("Build 42 · Stand 04.08.2026");

  await expect(
    footer.locator("#localBuildHint")
  ).toBeHidden();
});

test("zeigt fünf Fraktionsbereiche", async ({ page }) => {
  await page.goto("/sitzplan.html");

  await expect(page.locator(".faction-area")).toHaveCount(5);
});

test("öffnet Fraktionsdetails nach Auswahl eines Bereichs", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  const firstArea = page.locator(".faction-area").first();

  await firstArea.click();

  await expect(page.locator("#personDetails")).toBeVisible();
  await expect(page.locator("#detailFaction")).not.toBeEmpty();
  await expect(firstArea).toHaveAttribute("aria-pressed", "true");
  await expect(
    firstArea.locator(".faction-area-selection")
  ).toBeVisible();
});

test("entfernt die sichtbare Fraktionsauswahl beim Reset", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  const firstArea = page.locator(".faction-area").first();
  const selection = firstArea.locator(".faction-area-selection");

  await expect(selection).toBeHidden();
  await firstArea.click();
  await expect(selection).toBeVisible();

  await page
    .getByRole("button", { name: "Auswahl zurücksetzen" })
    .click();

  await expect(firstArea).toHaveAttribute("aria-pressed", "false");
  await expect(selection).toBeHidden();
});

test("verlinkt Fraktionsdetails mit dem Ratsinformationssystem", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  await page.locator(".faction-area").first().click();

  const link = page.getByRole("link", {
    name: "Zum Ratsinformationssystem"
  });

  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute(
    "href",
    "https://ratsinfo.rothenburg.de/fraktionen"
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener");
});

test("Fraktionsbereiche können mit der Tastatur ausgewählt werden", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  const firstArea = page.locator(".faction-area").first();

  await firstArea.focus();
  await page.keyboard.press("Enter");

  await expect(page.locator("#personDetails")).toBeVisible();
});

test("stellt Fraktionsbereiche als zugängliche Schaltflächen bereit", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  await expect(page.locator("#seatmap")).toHaveAttribute(
    "role",
    "group"
  );
  await expect(page.locator("#seatsLayer")).toHaveAttribute(
    "role",
    "group"
  );

  const areas = page.locator(".faction-area");
  await expect(areas).toHaveCount(5);

  for (let index = 0; index < 5; index += 1) {
    const area = areas.nth(index);

    await expect(area).toHaveAttribute("role", "button");
    await expect(area).toHaveAttribute("tabindex", "0");
    await expect(area).toHaveAttribute("aria-pressed", "false");
    await expect(area).toHaveAttribute(
      "aria-controls",
      "personDetails"
    );
    await expect(area).toHaveAttribute(
      "aria-label",
      /.+ \d+ Sitze, .+/
    );
  }
});

test("durchläuft Fraktionsbereiche in konfigurierter Reihenfolge", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  const areas = page.locator(".faction-area");
  await areas.first().focus();

  for (let index = 0; index < 5; index += 1) {
    await expect(areas.nth(index)).toBeFocused();

    if (index < 4) {
      await page.keyboard.press("Tab");
    }
  }
});

test("wählt eine Fraktion mit der Leertaste aus", async ({ page }) => {
  await page.goto("/sitzplan.html");

  const area = page.locator(".faction-area").nth(1);
  await area.focus();
  await page.keyboard.press("Space");

  await expect(area).toBeFocused();
  await expect(area).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#personDetails")).toBeVisible();
});

test("setzt die Fraktionsauswahl mit Escape zurück", async ({ page }) => {
  await page.goto("/sitzplan.html");

  const area = page.locator(".faction-area").first();
  await area.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");

  await expect(area).toBeFocused();
  await expect(area).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#personDetails")).toBeHidden();
  await expect(page.locator("#emptyState")).toBeVisible();
});

test("kündigt Fraktionsdetails als zusammenhängende Aktualisierung an", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  const panel = page.locator(".info-panel");
  await expect(panel).toHaveAttribute("aria-live", "polite");
  await expect(panel).toHaveAttribute("aria-atomic", "true");
  await expect(panel).toHaveAttribute(
    "aria-relevant",
    "additions text"
  );

  await page.locator(".faction-area").first().click();

  await expect(panel.locator("#detailName")).not.toBeEmpty();
  await expect(panel.locator("#detailName")).not.toHaveText(
    "Details zur Auswahl"
  );
  await expect(panel.locator("#detailMembersTitle")).toHaveText(
    /^\d+ Mitglieder$/
  );
});

test("behält mobil den Fokus außerhalb versteckter Monitorinhalte", async ({
  page
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) > 600,
    "Dieser Test ist nur für mobile Ansichten relevant."
  );

  await page.goto("/sitzplan.html");

  const area = page.locator(".faction-area").first();
  await area.focus();
  await page.keyboard.press("Space");

  await expect(area).toBeFocused();
  await expect(page.locator("#centralDisplayFrame")).toBeHidden();
  await expect(page.locator("#monitorPersonDetails")).toBeHidden();
  await expect(page.locator("#personDetails")).toBeVisible();
});

test("verursacht keine horizontale Überbreite", async ({ page }) => {
  await page.goto("/sitzplan.html");

  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    contentWidth: document.documentElement.scrollWidth
  }));

  expect(dimensions.contentWidth).toBeLessThanOrEqual(
    dimensions.viewportWidth
  );
});

test.describe("Monitor-Personendetails", () => {
  test("zeigt initial die Monitoransicht", async ({ page }) => {
    await page.goto("/sitzplan.html");

    const monitorDefault = page.locator("#monitorDefault");
    const monitorDetails = page.locator("#monitorPersonDetails");

    await expect(monitorDefault).not.toHaveAttribute("hidden", "");
    await expect(monitorDefault).toHaveAttribute("aria-hidden", "false");

    await expect(monitorDetails).toHaveAttribute("hidden", "");
    await expect(monitorDetails).toHaveAttribute("aria-hidden", "true");
  });

  test("zeigt auf Desktop die ausgewählte Person zentral", async ({
    page
  }) => {
    test.skip(
      (page.viewportSize()?.width ?? 0) <= 600,
      "Zentrale Personendetails werden mobil nicht verwendet."
    );

    await page.goto("/sitzplan.html");

    await expect(page.locator(".faction-area")).toHaveCount(5);
    await page.locator(".faction-area").first().click();

    const monitorDefault = page.locator("#monitorDefault");
    const monitorDetails = page.locator("#monitorPersonDetails");

    await expect(monitorDefault).toHaveAttribute("hidden", "");
    await expect(monitorDefault).toHaveAttribute("aria-hidden", "true");

    await expect(monitorDetails).not.toHaveAttribute("hidden", "");
    await expect(monitorDetails).toHaveAttribute("aria-hidden", "false");

    await expect(page.locator("#monitorPersonName")).not.toBeEmpty();
    await expect(page.locator("#monitorFaction")).not.toBeEmpty();
  });

  test("stellt nach Reset die Monitore wieder her", async ({ page }) => {
    test.skip(
      (page.viewportSize()?.width ?? 0) <= 600,
      "Zentrale Personendetails werden mobil nicht verwendet."
    );

    await page.goto("/sitzplan.html");
    await page.locator(".faction-area").first().click();

    await page
      .getByRole("button", { name: "Auswahl zurücksetzen" })
      .click();

    const monitorDefault = page.locator("#monitorDefault");
    const monitorDetails = page.locator("#monitorPersonDetails");

    await expect(monitorDefault).not.toHaveAttribute("hidden", "");
    await expect(monitorDefault).toHaveAttribute("aria-hidden", "false");

    await expect(monitorDetails).toHaveAttribute("hidden", "");
    await expect(monitorDetails).toHaveAttribute("aria-hidden", "true");
  });

  test("zeigt mobil weiterhin den unteren Detailbereich", async ({
    page
  }) => {
    test.skip(
      (page.viewportSize()?.width ?? 0) > 600,
      "Dieser Test ist nur für mobile Ansichten relevant."
    );

    await page.goto("/sitzplan.html");
    await page.locator(".faction-area").first().click();

    await expect(page.locator("#personDetails")).toBeVisible();

    await expect(page.locator("#centralDisplayFrame")).toBeHidden();
    await expect(page.locator("#monitorDefault")).toBeHidden();
    await expect(page.locator("#monitorPersonDetails")).toBeHidden();
  });
});

test.describe("Stadtspitze und Verwaltung", () => {
  test("zeigt neun konfigurierbare Plätze", async ({ page }) => {
    await page.goto("/sitzplan.html");

    await expect(
      page.locator("#officialsLayer .official")
    ).toHaveCount(9);
  });

  test("zeigt die erwarteten Platztypen", async ({ page }) => {
    await page.goto("/sitzplan.html");

    await expect(
      page.locator("#officialsLayer .administration")
    ).toHaveCount(4);

    await expect(
      page.locator("#officialsLayer .mayor")
    ).toHaveCount(2);

    await expect(
      page.locator("#officialsLayer .lord-mayor")
    ).toHaveCount(1);

    await expect(
      page.locator("#officialsLayer .guest")
    ).toHaveCount(2);
  });

  test("öffnet Details nach Auswahl eines offiziellen Platzes", async ({
    page
  }) => {
    await page.goto("/sitzplan.html");

    const official = page.locator(
      "#officialsLayer .official"
    ).first();

    await official.click();

    await expect(official).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect(
      page.locator("#personDetails")
    ).toBeVisible();

    await expect(
      page.locator("#detailName")
    ).not.toBeEmpty();

    await expect(
      page.locator("#detailCategoryLabel")
    ).toHaveText("Bereich");
  });

  test("kann einen offiziellen Platz per Tastatur auswählen", async ({
    page
  }) => {
    await page.goto("/sitzplan.html");

    const official = page.locator(
      "#officialsLayer .official"
    ).first();

    await official.focus();
    await page.keyboard.press("Enter");

    await expect(official).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect(
      page.locator("#personDetails")
    ).toBeVisible();
  });
});
test("zeigt einen zentralen Informationsbildschirm", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  await expect(
    page.locator("#centralDisplayFrame")
  ).toHaveCount(1);

  await expect(
    page.locator(
      "#centralDisplayFrame .central-display-screen"
    )
  ).toHaveCount(1);

  await expect(
    page.locator("#monitorDefault")
  ).not.toHaveAttribute("hidden", "");
});
test("behält den Displayrahmen nach Fraktionsauswahl", async ({
  page
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) <= 600,
    "Die zentrale Detailanzeige wird mobil nicht verwendet."
  );

  await page.goto("/sitzplan.html");

  await page.locator(".faction-area").first().click();

  await expect(
    page.locator("#centralDisplayFrame")
  ).toHaveCount(1);

  await expect(
    page.locator("#monitorPersonDetails")
  ).not.toHaveAttribute("hidden", "");

  await expect(
    page.locator("#monitorPersonDetails")
  ).toHaveAttribute("aria-hidden", "false");
});

test("zeigt den längsten Fraktionsnamen vollständig im Monitor", async ({
  page
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) <= 600,
    "Die zentrale Detailanzeige wird mobil nicht verwendet."
  );

  await page.goto("/sitzplan.html");

  await page
    .getByRole("button", {
      name: /Sozialdemokratische Partei Deutschlands/
    })
    .click();

  await expect(
    page.locator("#monitorPersonName tspan")
  ).toHaveText([
    "Sozialdemokratische Partei",
    "Deutschlands"
  ]);

  const bounds = await page.evaluate(() => {
    const screen = document
      .querySelector(".central-display-screen")
      .getBoundingClientRect();
    const name = document
      .querySelector("#monitorPersonName")
      .getBoundingClientRect();

    return {
      screenLeft: screen.left,
      screenRight: screen.right,
      screenTop: screen.top,
      screenBottom: screen.bottom,
      nameLeft: name.left,
      nameRight: name.right,
      nameTop: name.top,
      nameBottom: name.bottom
    };
  });

  expect(bounds.nameLeft).toBeGreaterThan(bounds.screenLeft);
  expect(bounds.nameRight).toBeLessThan(bounds.screenRight);
  expect(bounds.nameTop).toBeGreaterThan(bounds.screenTop);
  expect(bounds.nameBottom).toBeLessThan(bounds.screenBottom);
});
test("blendet den zentralen Monitor mobil vollständig aus", async ({
  page
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) > 600,
    "Dieser Test ist nur für mobile Ansichten relevant."
  );

  await page.goto("/sitzplan.html");

  await expect(page.locator("#centralDisplayFrame")).toBeHidden();
  await expect(page.locator("#monitorDefault")).toBeHidden();
  await expect(page.locator("#monitorPersonDetails")).toBeHidden();

  await page.locator(".faction-area").first().click();

  await expect(page.locator("#centralDisplayFrame")).toBeHidden();
  await expect(page.locator("#monitorDefault")).toBeHidden();
  await expect(page.locator("#monitorPersonDetails")).toBeHidden();
  await expect(page.locator("#personDetails")).toBeVisible();
});
test("setzt mobil den unteren Detailbereich zurück", async ({
  page
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) > 600,
    "Dieser Test ist nur für mobile Ansichten relevant."
  );

  await page.goto("/sitzplan.html");

  await page.locator(".faction-area").first().click();

  await expect(page.locator("#personDetails")).toBeVisible();

  await page
    .getByRole("button", { name: "Auswahl zurücksetzen" })
    .click();

  await expect(page.locator("#personDetails")).toBeHidden();
  await expect(page.locator("#emptyState")).toBeVisible();
  await expect(page.locator("#centralDisplayFrame")).toBeHidden();
});

test.describe("Informationshierarchie der Fraktionsdetails", () => {
  const longestFaction = {
    name: "Sozialdemokratische Partei Deutschlands",
    seats: "6"
  };

  async function selectLongestFaction(page, viewport) {
    await page.setViewportSize(viewport);
    await page.goto("/sitzplan.html");
    await page
      .getByRole("button", { name: new RegExp(longestFaction.name) })
      .click();
  }

  // Visuell versteckte Elemente sind für Playwright "visible",
  // deshalb wird die tatsächliche Größe geprüft.
  async function expectVisuallyHidden(locator) {
    const box = await locator.boundingBox();
    expect(box.width).toBeLessThanOrEqual(1);
    expect(box.height).toBeLessThanOrEqual(1);
  }

  for (const viewport of [
    { width: 901, height: 800 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 }
  ]) {
    test(`teilt Monitor und Seitenpanel bei ${viewport.width}px auf`, async ({
      page
    }) => {
      await selectLongestFaction(page, viewport);

      await expect(page.locator("#monitorPersonOffice")).toHaveText(
        `${longestFaction.seats} Mitglieder`
      );

      // Mindestens 12 px auf dem Bildschirm und innerhalb des Displays.
      const monitor = await page.evaluate(() => {
        const scale = document
          .querySelector("#seatmap")
          .getScreenCTM().a;
        const screen = document
          .querySelector(".central-display-screen")
          .getBoundingClientRect();

        return ["monitorPersonName", "monitorPersonOffice"].map((id) => {
          const element = document.getElementById(id);
          const box = element.getBoundingClientRect();

          return {
            size:
              parseFloat(getComputedStyle(element).fontSize) * scale,
            fits:
              box.left >= screen.left &&
              box.right <= screen.right &&
              box.bottom <= screen.bottom
          };
        });
      });

      for (const { size, fits } of monitor) {
        expect(size).toBeGreaterThanOrEqual(12);
        expect(fits).toBe(true);
      }

      await expectVisuallyHidden(page.locator("#detailName"));
      await expect(page.locator("#detailMembersList")).toBeVisible();

      // Für Screenreader bleiben die Angaben im Panel erhalten.
      await expect(
        page.getByRole("heading", { name: longestFaction.name })
      ).toHaveCount(1);

      await expect(page.locator("#detailFactionBadge")).toHaveText("SPD");
      await expect(page.locator("#detailLink")).toBeVisible();
    });
  }

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 768, height: 1024 }
  ]) {
    test(`zeigt bei ${viewport.width}px alle Angaben unter dem Plan`, async ({
      page
    }) => {
      await selectLongestFaction(page, viewport);

      const name = page.locator("#detailName");
      await expect(name).toHaveText(longestFaction.name);
      expect((await name.boundingBox()).height).toBeGreaterThan(16);

      await expect(page.locator("#detailMembersTitle")).toHaveText(
        `${longestFaction.seats} Mitglieder`
      );
      await expect(page.locator("#detailMembersTitle")).toBeVisible();

      await expect(page.locator("#detailCategoryRow")).toBeHidden();
      await expect(page.locator("#detailCommitteesRow")).toBeHidden();
      await expect(page.locator("#detailLink")).toBeVisible();

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("zeigt offizielle Plätze auf Desktop weiterhin vollständig", async ({
    page
  }) => {
    await selectLongestFaction(page, { width: 1280, height: 800 });
    await page.locator("#officialsLayer .official").first().click();

    expect(
      (await page.locator("#detailName").boundingBox()).height
    ).toBeGreaterThan(16);
    await expect(page.locator("#detailCategoryRow")).toBeVisible();
  });
});

test.describe("Seite zur Barrierefreiheit", () => {
  test("ist per Tastatur über den Footer erreichbar", async ({ page }) => {
    await page.goto("/sitzplan.html");

    const link = page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Barrierefreiheit" });

    await link.focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/barrierefreiheit\.html$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Barrierefreiheit" })
    ).toBeVisible();

    await page
      .getByRole("navigation")
      .getByRole("link", { name: "Stadtrat" })
      .click();
    await page.getByRole("main").getByRole("link", { name: "Sitzplan" }).last().click();
    await expect(page.locator("#seatmap")).toBeVisible();
  });

  test("nennt Bedienung, Einschränkungen und Meldeweg", async ({ page }) => {
    await page.goto("/barrierefreiheit.html");

    for (const name of [
      "Bedienung mit der Tastatur",
      "Bedienung mit einem Screenreader",
      "Bekannte Einschränkungen",
      "Stand der Prüfung",
      "Barriere melden"
    ]) {
      await expect(
        page.getByRole("heading", { level: 2, name })
      ).toBeVisible();
    }
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`passt bei ${width}px ohne horizontales Scrollen`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 800 });

      for (const path of ["/sitzplan.html", "/barrierefreiheit.html"]) {
        await page.goto(path);

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        );
        expect(overflow).toBeLessThanOrEqual(0);
      }
    });
  }
});

for (const selector of [".faction-area", ".official"]) {
  test(`zeigt den Fokusrahmen auch bei Auswahl: ${selector}`, async ({
    page
  }) => {
    await page.goto("/sitzplan.html");

    const element = page.locator(selector).first();
    const ring = element.locator(".focus-ring").first();

    await expect(ring).toBeHidden();

    // Tastatureingabe, damit :focus-visible sicher greift.
    await element.focus();
    await page.keyboard.press("Enter");

    await expect(element).toHaveAttribute("aria-pressed", "true");
    await expect(ring).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(ring).toBeHidden();
  });
}

for (const { width, visible, hidden } of [
  { width: 1280, visible: "beside", hidden: "below" },
  { width: 901, visible: "beside", hidden: "below" },
  { width: 900, visible: "below", hidden: "beside" },
  { width: 768, visible: "below", hidden: "beside" }
]) {
  test(`nennt im Monitor den Ort der Details bei ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/sitzplan.html");
    await page.locator(".faction-area").first().click();

    await expect(
      page.locator(`.monitor-detail-hint-${visible}`)
    ).toBeVisible();
    await expect(
      page.locator(`.monitor-detail-hint-${hidden}`)
    ).toBeHidden();

    // Der Hinweis muss zur tatsächlichen Lage des Detailbereichs passen.
    // Beide im selben Moment messen, weil die Seite noch scrollen kann.
    const { plan, panel } = await page.evaluate(() => {
      const box = (selector) =>
        document.querySelector(selector).getBoundingClientRect().toJSON();

      return { plan: box(".map-wrap"), panel: box(".info-panel") };
    });

    if (visible === "beside") {
      expect(panel.x).toBeGreaterThanOrEqual(plan.x + plan.width - 1);
    } else {
      expect(panel.y).toBeGreaterThanOrEqual(plan.y + plan.height - 1);
    }
  });
}

test.describe("Mitgliederliste", () => {
  test("zeigt Mitglieder mit dem Fraktionsvorsitz zuerst", async ({
    page
  }) => {
    await page.goto("/sitzplan.html");
    await page
      .getByRole("button", { name: /Bündnis 90\/Die Grünen/ })
      .click();

    const list = page.getByRole("region", { name: "3 Mitglieder" });

    await expect(list.getByRole("listitem")).toHaveText([
      /Beate Junkersfeld\s*Fraktionsvorsitzende/,
      /Dr\. Thomas Gerlach/,
      /Gabriele Müllender/
    ]);
  });

  test("passt für jede Fraktion zur Zahl im Plan", async ({ page }) => {
    await page.goto("/sitzplan.html");

    const areas = page.locator(".faction-area");
    await expect(areas).toHaveCount(5);

    for (let index = 0; index < 5; index += 1) {
      await areas.nth(index).click();

      const label = await areas.nth(index).getAttribute("aria-label");
      const count = Number(label.match(/(\d+) Sitze/)[1]);

      await expect(
        page.locator("#detailMembersList li")
      ).toHaveCount(count);
    }
  });

  test("ist bei Stadtspitze und Verwaltung ausgeblendet", async ({
    page
  }) => {
    await page.goto("/sitzplan.html");
    await page.locator(".faction-area").first().click();
    await expect(page.locator("#detailMembers")).toBeVisible();

    await page.locator(".official").first().click();
    await expect(page.locator("#detailMembers")).toBeHidden();
  });
});

test("zeigt die Namen der Stadtspitze", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  for (const { name, office } of [
    { name: "Christoph Rösch", office: "Oberbürgermeister" },
    { name: "Michaela Ebner", office: "Zweite Bürgermeisterin" },
    { name: "Peter Wack", office: "Bürgermeister" }
  ]) {
    await page
      .getByRole("button", { name: `${name}, ${office}` })
      .click();

    await expect(page.locator("#detailName")).toHaveText(name);
    await expect(page.locator("#detailRole")).toContainText(office);

    // Ohne hinterlegte Profiladresse darf kein leerer Link erscheinen.
    await expect(page.locator("#detailLink")).toBeHidden();
  }
});

test.describe("Fraktionsknöpfe", () => {
  function factionButton(page, name) {
    return page
      .getByRole("group", { name: "Fraktion auswählen" })
      .getByRole("button", { name });
  }

  test("wählen dieselbe Fraktion wie der Bereich im Plan", async ({
    page
  }) => {
    await page.goto("/sitzplan.html");

    const button = factionButton(page, /^SPD/);
    const area = page.locator('.faction-area[data-faction-id="spd"]');

    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(area).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#detailName")).toHaveText(
      "Sozialdemokratische Partei Deutschlands"
    );

    // Umgekehrt übernimmt der Knopf die Auswahl aus dem Plan.
    await page.locator('.faction-area[data-faction-id="csu"]').click();
    await expect(factionButton(page, /^CSU/)).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(button).toHaveAttribute("aria-pressed", "false");

    await page.locator(".official").first().click();
    await expect(
      page.locator('.legend-button[aria-pressed="true"]')
    ).toHaveCount(0);
  });

  test("lassen sich mit der Tastatur bedienen und zurücksetzen", async ({
    page
  }) => {
    await page.goto("/sitzplan.html");

    const button = factionButton(page, /^UR/);

    await button.focus();
    await page.keyboard.press("Space");
    await expect(button).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Escape");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(button).toBeFocused();
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`sind bei ${width}px groß genug`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/sitzplan.html");

      const buttons = page.locator(".legend-button");
      await expect(buttons).toHaveCount(8);
      // Wie auf der Übersicht: größte Fraktion zuerst
      await expect(page.locator("#legend .legend-label")).toHaveText(
        [/CSU/, /SPD/, /FRV/, /Grüne/, /UR/]
      );

      for (const button of await buttons.all()) {
        const box = await button.boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);

        // Die Beschriftung muss vollständig in den Knopf passen.
        const label = await button.locator(".legend-label").boundingBox();
        expect(label.x + label.width).toBeLessThanOrEqual(
          box.x + box.width - 4
        );
      }

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test("Knöpfe der Stadtspitze wählen denselben Platz wie der Plan", async ({
  page
}) => {
  await page.goto("/sitzplan.html");

  const buttons = page
    .getByRole("group", { name: "Stadtspitze auswählen" })
    .getByRole("button");

  await expect(buttons).toHaveText([
    /Christoph Rösch\s*Oberbürgermeister/,
    /Michaela Ebner\s*Zweite Bürgermeisterin/,
    /Peter Wack\s*Bürgermeister/
  ]);

  const seat = page.locator(".official.lord-mayor");

  await buttons.first().click();
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(seat).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#detailName")).toHaveText("Christoph Rösch");

  await page.locator(".faction-area").first().click();
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "false");
  await expect(seat).toHaveAttribute("aria-pressed", "false");

  await seat.click();
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
});

test.describe("Scrollen zu den Details", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  const scrollY = (page) => page.evaluate(() => window.scrollY);

  test("zeigt den Namen nach Antippen eines Knopfs", async ({ page }) => {
    await page.goto("/sitzplan.html");

    await page.locator('.legend-button[data-faction-id="csu"]').click();

    await expect(page.locator("#detailName")).toBeInViewport({ ratio: 1 });
  });

  test("zeigt auch die Mitgliederliste vollständig", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/sitzplan.html");

    await page.locator('.legend-button[data-faction-id="gruene"]').click();

    await expect(page.locator("#detailMembers")).toBeInViewport({
      ratio: 1
    });
  });

  test("zeigt den Namen nach Auswahl im Plan", async ({ page }) => {
    await page.goto("/sitzplan.html");

    await page.locator('.faction-area[data-faction-id="csu"]').click();

    await expect(page.locator("#detailName")).toBeInViewport({ ratio: 1 });
  });

  test("lässt bei Tastaturbedienung den Fokus im Bild", async ({
    page
  }) => {
    await page.goto("/sitzplan.html");

    const button = page.locator('.legend-button[data-faction-id="csu"]');

    await button.focus();
    // WebKit scrollt manchmal erst kurz nach focus() zum Element.
    await expect(button).toBeInViewport({ ratio: 1 });
    const before = await scrollY(page);

    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(500);

    expect(await scrollY(page)).toBe(before);
    await expect(button).toBeInViewport();
  });

  test("scrollt nicht, wenn die Details schon sichtbar sind", async ({
    page
  }) => {
    await page.setViewportSize({ width: 600, height: 2400 });
    await page.goto("/sitzplan.html");

    await page.locator('.legend-button[data-faction-id="spd"]').click();
    await page.waitForTimeout(500);

    expect(await scrollY(page)).toBe(0);
  });

  test("scrollt nicht, wenn das Panel neben dem Plan steht", async ({
    page
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/sitzplan.html");

    const button = page.locator('.legend-button[data-faction-id="csu"]');
    await button.scrollIntoViewIfNeeded();
    const before = await scrollY(page);

    await button.click();
    await page.waitForTimeout(500);

    expect(await scrollY(page)).toBe(before);
  });
});

test.describe("Plan auf Smartphones", () => {
  for (const { width, minimum } of [
    { width: 320, minimum: 27 },
    { width: 390, minimum: 33 }
  ]) {
    test(`hat bei ${width}px ausreichend große Tippflächen`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/sitzplan.html");

      const officials = page.locator(".official-hit-area");
      const factions = page.locator(".faction-area-hit");
      await expect(officials).toHaveCount(9);
      await expect(factions).toHaveCount(5);

      const boxes = [];

      for (const area of await officials.all()) {
        const box = await area.boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(minimum);
        expect(box.height).toBeGreaterThanOrEqual(40);
        boxes.push(box);
      }

      for (const area of await factions.all()) {
        const box = await area.boundingBox();
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43);
        boxes.push(box);
      }

      // Keine Tippfläche darf eine andere überdecken.
      for (const [index, first] of boxes.entries()) {
        for (const second of boxes.slice(index + 1)) {
          const overlapX =
            Math.min(first.x + first.width, second.x + second.width) -
            Math.max(first.x, second.x);
          const overlapY =
            Math.min(first.y + first.height, second.y + second.height) -
            Math.max(first.y, second.y);

          expect(overlapX > 0.5 && overlapY > 0.5).toBe(false);
        }
      }
    });
  }

  test("zeigt die Auswahl groß in der Planmitte", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/sitzplan.html");

    const summary = page.locator("#mobileSummary");
    await expect(summary).toBeVisible();
    await expect(summary).toContainText("antippen");

    for (const [selector, text] of [
      ['.faction-area[data-faction-id="gruene"]', "3 Mitglieder"],
      [".official.lord-mayor", "Oberbürgermeister"],
      ['.official[data-official-id="official-bm02"]', "Zweite Bürgermeisterin"],
      [".official.administration", "Stadtverwaltung"]
    ]) {
      await page.locator(selector).first().click();
      await expect(summary).toContainText(text);
      await expect(summary).toContainText("Details unten");

      // Alle Zeilen müssen in die freie Tischmitte passen (540 Einheiten).
      const widths = await summary
        .locator("text")
        .evaluateAll((elements) =>
          elements.map((element) => element.getBBox().width)
        );
      expect(Math.max(...widths)).toBeLessThanOrEqual(530);
    }

    await page.keyboard.press("Escape");
    await expect(summary).toContainText("antippen");
  });

  test("behält auf Desktop den vollständigen Plan", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/sitzplan.html");
    await expect(page.locator(".faction-area")).toHaveCount(5);

    await expect(page.locator("#mobileSummary")).toBeHidden();
    await expect(page.locator("#seatmap")).toHaveAttribute(
      "viewBox",
      "0 0 1040 920"
    );

    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.locator("#mobileSummary")).toBeVisible();
    await expect(page.locator("#seatmap")).toHaveAttribute(
      "viewBox",
      "79 10 840 900"
    );
  });
});

test.describe("Gästebereich", () => {
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [1280, 800]
  ]) {
    test(`liegt bei ${width}px frei neben den Tischen`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/sitzplan.html");
      await expect(page.locator(".faction-area")).toHaveCount(5);

      const audience = page.locator(".audience");
      await expect(audience).toContainText("GÄSTEBEREICH");
      await expect(audience).toContainText("KEIN REDERECHT");
      // Er ist nur Bild, keine Schaltfläche.
      await expect(audience.locator("[role], [tabindex]")).toHaveCount(0);

      const { plan, table, parts, seats } = await page.evaluate(() => {
        const box = (selector) =>
          [...document.querySelectorAll(selector)].map((element) => {
            const { left, right, top, bottom } =
              element.getBoundingClientRect();
            return { left, right, top, bottom };
          });

        const line = document.querySelector(".audience-seats");
        const { x, y, width, height } = line.getBBox();
        const half = parseFloat(getComputedStyle(line).strokeWidth) / 2;

        return {
          plan: box("#seatmap")[0],
          table: box(".table-surface")[0],
          parts: box(".audience text, .audience-wall"),
          seats: { right: x + half, top: y + height - half, x, width }
        };
      });

      // Tischplatte: von x = 125 bis y = 800
      expect(seats.right).toBeLessThan(125);
      expect(seats.top).toBeGreaterThan(800);

      for (const part of parts) {
        expect(part.left).toBeGreaterThanOrEqual(plan.left);
        expect(part.right).toBeLessThanOrEqual(plan.right);
        expect(part.bottom).toBeLessThanOrEqual(plan.bottom);
      }

      expect(table.right).toBeLessThanOrEqual(plan.right);
    });
  }
});

test.describe("Zurück zur Auswahl", () => {
  test("führt zum ausgewählten Knopf", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/sitzplan.html");

    const button = page.locator('.legend-button[data-faction-id="csu"]');
    await button.click();
    await expect(page.locator("#detailName")).toBeInViewport({ ratio: 1 });

    await page.getByRole("button", { name: "Zurück zur Auswahl" }).click();

    await expect(button).toBeInViewport({ ratio: 1 });
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-pressed", "true");
  });

  test("führt ohne passenden Knopf zum Platz im Plan", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/sitzplan.html");

    const seat = page.locator(".official.guest").first();
    await seat.click();
    await page.getByRole("button", { name: "Zurück zur Auswahl" }).click();

    await expect(seat).toBeInViewport();
    await expect(seat).toBeFocused();
  });

  for (const width of [320, 768]) {
    test(`füllt bei ${width}px auch mit kurzen Angaben die Breite`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/sitzplan.html");
      await page.locator(".official.guest").first().click();

      const free = await page.locator("#personDetails").evaluate((details) => {
        const panel = details.parentElement;
        const style = getComputedStyle(panel);

        return (
          panel.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight) -
          details.getBoundingClientRect().width
        );
      });

      expect(Math.abs(free)).toBeLessThan(1);
    });
  }

  for (const width of [320, 768, 1280]) {
    test(`zeigt bei ${width}px darüber ausreichend hohe Links`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/sitzplan.html");
      await page.locator(".legend-button").first().click();

      for (const id of ["#detailMotions", "#detailLink"]) {
        const box = await page.locator(id).boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test("ist auf Desktop ausgeblendet", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/sitzplan.html");
    await page.locator(".legend-button").first().click();

    await expect(page.locator("#personDetails")).toBeVisible();
    await expect(page.locator("#backToSelection")).toBeHidden();
  });
});

test.describe("Kompakte Knöpfe der Stadtspitze", () => {
  test("stehen auf Smartphones in einer Reihe", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/sitzplan.html");

    const buttons = page.locator("#leadershipLegend .legend-button");
    await expect(buttons).toHaveCount(3);

    const tops = await buttons.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().top)
    );
    expect(new Set(tops).size).toBe(1);

    await expect(buttons.first().locator(".legend-short")).toBeVisible();

    // Screenreader erhalten weiterhin den vollen Namen und das Amt.
    await expect(
      page.getByRole("button", {
        name: "Christoph Rösch Oberbürgermeister",
        exact: true
      })
    ).toBeVisible();

    await buttons.first().click();
    await expect(
      buttons.first().locator(".legend-marker")
    ).toBeVisible();
  });

  test("zeigen auf Desktop Namen und Amt vollständig", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/sitzplan.html");

    const button = page.locator("#leadershipLegend .legend-button").first();

    await expect(button.locator(".legend-short")).toBeHidden();
    await expect(button.locator(".legend-full").first()).toHaveCSS(
      "position",
      "static"
    );
  });
});

test("Beschriftungen passen in die Fraktionsflächen", async ({ page }) => {
  await page.goto("/sitzplan.html");

  const areas = page.locator(".faction-area");
  await expect(areas).toHaveCount(5);

  for (const area of await areas.all()) {
    const { label, segment } = await area.evaluate((element) => ({
      label: element.querySelector(".faction-area-label").getBBox().width,
      segment: element
        .querySelector(".faction-area-segment")
        .getBBox().width
    }));

    expect(label).toBeLessThanOrEqual(segment);
  }
});

for (const file of ["people.json", "ui-texts.json"]) {
  test(`meldet Ladefehler verständlich, wenn ${file} fehlt`, async ({
    page
  }) => {
    await page.route(`**/data/${file}`, (route) =>
      route.fulfill({ status: 500 })
    );
    await page.goto("/sitzplan.html");

    const alert = page.getByRole("alert");
    await expect(alert).toHaveText(
      "Der Sitzplan ist gerade nicht verfügbar. " +
      "Bitte lade die Seite neu oder versuche es später noch einmal."
    );
    await expect(alert).toBeVisible();
  });
}
