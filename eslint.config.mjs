import { readdirSync, readFileSync } from "node:fs";
import js from "@eslint/js";
import globals from "globals";

const SCRIPT_DIRECTORY = new URL("assets/js/", import.meta.url);

/*
 * Die Skripte der Website sind klassische Skripte ohne Module und nutzen
 * Funktionen und Konstanten der anderen Dateien. Damit ESLint echte
 * Tippfehler findet, gelten nur deren oberste Namen als bekannt.
 */
function sharedNames(ownFile) {
  const names = readdirSync(SCRIPT_DIRECTORY)
    .filter((file) => file.endsWith(".js") && file !== ownFile)
    .flatMap((file) =>
      [
        ...readFileSync(new URL(file, SCRIPT_DIRECTORY), "utf8").matchAll(
          /^(?:(?:async )?function|const|let) (\w+)/gm
        )
      ].map(([, name]) => name)
    );

  return Object.fromEntries(names.map((name) => [name, "readonly"]));
}

const unsafeHtml = ["innerHTML", "outerHTML", "insertAdjacentHTML"].map(
  (property) => ({
    property,
    message: "Texte aus Daten nie als HTML einfügen, sondern textContent nutzen."
  })
);

export default [
  {
    ignores: ["node_modules/", "playwright-report/", "test-results/", "_site/"]
  },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error"
    }
  },
  ...readdirSync(SCRIPT_DIRECTORY)
    .filter((file) => file.endsWith(".js"))
    .map((file) => ({
      files: [`assets/js/${file}`],
      languageOptions: {
        sourceType: "script",
        globals: { ...globals.browser, ...sharedNames(file) }
      },
      rules: {
        "no-restricted-properties": ["error", ...unsafeHtml],
        // Oberste Funktionen können in anderen Dateien gebraucht werden.
        "no-unused-vars": ["error", { vars: "local" }]
      }
    })),
  {
    files: ["scripts/**", "tests/**", "*.config.{js,mjs}"],
    languageOptions: { globals: globals.node }
  },
  {
    // Teile der Browser-Tests laufen in der Seite.
    files: ["tests/e2e/**"],
    languageOptions: { globals: globals.browser }
  }
];
