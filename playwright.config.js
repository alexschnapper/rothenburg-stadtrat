import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",

  fullyParallel: true,

  // Ein vergessenes "test.only" würde fast alle anderen Tests auslassen.
  forbidOnly: Boolean(process.env.CI),

  reporter: [
    ["list"],
    ["html", {
      outputFolder: "playwright-report",
      open: "never"
    }]
  ],

  use: {
    baseURL: "http://127.0.0.1:8080",

    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },

  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://127.0.0.1:8080",
    reuseExistingServer: true
  },

  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"]
      }
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 7"]
      }
    },
    {
      // WebKit ist die Browser-Engine von Safari.
      name: "mobile-webkit",
      use: {
        ...devices["iPhone 15"]
      }
    }
  ]
});