import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const list = (path, ending) =>
  readdirSync(new URL(`../../${path}`, import.meta.url))
    .filter((name) => name.endsWith(ending))
    .map((name) => `${path}${name}`);

describe("Gemeinsame Gestaltungswerte", () => {
  it.each([...list("", ".html"), ...list("haushalt/", ".html")])(
    "%s lädt tokens.css zuerst",
    (page) => {
      expect(read(page).match(/assets\/css\/[\w-]+\.css/)?.[0]).toBe(
        "assets/css/tokens.css"
      );
    }
  );

  it("verwendet nur festgelegte Variablen", () => {
    const css = list("assets/css/", ".css").map(read).join("\n");
    const scripts = list("assets/js/", ".js").map(read).join("\n");
    const names = (text, pattern) =>
      new Set([...text.matchAll(pattern)].map(([, name]) => name));
    const defined = names(css + scripts, /(--[\w-]+)["']?\s*[:,]/g);
    const used = names(css, /var\((--[\w-]+)\)/g);

    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });
});
