import { expect, test } from "@playwright/test";

const SECTIONS = [
  ["Übersicht", /\/(index\.html)?$/, "Stadtrat Rothenburg – direkt durchstöbern"],
  ["Stadtrat", /\/stadtrat\.html$/, "Der Rothenburger Stadtrat"],
  ["Sitzungen", /\/sitzungen\.html$/, "Sitzungen des Stadtrats"],
  ["Haushalt", /\/haushalt\.html$/, "Haushalt der Stadt Rothenburg ob der Tauber"]
];
const PAGES = [
  "/",
  "/stadtrat.html",
  "/sitzplan.html",
  "/sitzungen.html",
  "/haushalt.html",
  "/haushalt/2025.html",
  "/vorhabenkarte.html",
  "/quiz.html",
  "/neuigkeiten.html",
  "/barrierefreiheit.html",
  "/datenschutz.html"
];

const navigation = (page) =>
  page.getByRole("navigation", { name: "Hauptnavigation" });

test.describe("Navigation", () => {
  test("führt von jeder Seite zu jedem Bereich", async ({ page }) => {
    for (const start of PAGES) {
      for (const [name, url, heading] of SECTIONS) {
        await page.goto(start);
        await navigation(page).getByRole("link", { name }).click();
        await expect(page).toHaveURL(url);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          heading
        );
        await expect(
          navigation(page).locator('[aria-current="page"]')
        ).toHaveText(name);
      }
    }
  });

  test("funktioniert ohne JavaScript", async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false
    });
    const page = await context.newPage();

    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: "Sitzungen", exact: true }).click();
    await expect(page).toHaveURL(/\/sitzungen\.html$/);
    await expect(
      page.locator("noscript .sessions-empty")
    ).toBeVisible();
    await context.close();
  });

  test("lässt sich per Sprunglink überspringen", async ({ page }) => {
    await page.goto("/sitzplan.html");

    const link = page.getByRole("link", { name: "Zum Inhalt springen" });
    await expect(link).not.toBeInViewport();
    await link.focus();
    await expect(link).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
  });

  test("nennt Version und Unabhängigkeit auch auf Unterseiten", async ({
    page
  }) => {
    await page.route("**/data/build-info.json", (route) =>
      route.fulfill({
        json: { version: "0.6.0", buildNumber: "42", buildDate: "04.08.2026" }
      })
    );
    await page.goto("/haushalt/2025.html");

    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText("kein offizielles Angebot der Stadt");
    await expect(footer).toContainText("ohne Gewähr");
    await expect(footer).toContainText("Lücken oder Abweichungen");
    await expect(footer).toContainText("Build 42 · Stand 04.08.2026");
  });

  test("erklärt in der Fußzeile den Anteil von Mensch und KI", async ({ page }) => {
    for (const path of ["/", "/haushalt/2025.html"]) {
      await page.goto(path);

      const details = page.getByRole("contentinfo").locator("details");
      const explanation = details.getByText("stammen von Alexander Schnapper");
      await expect(explanation).toBeHidden();

      await details.locator("summary").press("Enter");
      await expect(explanation).toBeVisible();
      await expect(details).toContainText(/etwa [\d.]+ US-Dollar/);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
    }
  });

  test("bietet auf jeder Seite an, Unterlagen beizutragen", async ({ page }) => {
    for (const path of [...PAGES, "/haushalt/2018.html"]) {
      await page.goto(path);

      const link = page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Unterlagen beitragen" });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute(
        "href",
        /\/issues\/new\?template=missing_documents\.yml$/
      );
    }
  });

  test("Inhalt und Fußzeile beginnen auf jeder Seite an derselben Kante", async ({
    page
  }) => {
    for (const width of [320, 390, 768, 844, 1200, 1600]) {
      await page.setViewportSize({ width, height: 700 });

      for (const path of PAGES) {
        await page.goto(path);

        const { header, heading, footer } = await page.evaluate(() => {
          const left = (selector) => {
            const range = document.createRange();

            range.selectNodeContents(document.querySelector(selector));

            return Math.round(range.getBoundingClientRect().left);
          };

          return {
            header: left(".site-header ul"),
            heading: left("main h1"),
            footer: left(".site-footer p")
          };
        });

        expect(heading, `${path} bei ${width} Pixeln`).toBe(footer);

        // Auf Smartphones füllt die Navigation die ganze Breite.
        if (width > 600) {
          expect(heading, `${path} bei ${width} Pixeln`).toBe(header);
        }
      }
    }
  });

  for (const width of [320, 390, 768, 844, 1280]) {
    test(`passt auf ${width} Pixel Breite`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });

      for (const path of PAGES) {
        await page.goto(path);

        const { overflow, tops, heights } = await page.evaluate(() => {
          const links = [...document.querySelectorAll(".site-header a")].map(
            (link) => link.getBoundingClientRect()
          );

          return {
            overflow:
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
            tops: new Set(links.map(({ top }) => top)).size,
            heights: links.map(({ height }) => height)
          };
        });

        expect(overflow).toBeLessThanOrEqual(0);
        expect(tops).toBe(1);
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
      }
    });
  }
});

test("kennzeichnet Links zu anderen Websites", async ({ page }) => {
  for (const path of [
    "/",
    "/stadtrat.html",
    "/sitzplan.html",
    "/sitzungen.html",
    "/haushalt.html",
    "/haushalt/2027.html",
    "/vorhabenkarte.html",
    "/quiz.html",
    "/neuigkeiten.html",
    "/barrierefreiheit.html",
    "/datenschutz.html"
  ]) {
    await page.goto(path);
    const links = await page.locator("a[href]").evaluateAll((items) =>
      items.map((link) => ({
        href: link.getAttribute("href"),
        label: link.getAttribute("aria-label"),
        isExternal:
          new URL(link.getAttribute("href"), document.baseURI).origin !==
          location.origin,
        isMarked: getComputedStyle(link, "::after").content.includes("externer")
      }))
    );

    expect(links.some(({ isExternal }) => isExternal)).toBe(true);

    for (const { href, label, isExternal, isMarked } of links) {
      expect(isMarked, `${path}: ${href}`).toBe(isExternal);

      if (isExternal && label) {
        expect(label).toContain("(externer Link)");
      }
    }
  }

  // Der Zusatz gehört auch zum Namen, den Screenreader vorlesen.
  await expect(
    page.getByRole("link", { name: /^Projekt auf GitHub \(externer Link\)/ })
  ).toBeVisible();
});
