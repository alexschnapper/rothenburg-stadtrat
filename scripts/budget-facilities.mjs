import { parseAmounts } from "./import-budget.mjs";
import { municipality } from "./municipality.mjs";

/*
 * Einnahmen und Ausgaben städtischer Einrichtungen aus der Zusammenfassung
 * nach Unterabschnitten. Die Auswahl folgt der Liste "Öffentliche
 * Einrichtungen" im Vorbericht zum Haushalt 2027. "sections" nennt den
 * Anfang der Unterabschnitte, zum Beispiel 464 für 4641 bis 4648.
 */
const COLUMN_COUNT = 6;
const FACILITIES = [
  ["1300", "Feuerwehr und Brandschutz"],
  ["3100", "Campus Rothenburg"],
  ["3101", "Stadtarchiv"],
  ["3210", "RothenburgMuseum"],
  ["3330", "Musikschule"],
  ["3521", "Stadtbücherei"],
  ["4312", "Altenbegegnungsstätte"],
  ["460", "Jugendpflege, Jugendzentrum und Spielplätze"],
  ["464", "Kindertagesstätten"],
  ["5600", "Sportanlagen"],
  ["6751", "Straßenreinigung"],
  ["6800", "Parkplätze"],
  ["7191", "Öffentliche Toiletten"],
  ["7208", "Grüngut"],
  ["7209", "Bauschuttdeponie"],
  ["7300", "Märkte"],
  ["7391", "Weihnachtsmarkt"],
  ["7393", "Weindorf"],
  ["7500", "Friedhof"],
  ["7620", "Mehrzweckhalle"],
  ["7621", "Reichsstadthalle"],
  ["855", "Stadtwald"]
];

const cents = (value) => Math.round(value * 100);

// Liefert je Spaltenpaar eine Map von Unterabschnitt zu [Einnahmen, Ausgaben].
function readSections(pages, header) {
  const columns = [new Map(), new Map(), new Map()];

  for (const lines of pages) {
    const contains = (pattern) => lines.some(({ text }) => pattern.test(text));

    if (
      !contains(/Verwaltungshaushalt nach Unterabschnitten/) ||
      !lines.some(({ text }) => text.includes(municipality.officialName)) ||
      !contains(header)
    ) {
      continue;
    }

    for (const { text } of lines) {
      const row = text.match(/^│\s*(\d{4}) (.*)│/);

      if (!row) {
        continue;
      }

      // Ein einzelner Strich steht für "kein Betrag".
      const amounts = parseAmounts(` ${row[2]} `.replace(/ -(?= )/g, " 0"))
        .slice(-COLUMN_COUNT);

      if (amounts.length !== COLUMN_COUNT || columns[0].has(row[1])) {
        throw new Error(`Unterabschnitt ${row[1]} ist nicht eindeutig lesbar.`);
      }

      columns.forEach((column, index) =>
        column.set(row[1], amounts.slice(index * 2, index * 2 + 2))
      );
    }
  }

  return columns;
}

// Alle Unterabschnitte zusammen müssen die zehn Aufgabenbereiche ergeben.
function checkAreas(sections, { income, expenses }, label) {
  for (const [side, { areas }] of [income, expenses].entries()) {
    areas.forEach((expected, area) => {
      const sum = [...sections]
        .filter(([id]) => id.startsWith(String(area)))
        .reduce((result, [, amounts]) => result + cents(amounts[side]), 0);

      if (sum !== cents(expected)) {
        throw new Error(
          `${label}: Unterabschnitte passen nicht zum Einzelplan ${area}.`
        );
      }
    });
  }
}

function toValues(sections) {
  return Object.fromEntries(
    FACILITIES.flatMap(([id]) => {
      const matches = [...sections].filter(([section]) =>
        section.startsWith(id)
      );
      const sum = (side) =>
        matches.reduce((result, [, amounts]) => result + cents(amounts[side]), 0) /
        100;

      // Neue Einrichtungen fehlen in älteren Haushalten.
      return matches.length > 0 ? [[id, [sum(0), sum(1)]]] : [];
    })
  );
}

/*
 * "documents" enthält Jahr und Seiten jedes Haushalts, aufsteigend sortiert.
 * "entries" sind die geprüften Jahreswerte aus budget.json.
 */
export function buildFacilities(documents, entries) {
  const latest = documents.at(-1);
  const convert = (sections, year, kind) => {
    const entry = entries.find(
      (value) => value.year === year && value.kind === kind
    );

    checkAreas(sections, entry.operating, `${year} (${kind})`);

    return { year, kind, values: toValues(sections) };
  };

  return {
    facilities: FACILITIES.map(([id, name]) => ({ id, name })),
    entries: [
      ...documents.flatMap(({ year, pages }) => {
        const [draft, plan, result] = readSections(
          pages,
          /Ansatz \d{4}.*Ergebnis \d{4}/
        );

        return [
          convert(result, year - 2, "result"),
          convert(plan, year - 1, "plan"),
          convert(draft, year, "draft")
        ];
      }),
      ...readSections(latest.pages, /Finanzplanungsjahr \d{4}/).map(
        (sections, index) =>
          convert(sections, latest.year + index + 1, "forecast")
      )
    ]
  };
}
