import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  USAGE_FILE,
  countUsage,
  createUsageSummary,
  mergeUsage,
  responseCost,
  updateReadme
} from "../../scripts/count-tokens.mjs";

const root = new URL("../../", import.meta.url);
const million = {
  input: 1e6, cacheWrite5m: 1e6, cacheWrite1h: 1e6, cacheRead: 1e6, output: 1e6
};

function response(id, output, overrides = {}) {
  return JSON.stringify({
    type: "assistant",
    timestamp: "2026-12-31T12:00:00Z",
    message: {
      id,
      model: "claude-opus-5-6",
      content: "geheimer Text",
      usage: {
        input_tokens: 10,
        cache_creation_input_tokens: 300,
        cache_creation: { ephemeral_5m_input_tokens: 100, ephemeral_1h_input_tokens: 200 },
        cache_read_input_tokens: 1000,
        output_tokens: output
      }
    },
    ...overrides
  });
}

describe("Token-Zähler", () => {
  it("zählt jede Antwort einmal und mit ihrem vollständigen Stand", () => {
    const [day, ...rest] = countUsage([
      response("a", 5), response("a", 50), response("b", 7), '{"usage": abgeschnitten'
    ]);

    expect(rest).toEqual([]);
    expect(day).toMatchObject({
      date: "2026-12-31", responses: 2, input: 20,
      cacheWrite5m: 200, cacheWrite1h: 400, cacheRead: 2000, output: 57
    });
  });

  it("ordnet Antworten dem Tag in Deutschland zu", () => {
    const [day] = countUsage([response("a", 5, { timestamp: "2026-12-31T23:30:00Z" })]);

    expect(day.date).toBe("2027-01-01");
  });

  it("speichert keine Inhalte aus Gesprächen", () => {
    expect(JSON.stringify(countUsage([response("a", 5)]))).not.toContain("geheim");
  });

  it("rechnet mit den Listenpreisen und dem Aufschlag für lange Eingaben", () => {
    expect(responseCost("claude-opus-5-6", million)).toBeCloseTo(37.2);
    expect(responseCost("claude-haiku-5-5", million)).toBeCloseTo(4.675);
    expect(
      responseCost("claude-haiku-5-5", {
        input: 100_000, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, output: 0
      })
    ).toBeCloseTo(0.01);
  });

  it("nennt ein Modell ohne Preis, statt es kostenlos zu zählen", () => {
    expect(() => responseCost("claude-neu", million)).toThrow("claude-neu");
  });

  it("behält gespeicherte Tage, deren Protokolle fehlen", () => {
    const entry = (date, responses) => ({ date, model: "m", responses });

    expect(
      mergeUsage(
        [entry("2026-12-28", 9), entry("2026-12-29", 9), entry("2026-12-30", 1)],
        [entry("2026-12-29", 2), entry("2026-12-30", 4)]
      )
    ).toEqual([entry("2026-12-28", 9), entry("2026-12-29", 9), entry("2026-12-30", 4)]);
  });

  it("rundet die Angaben für die Fußzeile", () => {
    const day = { input: 1e6, cacheWrite5m: 0, cacheWrite1h: 3e6, cacheRead: 90e6, output: 2e6 };

    expect(
      createUsageSummary([
        { ...day, date: "2026-12-28", costUsd: 41 },
        { ...day, date: "2027-01-01", costUsd: 42 }
      ])
    ).toEqual({
      start: "28.12.2026", end: "01.01.2027", tokens: "190", reread: "94", cost: "80"
    });
  });

  it("zeigt in der README den Stand der gespeicherten Datei", async () => {
    const readme = await readFile(new URL("README.md", root), "utf8");
    const days = JSON.parse(await readFile(new URL(USAGE_FILE, root), "utf8"));

    expect(updateReadme(readme, days)).toBe(readme);
  });
});
