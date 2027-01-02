import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/stadtrat.html",
  "/sitzplan.html",
  "/sitzungen.html#suche=Stadion",
  "/haushalt.html",
  "/haushalt/2027.html",
  "/vorhabenkarte.html",
  "/quiz.html",
  "/neuigkeiten.html",
  "/barrierefreiheit.html",
  "/datenschutz.html"
];

test.describe("Content Security Policy", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.violations = [];
      document.addEventListener("securitypolicyviolation", (event) =>
        window.violations.push(`${event.effectiveDirective} ${event.blockedURI}`)
      );
    });
  });

  for (const path of PAGES) {
    test(`behindert ${path} nicht`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => window.violations)).toEqual([]);
    });
  }

  test("blockiert eingeschleusten Code und fremde Server", async ({ page }) => {
    await page.goto("/");

    const result = await page.evaluate(async () => {
      const script = document.createElement("script");

      script.textContent = "window.injected = true";
      document.body.append(script);

      const request = await fetch("https://example.org/").then(
        () => "geladen",
        () => "blockiert"
      );

      return { injected: window.injected ?? false, request };
    });

    expect(result).toEqual({ injected: false, request: "blockiert" });
    await expect
      .poll(() => page.evaluate(() => window.violations.join("\n")))
      .toMatch(/script-src[\s\S]*connect-src|connect-src[\s\S]*script-src/);
  });
});
