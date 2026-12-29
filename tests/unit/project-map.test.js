import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  createMap,
  MAP_WIDTH,
  mapHeight,
  projectPoint,
  simplifyLine
} from "../../scripts/generate-project-map.mjs";

const bounds = [49.36, 10.15, 49.39, 10.2];

describe("Grundkarte der Vorhaben", () => {
  test("rechnet Norden nach oben und Osten nach rechts", () => {
    expect(projectPoint(bounds, { lat: 49.39, lon: 10.15 })).toEqual([0, 0]);

    const [x, y] = projectPoint(bounds, { lat: 49.36, lon: 10.2 });
    expect(x).toBeCloseTo(MAP_WIDTH);
    expect(y).toBeCloseTo(mapHeight(bounds));
  });

  test("lässt nur Punkte weg, die kaum abweichen", () => {
    expect(simplifyLine([[0, 0], [50, 1], [100, 0]], 2)).toEqual([
      [0, 0],
      [100, 0]
    ]);
    expect(simplifyLine([[0, 0], [50, 30], [100, 0]], 2)).toHaveLength(3);
  });

  test("übernimmt nur Wege im Ausschnitt", () => {
    const way = (lat, tags) => ({
      type: "way",
      tags,
      geometry: [{ lat, lon: 10.17 }, { lat, lon: 10.18 }]
    });
    const [city] = createMap({
      osm3s: { timestamp_osm_base: "2026-12-29T11:30:49Z" },
      elements: [
        way(49.375, { highway: "primary" }),
        way(50, { highway: "primary" }),
        way(49.375, { highway: "footway" })
      ]
    }).views;

    expect(city.layers.major.match(/M/g)).toHaveLength(1);
    expect(city.layers.minor).toBe("");
  });

  test("Datei nennt Quelle, Lizenz und beide Ausschnitte", () => {
    const map = JSON.parse(readFileSync("data/project-map.json", "utf8"));

    expect(map).toMatchObject({ source: "OpenStreetMap", license: "ODbL 1.0" });
    expect(map.views.map(({ id }) => id)).toEqual(["city", "oldTown"]);

    for (const { layers } of map.views) {
      expect(Object.values(layers).every((path) => path.startsWith("M"))).toBe(true);
    }
  });
});
