import { joinLines } from "./import-agenda.mjs";
import { parseAmounts } from "./import-budget.mjs";
import { municipality } from "./municipality.mjs";

/*
 * Liest das Investitionsprogramm der Stadt aus einem Haushaltsplan. Jeder
 * Unterabschnitt gilt als ein Vorhaben mit sechs Jahren: Ergebnis, alter
 * Ansatz, neuer Ansatz und drei Jahre Finanzplanung.
 */
const COLUMN_COUNT = 6;
// Die Zwischensummen runden Ergebnisse anders als die Einzelposten.
const ROUNDING_TOLERANCE = 2;

/*
 * Erwerb, Baumaßnahmen und Zuschüsse an andere, aber keine Darlehen (92).
 * Erschließungsbeiträge (9328) zahlt die Stadt für eigene Grundstücke an sich
 * selbst. Der Straßen- und Kanalbau dahinter ist schon enthalten.
 */
const isSpending = ({ code }) => /^9[34568]/.test(code) && code !== "9328";
const isGrant = ({ code }) => /^36/.test(code);

// Verständliche Namen, wo der amtliche Titel nicht weiterhilft.
const PROJECT_NAMES = {
  "0290": "Amt für soziale Angelegenheiten",
  "0600": "EDV-Anlage der Verwaltung",
  "2130": "Mittelschule",
  "3100": "Campus Rothenburg",
  "3101": "Stadtarchiv",
  "3210": "RothenburgMuseum",
  "3310": "Kulturmeile",
  "3330": "Musikschule",
  "3521": "Stadtbücherei",
  "3650": "Denkmalschutz und Denkmalpflege",
  "4313": "Bürgerheim und Pflegeheim",
  "4600": "Jugendpflege",
  "4601": "Spielplätze",
  "4602": "Jugendzentrum",
  "4603": "Jugendkulturräume",
  "6300": "Straßen: übergreifend",
  "6709": "Straßenbeleuchtung",
  "6900": "Wasserläufe: Gewässerentwicklungskonzept",
  "7000": "Abwasser: übergreifend",
  "7391": "Weihnachtsmarkt",
  "7393": "Weindorf",
  "7610": "Breitbandausbau",
  "7620": "Mehrzweckhalle",
  "7621": "Reichsstadthalle",
  "7622": "Schrannenscheune",
  "7624": "Herrngasse 17",
  "7691": "Uhren und Brunnen",
  "7901": "Tourismus",
  "8552": "Ruheforst",
  "8801": "Städtische Gebäude",
  "8811": "Kauf unbebauter Grundstücke"
};
const NAME_GROUPS = [
  [/^Gemeindestraße\b/, "Straße"],
  [/^Abwasserbeseitigung\b/, "Abwasser"],
  [/^Tageseinrichtung(en)? für Kinder\b/, "Kinderbetreuung"]
];

// Tippfehler im Haushaltsplan. Das Original bleibt über die PDF-Seite auffindbar.
const TYPOS = [[/\bRadrwege\b/, "Radwege"]];

const cleanLine = (text) => text.replace(/^│\s*|\s*│$/g, "").trim();
// "-050-" oder "-a-" nummeriert nur gleichartige Einträge.
const joinAll = (lines) =>
  lines
    .map((line) => line.replace(/ -(\d+-?|[a-z]-)(?= |$)/g, "").trim())
    .filter(Boolean)
    .reduce((first, second) => joinLines(first, second));

export function projectName(id, lines) {
  if (PROJECT_NAMES[id]) {
    return PROJECT_NAMES[id];
  }

  const name = TYPOS.reduce(
    (text, [typo, correct]) => text.replace(typo, correct),
    joinAll(lines)
  );
  const group = NAME_GROUPS.find(([pattern]) => pattern.test(name));

  if (!group) {
    return name;
  }

  const place = name.replace(group[0], "").replace(/^[\s-]+/, "");

  return place ? `${group[1]}: ${place}` : `${group[1]}: ohne Namen (${id})`;
}

function readProjects(pages, year) {
  const projects = new Map();
  const isProgram = (lines) =>
    lines.some(({ text }) => text.includes(`Investitionsprogramm ${year}`)) &&
    lines
      .slice(0, 2)
      .some(({ text }) => text.includes(municipality.officialName));
  let project = null;
  let isTitle = false;
  let side = null;
  let item;

  for (const [index, lines] of pages.entries()) {
    if (!isProgram(lines)) {
      continue;
    }

    item = null;

    for (const line of lines) {
      const text = cleanLine(line.text);
      const start = text.match(/^Unterabschnitt: (\d{4}) (.*)/);
      const total = text.match(/^(Einnahmen|Ausgaben) UA \d{4} (.*)/);
      const entry = text.match(/^([39]\d{3}) (.*)/);

      if (start) {
        // Fortsetzungen auf der nächsten Seite wiederholen den Titel.
        const isNew = !projects.has(start[1]);

        if (isNew) {
          projects.set(start[1], {
            id: start[1],
            page: index + 1,
            title: [start[2]],
            items: [],
            totals: {}
          });
        }

        project = projects.get(start[1]);
        isTitle = isNew;
        item = null;
      } else if (/^[├┌└]/.test(text)) {
        isTitle = false;
        item = null;
      } else if (!project) {
        continue;
      } else if (isTitle) {
        project.title.push(text);
      } else if (/^E i n n/.test(text)) {
        side = "Einnahmen";
        item = null;
      } else if (/^A u s g/.test(text)) {
        side = "Ausgaben";
        item = null;
      } else if (/^(A b g l|G e s a m t)/.test(text)) {
        side = null;
        item = null;
      } else if (total) {
        project.totals[total[1]] = readAmounts(total[2]);
        item = null;
      } else if (side && entry) {
        item = {
          code: entry[1],
          side,
          label: [entry[2].replace(/( -?[\d.]+-?| -){6}$/, "")],
          amounts: readAmounts(entry[2])
        };
        project.items.push(item);
      } else if (item && text && !text.startsWith("─")) {
        item.label.push(text);
      }
    }
  }

  return [...projects.values()];
}

function readAmounts(text) {
  const amounts = parseAmounts(` ${text} `.replace(/ -(?= )/g, " 0"))
    .slice(-COLUMN_COUNT);

  if (amounts.length !== COLUMN_COUNT) {
    throw new Error(`Investitionsprogramm: unvollständige Zeile "${text}"`);
  }

  return amounts;
}

const sumColumns = (items) =>
  Array.from({ length: COLUMN_COUNT }, (_, column) =>
    items.reduce((sum, { amounts }) => sum + amounts[column], 0)
  );

function checkTotals({ id, items, totals }) {
  for (const [side, expected] of Object.entries(totals)) {
    const sums = sumColumns(items.filter((item) => item.side === side));

    if (
      sums.some(
        (sum, column) => Math.abs(sum - expected[column]) > ROUNDING_TOLERANCE
      )
    ) {
      throw new Error(`Investitionsprogramm ${id}: ${side} passen nicht.`);
    }
  }

  if (!totals.Ausgaben && items.some(isSpending)) {
    throw new Error(`Investitionsprogramm ${id}: Summe der Ausgaben fehlt.`);
  }
}

export function parseInvestments(pages, year, withItems = false) {
  const projects = readProjects(pages, year);

  if (projects.length === 0) {
    throw new Error(`Investitionsprogramm ${year} nicht gefunden.`);
  }

  projects.forEach(checkTotals);

  const hasAmount = ({ amounts }) => amounts.some((amount) => amount !== 0);

  return projects
    .map(({ id, page, title, items }) => {
      const relevant = items.filter(
        (item) => hasAmount(item) && (isSpending(item) || isGrant(item))
      );

      return {
        id,
        name: projectName(id, title),
        page,
        spending: sumColumns(relevant.filter(isSpending)),
        grants: sumColumns(relevant.filter(isGrant)),
        ...(withItems && {
          items: relevant.map((item) => ({
            type: isGrant(item) ? "grant" : "spending",
            label: joinAll(item.label),
            amounts: item.amounts
          }))
        })
      };
    })
    .filter(({ spending, grants }) =>
      [...spending, ...grants].some((amount) => amount !== 0)
    );
}
