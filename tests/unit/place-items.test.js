import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createPlaceItems } from "../../scripts/generate-place-items.mjs";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const items = createPlaceItems();

// Schlägt der Test fehl: npm run generate:pages
test("place-items.json ist aktuell", () => {
  expect(read("data/place-items.json")).toEqual(items);
});

test("jedes Suchwort findet etwas", () => {
  for (const [id, { matches }] of Object.entries(items)) {
    expect(matches, id).toBeGreaterThan(0);
  }
});

test("nennt zuerst Punkte mit Bezug zum Vorhaben", () => {
  expect(items.reichsstadthalle.items[0].isLinked).toBe(true);
  expect(items.campus.items.every(({ isLinked }) => !isLinked)).toBe(true);
});
