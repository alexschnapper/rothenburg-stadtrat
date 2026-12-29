import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  countItems,
  createMeetingCounts
} from "../../scripts/generate-meeting-counts.mjs";

// Schlägt der Test fehl: npm run generate:pages
test("die Zahlen passen zu Tagesordnungen und Beschlüssen", () => {
  expect(JSON.parse(readFileSync("data/meeting-counts.json", "utf8"))).toEqual(
    createMeetingCounts()
  );
});

test("Überschriften ohne Vorlage zählen nicht als Punkt", () => {
  const item = (number, reference = null) => ({ number, reference });

  expect(countItems([item("1"), item("8"), item("8.1"), item("8.2")])).toBe(3);
  expect(countItems([item("1", "BV-2/2011"), item("1.1"), item("10")])).toBe(3);
});
