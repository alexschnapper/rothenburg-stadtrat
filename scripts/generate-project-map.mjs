import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/*
 * Vereinfachte Grundkarte für vorhabenkarte.html aus OpenStreetMap-Daten. Die
 * Seite lädt dadurch beim Besuch nichts von fremden Servern. Nur nötig, wenn
 * sich Straßen oder Ausschnitte ändern:
 *
 *   curl --data-urlencode "data=$(node scripts/generate-project-map.mjs --query)" \
 *     -o karte.json https://overpass-api.de/api/interpreter
 *   node scripts/generate-project-map.mjs karte.json
 *
 * Daten: © OpenStreetMap-Mitwirkende, ODbL 1.0
 */
const QUERY = `[out:json][timeout:90][bbox:49.355,10.150,49.396,10.206];
(
  way[highway~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian)$"];
  way[railway=rail];
  way[waterway=river];
  way[barrier=city_wall];
);
out tags geom;`;

export const MAP_WIDTH = 1000;

// Ausschnitte: Süden, Westen, Norden, Osten
const VIEWS = [
  { id: "city", name: "Stadtgebiet", bounds: [49.3605, 10.1565, 49.3895, 10.2005] },
  { id: "oldTown", name: "Altstadt und Umgebung", bounds: [49.3698, 10.173, 49.3818, 10.189] }
];

const LAYERS = {
  river: ({ waterway }) => waterway === "river",
  rail: ({ railway }) => railway === "rail",
  minor: ({ highway }) =>
    ["residential", "living_street", "pedestrian"].includes(highway),
  major: ({ highway }) =>
    ["primary", "secondary", "tertiary", "unclassified"].includes(highway),
  wall: ({ barrier }) => barrier === "city_wall"
};

/*
 * Rechnet Länge und Breite in Kartenpunkte um. Auf dieser kleinen Fläche
 * genügt es, die Länge mit dem Kosinus der Breite zu stauchen.
 */
export function mapHeight([south, west, north, east]) {
  const stretch = Math.cos((((south + north) / 2) * Math.PI) / 180);

  return Math.round((MAP_WIDTH * (north - south)) / ((east - west) * stretch));
}

export function projectPoint([south, west, north, east], { lat, lon }) {
  return [
    ((lon - west) / (east - west)) * MAP_WIDTH,
    ((north - lat) / (north - south)) * mapHeight([south, west, north, east])
  ];
}

// Lässt Punkte weg, die fast auf der Verbindung ihrer Nachbarn liegen.
export function simplifyLine(points, tolerance) {
  if (points.length < 3) {
    return points;
  }

  const [startX, startY] = points[0];
  const [endX, endY] = points.at(-1);
  const length = Math.hypot(endX - startX, endY - startY);
  let farthest = 0;
  let index = 0;

  points.slice(1, -1).forEach(([x, y], position) => {
    const distance =
      length === 0
        ? Math.hypot(x - startX, y - startY)
        : Math.abs(
            (endX - startX) * (startY - y) - (startX - x) * (endY - startY)
          ) / length;

    if (distance > farthest) {
      farthest = distance;
      index = position + 1;
    }
  });

  return farthest <= tolerance
    ? [points[0], points.at(-1)]
    : [
        ...simplifyLine(points.slice(0, index + 1), tolerance).slice(0, -1),
        ...simplifyLine(points.slice(index), tolerance)
      ];
}

function createPath(ways, bounds) {
  const height = mapHeight(bounds);
  const isNear = ([x, y]) =>
    x > -50 && x < MAP_WIDTH + 50 && y > -50 && y < height + 50;

  return ways
    .map(({ geometry }) => geometry.map((point) => projectPoint(bounds, point)))
    .filter((points) => points.some(isNear))
    .map(
      (points) =>
        "M" +
        simplifyLine(points, 2)
          .map((point) => point.map(Math.round).join(" "))
          .join("L")
    )
    .join("");
}

export function createMap({ elements, osm3s }) {
  const ways = elements.filter(({ type }) => type === "way");

  return {
    source: "OpenStreetMap",
    license: "ODbL 1.0",
    asOf: osm3s.timestamp_osm_base.slice(0, 10),
    views: VIEWS.map(({ id, name, bounds }) => ({
      id,
      name,
      bounds,
      height: mapHeight(bounds),
      layers: Object.fromEntries(
        Object.entries(LAYERS).map(([layer, matches]) => [
          layer,
          createPath(ways.filter(({ tags = {} }) => matches(tags)), bounds)
        ])
      )
    }))
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [argument] = process.argv.slice(2);

  if (argument === "--query") {
    console.log(QUERY);
  } else if (argument) {
    const map = createMap(JSON.parse(await readFile(argument, "utf8")));

    await writeFile(
      new URL("../data/project-map.json", import.meta.url),
      `${JSON.stringify(map, null, 2)}\n`
    );
  } else {
    throw new Error("Aufruf: generate-project-map.mjs <Datei> oder --query");
  }
}
