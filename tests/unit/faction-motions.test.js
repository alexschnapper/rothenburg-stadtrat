import { describe, expect, test } from "vitest";
import {
  collectMotions,
  createMotionSection,
  isBudgetMotion,
  termStart
} from "../../scripts/faction-motions.mjs";
import { readCouncilData } from "../../scripts/generate-council-page.mjs";

const { motionData, factions, agendaIds } = readCouncilData();
const entries = collectMotions(motionData);
const html = createMotionSection({ ...motionData, factions, agendaIds });

describe("Anträge der Fraktionen", () => {
  test("zeigt jeden eingetragenen Punkt einmal in der Liste", () => {
    const count = Object.values(motionData.motions).flatMap(Object.keys).length;

    expect(entries).toHaveLength(count);
    expect(html.match(/class="motion-entry"/g)).toHaveLength(count);
  });

  test("zeigt im Zeitstrahl ein Zeichen je Eintrag und Fraktion", () => {
    const [all, ...terms] = html.match(
      /<div class="motion-chart"[\s\S]*?\n {8}<\/div>/g
    );
    const count = (chart) => chart.match(/class="motion-marker/g)?.length ?? 0;
    const expected = entries.flatMap(({ factionIds }) => factionIds).length;

    expect(count(all)).toBe(expected);
    // Die Wahlperioden zusammen zeigen dasselbe, auch in geteilten Jahren.
    expect(terms.map(count).reduce((sum, value) => sum + value)).toBe(expected);
  });

  test("zeigt beim Ausgang ein Schild je Eintrag und Fraktion", () => {
    const chart = html.match(/<div class="outcome-chart"[\s\S]*?\n {8}<\/div>/)[0];

    expect(chart.match(/class="faction-tag"/g)).toHaveLength(
      entries.flatMap(({ factionIds }) => factionIds).length
    );
  });

  test("zeigt den Ausgang für alle Fraktionen in derselben Farbe", () => {
    for (const [cell] of html.matchAll(/<button[^>]*class="motion-cell"[^>]*>/g)) {
      expect(cell).not.toContain("--faction:");
    }
  });

  test("beginnt eine Wahlperiode am 1. Mai", () => {
    expect(termStart("2026-04-30")).toBe(2020);
    expect(termStart("2026-05-01")).toBe(2026);
    expect(termStart("2011-01-27")).toBe(2008);
    expect(termStart("2032-05-01")).toBe(2032);
  });

  test("trennt Haushaltsberatungen von einzelnen Themen", () => {
    expect(isBudgetMotion("Haushaltsberatung Teil 2")).toBe(true);
    expect(isBudgetMotion("Anträge der CSU-Fraktion zum Haushalt 2012")).toBe(true);
    expect(
      isBudgetMotion("Antrag auf Selbstverpflichtung des Stadtrats zum Haushalt")
    ).toBe(false);
  });

  test("nennt abgelehnt und zurückgezogen nur, wenn es im Original steht", () => {
    const words = { abgelehnt: /abgelehnt/i, zurueckgezogen: /zurückgezogen/i };

    for (const { meeting, number, outcome } of entries) {
      if (words[outcome]) {
        expect(
          JSON.stringify(motionData.resolutions[meeting][number])
        ).toMatch(words[outcome]);
      }
    }
  });

  test("nennt mehr Gegenstimmen nur bei einer Abstimmung über die Zustimmung", () => {
    const found = entries.filter(({ outcome }) => outcome === "gegenstimmen");

    expect(found.length).toBeGreaterThan(0);
    for (const { meeting, number } of found) {
      const votes = motionData.resolutions[meeting][number];
      const [, yes, no] = JSON.stringify(votes).match(
        /(\d+) Ja-Stimmen?, (\d+) Gegenstimmen?/
      );

      expect(JSON.stringify(votes)).toContain("Dem Antrag wird zugestimmt");
      expect(Number(no)).toBeGreaterThan(Number(yes));
    }
  });

  test("nennt nicht, wer bei der Abstimmung gefehlt hat", () => {
    expect(html).not.toContain("Abstimmung ohne");
  });
});
