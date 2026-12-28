import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const isString = (value) => typeof value === "string";
const isText = (value) => isString(value) && value.trim().length > 0;
const isStringOrNull = (value) => value === null || isString(value);
const isStringList = (value) =>
  Array.isArray(value) && value.every(isString);
const isCount = (value) => Number.isInteger(value) && value > 0;

// Pflichtfelder je Datei mit der jeweils erwarteten Form.
const schemas = {
  people: {
    id: isText,
    name: isText,
    partyId: isStringOrNull,
    photo: isString,
    profileUrl: isString,
    email: isString,
    phone: isString
  },
  factions: {
    id: isText,
    name: isText,
    shortName: isText,
    color: isText,
    textColor: isText,
    informationUrl: isString,
    seats: isCount
  },
  councilSeats: {
    id: isText,
    seat: isText,
    personId: isText,
    factionId: isText,
    office: isString,
    roles: isStringList,
    committees: isStringList
  },
  officials: {
    id: isText,
    seat: isText,
    personId: isStringOrNull,
    shortLabel: isText,
    office: isString,
    type: isText,
    roles: isStringList,
    x: Number.isFinite,
    y: Number.isFinite,
    radius: Number.isFinite
  }
};

const fileNames = {
  people: "people.json",
  factions: "factions.json",
  councilSeats: "council-seats.json",
  officials: "officials.json",
  room: "room.json"
};

const placeholderNames = ["test", "name ergänzen"];

function findDuplicates(values) {
  return [
    ...new Set(
      values.filter((value, index) => values.indexOf(value) !== index)
    )
  ];
}

/**
 * Prüft die von der Anwendung geladenen Daten.
 * Fehler machen die Daten ungültig, Warnungen nennen offene Angaben.
 */
export function validateData(data) {
  const errors = [];
  const warnings = [];

  for (const [key, schema] of Object.entries(schemas)) {
    const file = fileNames[key];

    for (const entry of data[key]) {
      for (const [field, isValid] of Object.entries(schema)) {
        if (!Object.hasOwn(entry, field)) {
          errors.push(`${file}: ${entry.id ?? "?"}: ${field} fehlt`);
        } else if (!isValid(entry[field])) {
          errors.push(
            `${file}: ${entry.id ?? "?"}: ${field} hat einen ungültigen Wert`
          );
        }
      }
    }

    const uniqueFields = Object.hasOwn(schema, "seat")
      ? ["id", "seat"]
      : ["id"];

    for (const field of uniqueFields) {
      const values = data[key].map((entry) => entry[field]);

      for (const value of findDuplicates(values)) {
        errors.push(`${file}: ${field} "${value}" ist mehrfach vergeben`);
      }
    }
  }

  const personIds = new Set(data.people.map(({ id }) => id));
  const factionIds = new Set(data.factions.map(({ id }) => id));

  for (const seat of data.councilSeats) {
    if (!personIds.has(seat.personId)) {
      errors.push(
        `council-seats.json: ${seat.id}: unbekannte personId "${seat.personId}"`
      );
    }

    if (!factionIds.has(seat.factionId)) {
      errors.push(
        `council-seats.json: ${seat.id}: unbekannte factionId "${seat.factionId}"`
      );
    }
  }

  for (const official of data.officials) {
    if (official.personId !== null && !personIds.has(official.personId)) {
      errors.push(
        `officials.json: ${official.id}: unbekannte personId "${official.personId}"`
      );
    }
  }

  for (const area of data.room.factionAreas ?? []) {
    if (!factionIds.has(area.factionId)) {
      errors.push(
        `room.json: ${area.id}: unbekannte factionId "${area.factionId}"`
      );
    }
  }

  for (const faction of data.factions) {
    const assigned = data.councilSeats.filter(
      ({ factionId }) => factionId === faction.id
    ).length;

    if (assigned !== faction.seats) {
      errors.push(
        `factions.json: ${faction.id}: seats ist ${faction.seats}, ` +
        `zugeordnet sind ${assigned} Personen`
      );
    }
  }

  for (const person of data.people) {
    if (
      isString(person.name) &&
      placeholderNames.includes(person.name.trim().toLowerCase())
    ) {
      warnings.push(
        `people.json: ${person.id}: Platzhaltername "${person.name}"`
      );
    }
  }

  return { errors, warnings };
}

export function loadData() {
  return Object.fromEntries(
    Object.entries(fileNames).map(([key, file]) => [
      key,
      JSON.parse(
        readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8")
      )
    ])
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { errors, warnings } = validateData(loadData());

  for (const warning of warnings) {
    console.warn(`Warnung: ${warning}`);
  }

  for (const error of errors) {
    console.error(`Fehler: ${error}`);
  }

  if (errors.length > 0) {
    process.exitCode = 1;
  } else {
    console.log("Alle Daten sind gültig.");
  }
}
