import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readJson(path) {
  return JSON.parse(
    readFileSync(resolve(path), "utf8")
  );
}

const room = readJson("data/room.json");
const factions = readJson("data/factions.json");

describe("Raumkonfiguration", () => {
  test("enthält die erwarteten Hauptbereiche", () => {
    expect(room).toHaveProperty("metadata");
    expect(room).toHaveProperty("viewBox");
    expect(room).toHaveProperty("factionAreas");
  });

  test("enthält gültige Metadaten", () => {
    expect(typeof room.metadata.id).toBe("string");
    expect(room.metadata.id.trim().length).toBeGreaterThan(0);

    expect(typeof room.metadata.name).toBe("string");
    expect(room.metadata.name.trim().length).toBeGreaterThan(0);

    expect(Number.isInteger(room.metadata.version)).toBe(true);
    expect(room.metadata.version).toBeGreaterThan(0);
  });

  test("enthält eine gültige SVG-ViewBox", () => {
    expect(Number.isFinite(room.viewBox.width)).toBe(true);
    expect(Number.isFinite(room.viewBox.height)).toBe(true);

    expect(room.viewBox.width).toBeGreaterThan(0);
    expect(room.viewBox.height).toBeGreaterThan(0);
  });

  test("verwendet das bereichsbasierte Schema Version 2", () => {
    expect(room.metadata.schemaVersion).toBe(2);
    expect(room.factionAreas).toHaveLength(5);
  });

  test("referenziert jeden Fraktionsbereich eindeutig", () => {
    const factionIds = new Set(
      factions.map((faction) => faction.id)
    );
    const areaIds = room.factionAreas.map((area) => area.id);
    const orders = room.factionAreas.map((area) => area.order);

    expect(new Set(areaIds).size).toBe(areaIds.length);
    expect(new Set(orders).size).toBe(orders.length);

    for (const area of room.factionAreas) {
      expect(factionIds.has(area.factionId)).toBe(true);
      expect(area.segments.length).toBeGreaterThan(0);
    }
  });

  test("Fraktionen verweisen sicher auf das Ratsinformationssystem", () => {
    for (const faction of factions) {
      const informationUrl = new URL(faction.informationUrl);

      expect(informationUrl.protocol).toBe("https:");
      expect(informationUrl.hostname).toBe("ratsinfo.rothenburg.de");
    }
  });

  test("hält alle Fraktionssegmente innerhalb der ViewBox", () => {
    for (const area of room.factionAreas) {
      for (const segment of area.segments) {
        expect(segment.width).toBeGreaterThan(0);
        expect(segment.height).toBeGreaterThan(0);
        expect(segment.radius).toBeGreaterThanOrEqual(0);
        expect(segment.x).toBeGreaterThanOrEqual(0);
        expect(segment.y).toBeGreaterThanOrEqual(0);
        expect(segment.x + segment.width)
          .toBeLessThanOrEqual(room.viewBox.width);
        expect(segment.y + segment.height)
          .toBeLessThanOrEqual(room.viewBox.height);
      }
    }
  });
});

function luminance(hexColor) {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hexColor.slice(start, start + 2), 16) / 255)
    .map((value) =>
      value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4
    );

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

test("Schrift auf Fraktionsfarben erreicht einen Kontrast von 4,5:1", () => {
  for (const faction of factions) {
    const [dark, light] = [faction.color, faction.textColor]
      .map(luminance)
      .sort((first, second) => first - second);

    expect(
      (light + 0.05) / (dark + 0.05),
      `${faction.id}: Kontrast ist zu gering`
    ).toBeGreaterThanOrEqual(4.5);
  }
});
