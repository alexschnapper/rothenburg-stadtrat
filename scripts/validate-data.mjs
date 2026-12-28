import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const isString = (value) => typeof value === "string";
const isText = (value) => isString(value) && value.trim().length > 0;
const isStringOrNull = (value) => value === null || isString(value);
const isStringList = (value) =>
  Array.isArray(value) && value.every(isString);
const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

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
    informationUrl: isString
  },
  councilMembers: {
    id: isText,
    personId: isText,
    factionId: isStringOrNull,
    office: isString,
    roles: isStringList,
    committees: isStringList,
    sortOrder: isPositiveInteger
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
  councilMembers: "council-members.json",
  officials: "officials.json",
  room: "room.json",
  agenda: "agenda.json",
  budget: "budget.json",
  investments: "investments.json",
  facilities: "facilities.json"
};

const placeholderNames = ["test", "name ergänzen"];

function findDuplicates(values) {
  return [
    ...new Set(
      values.filter((value, index) => values.indexOf(value) !== index)
    )
  ];
}

function validateAgenda({ meeting, exportedAt, sourceUrl, items }) {
  const errors = [];
  const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "");
  const check = (isValid, message) => {
    if (!isValid) {
      errors.push(`agenda.json: ${message}`);
    }
  };

  check(isDate(meeting?.date), "meeting.date ist ungültig");
  check(/^\d{2}:\d{2}$/.test(meeting?.time ?? ""), "meeting.time ist ungültig");
  check(isString(meeting?.location), "meeting.location ist ungültig");
  check(isDate(exportedAt), "exportedAt ist ungültig");
  check(
    isString(sourceUrl) && sourceUrl.startsWith("https://"),
    "sourceUrl ist ungültig"
  );

  if (!Array.isArray(items) || items.length === 0) {
    return [...errors, "agenda.json: enthält keine Tagesordnungspunkte"];
  }

  for (const { number, title, reference, proposal } of items) {
    check(
      /^\d+(\.\d+)*$/.test(number ?? "") && isText(title),
      `${number ?? "?"}: Nummer oder Titel fehlt`
    );
    check(
      proposal === null ||
        (isText(reference) &&
          isText(proposal?.kind) &&
          isString(proposal.department) &&
          ["background", "costs", "decision"].every((field) =>
            isStringList(proposal[field])
          )),
      `${number ?? "?"}: Vorlage ist unvollständig`
    );
  }

  for (const number of findDuplicates(items.map((item) => item.number))) {
    errors.push(`agenda.json: Punkt ${number} ist mehrfach vorhanden`);
  }

  return errors;
}

function validateBudget({
  year,
  status,
  asOf,
  sourceUrl,
  documents,
  keyFigures,
  yearEnds,
  entries
}) {
  const errors = [];
  const check = (isValid, message) => {
    if (!isValid) {
      errors.push(`budget.json: ${message}`);
    }
  };
  const cents = (value) => Math.round(value * 100);

  // Die Seite nennt den Haushalt "Entwurf". Ein beschlossener braucht
  // andere Texte, bevor hier ein weiterer Status erlaubt wird.
  check(status === "draft", "status ist ungültig");
  check(/^\d{4}-\d{2}-\d{2}$/.test(asOf ?? ""), "asOf ist ungültig");
  check(
    isString(sourceUrl) && sourceUrl.startsWith("https://"),
    "sourceUrl ist ungültig"
  );

  if (![documents, keyFigures, yearEnds, entries].every(Array.isArray)) {
    return [
      ...errors,
      "budget.json: documents, keyFigures, yearEnds oder entries fehlt"
    ];
  }

  for (const document of documents) {
    check(
      [
        document.year,
        document.page,
        document.financePage,
        document.personnelPage
      ].every(isPositiveInteger) &&
        (document.url === null || document.url?.startsWith("https://")),
      `Dokument ${document.year ?? "?"} ist unvollständig`
    );
  }

  for (const yearEnd of yearEnds) {
    check(
      [
        yearEnd.year,
        yearEnd.reserves,
        yearEnd.debt,
        yearEnd.residents,
        yearEnd.debtPerResident
      ].every(Number.isFinite),
      `Jahresende ${yearEnd.year ?? "?"} ist unvollständig`
    );
  }

  check(
    entries.some((entry) => entry.year === year && entry.kind === "draft"),
    `Entwurf ${year} fehlt`
  );

  for (const { id, page, previous, current } of keyFigures) {
    check(
      isText(id) && isPositiveInteger(page) &&
        [previous, current].every(Number.isFinite),
      `Eckwert ${id ?? "?"} ist unvollständig`
    );
  }

  for (const entry of entries) {
    const name = `${entry.year} (${entry.kind})`;

    check(
      isPositiveInteger(entry.year) &&
        ["result", "plan", "draft", "forecast"].includes(entry.kind),
      `${name}: Jahr oder Art ist ungültig`
    );
    check(
      entry.kind === "forecast" ||
        ["tradeTax", "stateGrants", "districtLevy", "personnel"].every((id) =>
          Number.isFinite(entry.figures?.[id])
        ),
      `${name}: Eckwerte sind unvollständig`
    );

    for (const part of ["operating", "capital"]) {
      for (const side of ["income", "expenses"]) {
        const { total, areas } = entry[part]?.[side] ?? {};
        const isComplete =
          Number.isFinite(total) &&
          Array.isArray(areas) &&
          areas.length === 10 &&
          areas.every(Number.isFinite);

        check(isComplete, `${name}: ${part}.${side} ist unvollständig`);

        if (isComplete) {
          const sum = areas.reduce((result, value) => result + cents(value), 0);
          check(
            sum === cents(total),
            `${name}: ${part}.${side}: Summe stimmt nicht`
          );
        }
      }
    }
  }

  for (const name of findDuplicates(
    entries.map(({ year: entryYear, kind }) => `${entryYear} (${kind})`)
  )) {
    errors.push(`budget.json: ${name} ist mehrfach vorhanden`);
  }

  return errors;
}

function validateFacilities({ facilities, entries }, budget) {
  const errors = [];
  const check = (isValid, message) => {
    if (!isValid) {
      errors.push(`facilities.json: ${message}`);
    }
  };
  const keys = (list) =>
    (list ?? []).map(({ year, kind }) => `${year} ${kind}`).sort().join();
  const ids = new Set((facilities ?? []).map(({ id }) => id));

  check(
    ids.size > 0 && ids.size === facilities.length &&
      facilities.every(({ id, name }) => isText(id) && isText(name)),
    "Einrichtungen sind unvollständig oder doppelt"
  );
  check(
    keys(entries) === keys(budget.entries),
    "Jahreswerte passen nicht zu budget.json"
  );

  for (const { year, kind, values } of entries ?? []) {
    check(
      Object.entries(values).every(
        ([id, amounts]) =>
          ids.has(id) && amounts.length === 2 && amounts.every(Number.isFinite)
      ),
      `${year} (${kind}) ist unvollständig`
    );
  }

  return errors;
}

function validateInvestments({ documents }, budget) {
  const errors = [];
  const check = (isValid, message) => {
    if (!isValid) {
      errors.push(`investments.json: ${message}`);
    }
  };
  const isAmounts = (value) =>
    Array.isArray(value) && value.length === 6 && value.every(Number.isFinite);
  const years = (list) => (list ?? []).map(({ year }) => year).join();

  check(
    years(documents) === years(budget.documents),
    "Haushaltsjahre passen nicht zu budget.json"
  );

  for (const [index, { year, projects }] of (documents ?? []).entries()) {
    for (const { id, name, page, spending, grants, items } of projects) {
      const label = `${year}: ${id ?? "?"}`;

      check(
        isText(id) && isText(name) && isPositiveInteger(page) &&
          isAmounts(spending) && isAmounts(grants),
        `${label} ist unvollständig`
      );

      if (index < documents.length - 1) {
        continue;
      }

      // Nur der jüngste Haushalt enthält Einzelposten.
      const isComplete =
        Array.isArray(items) &&
        items.every(
          (item) =>
            ["spending", "grant"].includes(item.type) &&
            isText(item.label) &&
            isAmounts(item.amounts)
        );
      check(isComplete, `${label}: Posten sind unvollständig`);

      if (isComplete && isAmounts(spending)) {
        check(
          spending.every(
            (amount, column) =>
              amount ===
              items
                .filter(({ type }) => type === "spending")
                .reduce((sum, item) => sum + item.amounts[column], 0)
          ),
          `${label}: Summe der Posten stimmt nicht`
        );
      }
    }

    for (const id of findDuplicates(projects.map((project) => project.id))) {
      errors.push(`investments.json: ${year}: ${id} ist mehrfach vorhanden`);
    }
  }

  return errors;
}

/**
 * Prüft die von der Anwendung geladenen Daten.
 * Fehler machen die Daten ungültig, Warnungen nennen offene Angaben.
 */
export function validateData(data) {
  const errors = [
    ...validateAgenda(data.agenda),
    ...validateBudget(data.budget),
    ...validateInvestments(data.investments, data.budget),
    ...validateFacilities(data.facilities, data.budget)
  ];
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

  const officialPersonIds = new Set(
    data.officials.map(({ personId }) => personId)
  );

  for (const member of data.councilMembers) {
    if (!personIds.has(member.personId)) {
      errors.push(
        `council-members.json: ${member.id}: unbekannte personId "${member.personId}"`
      );
    }

    // Ohne Fraktion ist eine Person nur über einen Funktionsplatz sichtbar.
    if (member.factionId === null) {
      if (!officialPersonIds.has(member.personId)) {
        errors.push(
          `council-members.json: ${member.id}: ohne Fraktion und ` +
          "ohne Platz in officials.json"
        );
      }
    } else if (!factionIds.has(member.factionId)) {
      errors.push(
        `council-members.json: ${member.id}: unbekannte factionId "${member.factionId}"`
      );
    }
  }

  for (const personId of findDuplicates(
    data.councilMembers.map((member) => member.personId)
  )) {
    errors.push(
      `council-members.json: personId "${personId}" ist mehrfach zugeordnet`
    );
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

  const visibleFactionIds = new Set(
    (data.room.factionAreas ?? []).map(({ factionId }) => factionId)
  );

  for (const faction of data.factions) {
    const members = data.councilMembers.filter(
      ({ factionId }) => factionId === faction.id
    );

    if (members.length === 0) {
      errors.push(`factions.json: ${faction.id}: hat keine Mitglieder`);
    }

    if (!visibleFactionIds.has(faction.id)) {
      errors.push(`room.json: Bereich für Fraktion ${faction.id} fehlt`);
    }

    for (const sortOrder of findDuplicates(
      members.map((member) => member.sortOrder)
    )) {
      errors.push(
        `council-members.json: ${faction.id}: sortOrder ${sortOrder} ` +
        "ist mehrfach vergeben"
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
