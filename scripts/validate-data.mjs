import { existsSync, readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { COMMITTEE_IDS, meetingId } from "./committees.mjs";
import { MOTION_OUTCOMES, isBudgetMotion } from "./faction-motions.mjs";
import { MAX_TAGS, TAG_IDS, needsTags } from "./tags.mjs";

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
  committeeMembers: "committee-members.json",
  councilDuties: "council-duties.json",
  municipality: "municipality.json",
  room: "room.json",
  agendaIndex: "agendas/index.json",
  agendaTags: "agenda-tags.json",
  resolutionIndex: "resolutions/index.json",
  factionMotions: "faction-motions.json",
  motionOutcomes: "motion-outcomes.json",
  projectLinks: "project-links.json",
  pastMeetings: "past-meetings.json",
  budget: "budget.json",
  budgetHistory: "budget-history.json",
  investments: "investments.json",
  facilities: "facilities.json",
  projectPlaces: "project-places.json",
  quizTimeline: "quiz-timeline.json",
  news: "news.json"
};

const placeholderNames = ["test", "name ergänzen"];

function findDuplicates(values) {
  return [
    ...new Set(
      values.filter((value, index) => values.indexOf(value) !== index)
    )
  ];
}

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "");

/*
 * Angaben zur Kommune. Kürzel stehen in Dateinamen und Adressen, deshalb nur
 * Kleinbuchstaben. "council" ist fest, weil nur seine Sitzungen als letzte
 * oder nächste zählen.
 */
function validateMunicipality(municipality) {
  const errors = [];
  const isWebAddress = (value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  };

  for (const key of ["name", "officialName"]) {
    if (!isText(municipality[key])) {
      errors.push(`municipality.json: ${key} fehlt`);
    }
  }

  for (const key of ["siteUrl", "councilSystemUrl"]) {
    if (!isWebAddress(municipality[key]) || !municipality[key].endsWith("/")) {
      errors.push(
        `municipality.json: ${key} muss mit https:// beginnen und mit / enden`
      );
    }
  }

  if (
    !isWebAddress(municipality.repositoryUrl) ||
    municipality.repositoryUrl.endsWith("/")
  ) {
    errors.push(
      "municipality.json: repositoryUrl muss mit https:// beginnen und " +
      "darf nicht mit / enden"
    );
  }

  for (const url of [
    municipality.calendarUrl,
    ...Object.values(municipality.budgetDocumentUrls)
  ]) {
    if (!isWebAddress(url)) {
      errors.push(`municipality.json: ungültige Adresse "${url}"`);
    }
  }

  const ids = municipality.committees.map(({ id }) => id);

  if (!ids.includes("council")) {
    errors.push('municipality.json: das Gremium "council" fehlt');
  }

  for (const id of findDuplicates(ids)) {
    errors.push(`municipality.json: Gremium ${id} ist mehrfach vorhanden`);
  }

  for (const { id, words, prefixes } of municipality.committees) {
    if (
      !/^[a-z]+$/.test(id) ||
      !Array.isArray(words) ||
      !Array.isArray(prefixes) ||
      words.length + prefixes.length === 0 ||
      ![...words, ...prefixes].every(isText)
    ) {
      errors.push(`municipality.json: Gremium ${id ?? "?"} ist unvollständig`);
    }
  }

  return errors;
}

function validatePastMeetings(meetings) {
  const errors = [];

  for (const { date, committee, title, agendaUrl, manual } of meetings) {
    if (
      !COMMITTEE_IDS.includes(committee) ||
      !isDate(date) ||
      !isText(title) ||
      !(agendaUrl === null || agendaUrl?.startsWith?.("https://")) ||
      ![undefined, true].includes(manual)
    ) {
      errors.push(`past-meetings.json: ${date ?? "?"} ist unvollständig`);
    }
  }

  for (const date of findDuplicates(
    meetings.map((meeting) => meetingId(meeting.date, meeting.committee))
  )) {
    errors.push(`past-meetings.json: ${date} ist mehrfach vorhanden`);
  }

  return errors;
}

function validateAgendas(agendas, index) {
  const ids = Object.keys(agendas).sort();
  const errors = Object.entries(agendas).flatMap(([id, agenda]) =>
    validateAgenda(`agendas/${id}.json`, id, agenda)
  );

  if (JSON.stringify(ids) !== JSON.stringify(index)) {
    errors.push("agendas/index.json passt nicht zu den Dateien im Ordner");
  }

  return errors;
}

function validateAgendaTags(tags, agendas) {
  const errors = [];

  for (const [id, items] of Object.entries(tags)) {
    const numbers = (agendas[id]?.items ?? []).map((item) => item.number);

    for (const [number, list] of Object.entries(items)) {
      if (!numbers.includes(number)) {
        errors.push(`agenda-tags.json: ${id}: Punkt ${number} gibt es nicht`);
      }

      if (
        !Array.isArray(list) ||
        list.length === 0 ||
        list.length > MAX_TAGS ||
        findDuplicates(list).length > 0 ||
        !list.every((tag) => TAG_IDS.includes(tag))
      ) {
        errors.push(
          `agenda-tags.json: ${id}: Punkt ${number} hat ungültige Schlagwörter`
        );
      }
    }
  }

  for (const [id, { items }] of Object.entries(agendas)) {
    for (const item of items.filter(needsTags)) {
      if (!tags[id]?.[item.number]) {
        errors.push(
          `agenda-tags.json: ${id}: Punkt ${item.number} hat kein Schlagwort`
        );
      }
    }
  }

  return errors;
}

/*
 * Weitere Aufgaben: Beschluss vorhanden, nur Ratsmitglieder, niemand doppelt
 * je Eintrag. Unter "missing" darf kein Beschluss stehen, den es schon gibt.
 */
function validateCouncilDuties(
  { duties, missing },
  { councilMembers, resolutions }
) {
  const errors = [];
  const check = (valid, message) => {
    if (!valid) {
      errors.push(`council-duties.json: ${message}`);
    }
  };
  const members = new Set(councilMembers.map(({ personId }) => personId));
  const ids = duties.map(({ id }) => id);

  check(new Set(ids).size === ids.length, "Kennung ist doppelt");

  for (const { id, name, meeting, item, entries } of duties) {
    check(isText(name), `${id}: Name fehlt`);
    check(
      resolutions[meeting]?.[item],
      `${id}: Beschluss zu Punkt ${item} vom ${meeting} gibt es nicht`
    );
    check(entries.length > 0, `${id}: niemand eingetragen`);

    for (const { personId, deputies } of entries) {
      const all = [personId, ...deputies];

      check(new Set(all).size === all.length, `${id}: Person ist doppelt`);

      for (const person of all) {
        check(members.has(person), `${id}: "${person}" ist nicht im Stadtrat`);
      }
    }
  }

  for (const { name, meeting, item } of missing) {
    check(
      !resolutions[meeting]?.[item],
      `${name}: Beschluss vom ${meeting} ist da, bitte die Namen eintragen`
    );
  }

  return errors;
}

// Nennt der Titel einen Fraktionsantrag, darf der Eintrag nicht fehlen.
const MOTION_TITLE = /Antr(ag|äge)\b.*Fraktion/;

/*
 * Besetzung der Ausschüsse: Quelle vorhanden, jede Person im Stadtrat und nur
 * einmal je Ausschuss, Vertretungen aus der eigenen Fraktion.
 */
function validateCommitteeMembers(
  { term, meeting, item, chairItem, composition, committees },
  { councilMembers, municipality, resolutions }
) {
  const errors = [];
  const check = (valid, message) => {
    if (!valid) {
      errors.push(`committee-members.json: ${message}`);
    }
  };
  const factionOf = (id) =>
    councilMembers.find(({ personId }) => personId === id)?.factionId;
  const { women, men } = composition ?? {};

  check(isText(term), "Wahlperiode fehlt");
  check(
    women + men === councilMembers.length,
    "Frauen und Männer ergeben nicht die Zahl der Mitglieder"
  );

  for (const number of [item, chairItem]) {
    check(
      resolutions[meeting]?.[number],
      `Beschluss zu Punkt ${number} vom ${meeting} gibt es nicht`
    );
  }

  for (const { id, name, members, deputies, chair, deputyChair } of committees) {
    const all = [...members, ...Object.values(deputies).flat()];

    check(
      municipality.committees.some((committee) => committee.id === id),
      `unbekanntes Gremium "${id}"`
    );
    check(isText(name), `${id}: Name fehlt`);
    check(new Set(all).size === all.length, `${id}: Person ist doppelt`);

    for (const person of all) {
      check(factionOf(person), `${id}: "${person}" ist nicht im Stadtrat`);
    }

    for (const [faction, people] of Object.entries(deputies)) {
      check(
        people.every((person) => factionOf(person) === faction),
        `${id}: Vertretung gehört nicht zur Fraktion ${faction}`
      );
    }

    for (const person of [chair, deputyChair].filter(Boolean)) {
      check(members.includes(person), `${id}: Vorsitz ist kein Mitglied`);
    }
  }

  return errors;
}

// Alle Seiten zeigen die Fraktionen in der Reihenfolge der Datei: größte
// zuerst, bei gleich vielen Sitzen nach dem Alphabet.
function validateFactionOrder(factions, councilMembers) {
  const seats = (faction) =>
    councilMembers.filter(({ factionId }) => factionId === faction.id).length;
  const expected = [...factions].sort(
    (first, second) =>
      seats(second) - seats(first) ||
      first.shortName.localeCompare(second.shortName, "de")
  );

  return expected.some((faction, index) => faction !== factions[index])
    ? [
        "factions.json: Reihenfolge nach Sitzen erwartet: " +
          expected.map(({ id }) => id).join(", ")
      ]
    : [];
}

// Ein Titel darf sein Datum nicht verraten und nicht in mehreren Jahren stehen.
function validateQuizTimeline(entries, agendas) {
  const errors = [];
  const yearsByTitle = new Map();

  for (const [id, { items }] of Object.entries(agendas)) {
    for (const { title } of items) {
      yearsByTitle.set(title, [
        ...(yearsByTitle.get(title) ?? []),
        id.slice(0, 4)
      ]);
    }
  }

  for (const { meeting, item, title } of entries) {
    const check = (isValid, message) => {
      if (!isValid) {
        errors.push(`quiz-timeline.json: ${meeting}: Punkt ${item} ${message}`);
      }
    };

    check(
      agendas[meeting]?.items.some(
        (entry) => entry.number === item && entry.title === title
      ),
      "gibt es mit diesem Titel nicht"
    );
    check(!/\b(19|20)\d\d\b/.test(title), "nennt eine Jahreszahl");
    check(
      new Set(yearsByTitle.get(title)).size <= 1,
      "stand in mehreren Jahren auf der Tagesordnung"
    );
  }

  for (const title of findDuplicates(entries.map((entry) => entry.title))) {
    errors.push(`quiz-timeline.json: ${title} ist mehrfach vorhanden`);
  }

  return errors;
}

function validateFactionMotions(motions, agendas, factions) {
  const errors = [];
  const factionIds = factions.map(({ id }) => id);

  for (const [id, items] of Object.entries(motions)) {
    const numbers = (agendas[id]?.items ?? []).map((item) => item.number);

    for (const [number, list] of Object.entries(items)) {
      if (!numbers.includes(number)) {
        errors.push(`faction-motions.json: ${id}: Punkt ${number} gibt es nicht`);
      }

      if (
        !Array.isArray(list) ||
        list.length === 0 ||
        findDuplicates(list).length > 0 ||
        !list.every((factionId) => factionIds.includes(factionId))
      ) {
        errors.push(
          `faction-motions.json: ${id}: Punkt ${number} hat ungültige Fraktionen`
        );
      }
    }
  }

  for (const [id, { items }] of Object.entries(agendas)) {
    for (const { number, title } of items) {
      if (MOTION_TITLE.test(title) && !motions[id]?.[number]) {
        errors.push(
          `faction-motions.json: ${id}: Punkt ${number} nennt einen Antrag, ` +
          "aber keine Fraktion ist eingetragen"
        );
      }
    }
  }

  return errors;
}

/*
 * Ausgang der Anträge: nur mit Beschlusstext, und dann für jedes einzelne
 * Thema. Haushaltsberatungen fassen mehrere Anträge zusammen und haben keinen.
 */
function validateMotionOutcomes(outcomes, motions, agendas, resolutions) {
  const errors = [];
  const file = "motion-outcomes.json";

  for (const [id, items] of Object.entries(outcomes)) {
    for (const [number, { outcome, note }] of Object.entries(items)) {
      const name = `${file}: ${id}: Punkt ${number}`;

      if (!motions[id]?.[number]) {
        errors.push(`${name} steht nicht in faction-motions.json`);
      }

      if (!resolutions[id]?.[number]) {
        errors.push(`${name} hat keinen Beschlusstext`);
      }

      if (!Object.hasOwn(MOTION_OUTCOMES, outcome) || !isText(note)) {
        errors.push(`${name} braucht einen gültigen Ausgang und eine Erklärung`);
      }
    }
  }

  for (const [id, items] of Object.entries(motions)) {
    for (const number of Object.keys(items)) {
      const item = agendas[id]?.items.find((entry) => entry.number === number);

      if (
        item &&
        !isBudgetMotion(item.title) &&
        resolutions[id]?.[number] &&
        !outcomes[id]?.[number]
      ) {
        errors.push(
          `${file}: ${id}: Punkt ${number} hat einen Beschlusstext, aber keinen Ausgang`
        );
      }
    }
  }

  return errors;
}

// Einnahmen und Ausgaben beider Teilhaushalte mit je zehn Aufgabenbereichen
function validateBudgetParts(file, name, entry) {
  const errors = [];
  const cents = (value) => Math.round(value * 100);

  for (const part of ["operating", "capital"]) {
    for (const side of ["income", "expenses"]) {
      const { total, areas } = entry[part]?.[side] ?? {};

      if (
        !Number.isFinite(total) ||
        !Array.isArray(areas) ||
        areas.length !== 10 ||
        !areas.every(Number.isFinite)
      ) {
        errors.push(`${file}: ${name}: ${part}.${side} ist unvollständig`);
      } else if (
        areas.reduce((sum, value) => sum + cents(value), 0) !== cents(total)
      ) {
        errors.push(`${file}: ${name}: ${part}.${side}: Summe stimmt nicht`);
      }
    }
  }

  return errors;
}

// Ältere Haushalte: jede Zahl braucht eine Sitzung als Quelle.
function validateBudgetHistory({ years, plans, yearEnds }, agendas, budget) {
  const file = "budget-history.json";
  const errors = [];
  const isAmount = (value) => Number.isFinite(value) && value >= 0;

  years.forEach((entry, index) => {
    const {
      year,
      plan,
      result,
      debt,
      reserves,
      figures,
      areas,
      tradeTaxRate,
      adopted,
      changes
    } = entry;
    const known = Object.values(figures).filter(Boolean);
    // Noch nicht eingepflegte Jahre haben null statt Zahlen.
    const amounts = [
      ...(plan ? [plan.operating, plan.capital, plan.loans, tradeTaxRate] : []),
      ...(result ? [result.operating, result.capital] : []),
      ...[debt, reserves, ...known.flatMap((figure) => [figure.plan, figure.result])]
        .filter((value) => value !== null)
    ];

    if (index > 0 && year !== years[index - 1].year + 1) {
      errors.push(`${file}: ${year}: Jahre sind nicht lückenlos sortiert`);
    }

    if (budget.entries.some((current) => current.year === year)) {
      errors.push(`${file}: ${year} steht schon in budget.json`);
    }

    if (Boolean(plan) !== Boolean(adopted)) {
      errors.push(`${file}: ${year}: Plan und Verabschiedung gehören zusammen`);
    }

    if (!amounts.every(isAmount)) {
      errors.push(`${file}: ${year}: ungültiger Betrag`);
    }

    if (!known.every(({ meeting, page }) => isDate(meeting) && page > 0)) {
      errors.push(`${file}: ${year}: Kennzahl ohne Sitzung oder Seite`);
    }

    if (areas) {
      errors.push(...validateBudgetParts(file, `${year} (areas)`, areas));

      if (!isDate(areas.meeting) || !(areas.page > 0)) {
        errors.push(`${file}: ${year}: Aufgabenbereiche ohne Sitzung oder Seite`);
      }

      if (
        ["operating", "capital"].some(
          (part) => areas[part]?.expenses?.total !== result?.[part]
        )
      ) {
        errors.push(`${file}: ${year}: Aufgabenbereiche passen nicht zum Ergebnis`);
      }
    }

    for (const { meeting, item } of [adopted, ...changes, result].filter(Boolean)) {
      if (!agendas[meeting]?.items.some(({ number }) => number === item)) {
        errors.push(`${file}: ${year}: ${meeting}, Punkt ${item} gibt es nicht`);
      }
    }
  });

  for (const plan of plans) {
    const name = `${plan.year} (${plan.kind})`;

    errors.push(...validateBudgetParts(file, name, plan));

    if (
      plan.kind !== "plan" ||
      !["tradeTax", "stateGrants", "districtLevy", "personnel"].every((id) =>
        isAmount(plan.figures?.[id])
      ) ||
      !isDate(plan.source?.meeting) ||
      !(plan.source.pages?.length > 0)
    ) {
      errors.push(`${file}: ${name}: Eckwerte oder Quelle unvollständig`);
    }
  }

  for (const { year, debt, reserves, residents } of yearEnds) {
    if (
      ![debt, reserves].every(isAmount) ||
      !(residents === null || residents > 0) ||
      [...years, ...budget.yearEnds].some((entry) => entry.year === year)
    ) {
      errors.push(`${file}: Jahresende ${year} ist ungültig oder doppelt`);
    }
  }

  return errors;
}

// Haushaltsstellen des Vermögenshaushalts, zum Beispiel "1.2110.9400"
const BUDGET_ITEM = /(?<![\d.])1\s?\.\s?(\d{4})\s?[./]\s?\d{4}(?!\d)/g;

function validateProjectLinks({ projects, items }, agendas, { documents }) {
  const file = "project-links.json";
  const errors = [];
  const first = documents[0].year;
  const newest = documents.at(-1).year;
  // Die Jahresseiten zeigen Ergebnisse aus dem Haushalt zwei Jahre später.
  const namesOf = (year) =>
    Object.fromEntries(
      (
        documents.find(
          (document) => document.year === Math.min(Number(year) + 2, newest)
        )?.projects ?? []
      ).map(({ id, name }) => [id, name])
    );

  for (const [year, names] of Object.entries(projects)) {
    const known = year >= first && year <= newest ? namesOf(year) : {};

    for (const [id, name] of Object.entries(names)) {
      if (known[id] !== name) {
        errors.push(`${file}: Vorhaben ${id} heißt im Haushalt ${year} anders`);
      }
    }
  }

  for (const [meeting, entries] of Object.entries(items)) {
    for (const [number, budgets] of Object.entries(entries)) {
      if (!agendas[meeting]?.items.some((item) => item.number === number)) {
        errors.push(`${file}: ${meeting}: Punkt ${number} gibt es nicht`);
      }

      for (const [year, ids] of Object.entries(budgets)) {
        if (ids.length === 0 || !ids.every((id) => projects[year]?.[id])) {
          errors.push(
            `${file}: ${meeting}: Punkt ${number} hat unbekannte Vorhaben`
          );
        }
      }
    }
  }

  // Ein leerer Eintrag heißt: geprüft, gehört zu keinem Vorhaben.
  for (const [meeting, agenda] of Object.entries(agendas)) {
    const year = Number(meeting.slice(0, 4));

    if (year < first || year > newest) {
      continue;
    }

    const names = namesOf(year);

    for (const { number, proposal } of agenda.items) {
      const text = [
        ...(proposal?.costs ?? []),
        ...(proposal?.background ?? []),
        ...(proposal?.decision ?? [])
      ].join(" ");
      const isNamed = [...text.matchAll(BUDGET_ITEM)].some(([, id]) => names[id]);

      if (isNamed && !items[meeting]?.[number]) {
        errors.push(
          `${file}: ${meeting}: Punkt ${number} nennt die Haushaltsstelle ` +
          "eines Vorhabens, ist aber nicht zugeordnet"
        );
      }
    }
  }

  return errors;
}

function validateResolutions(resolutions, index, agendas) {
  const errors = [];

  if (JSON.stringify(Object.keys(resolutions).sort()) !== JSON.stringify(index)) {
    errors.push("resolutions/index.json passt nicht zu den Dateien im Ordner");
  }

  for (const [id, items] of Object.entries(resolutions)) {
    const numbers = (agendas[id]?.items ?? []).map((item) => item.number);

    for (const [number, votes] of Object.entries(items)) {
      if (!numbers.includes(number)) {
        errors.push(`resolutions/${id}.json: Punkt ${number} gibt es nicht`);
      }

      if (
        !Array.isArray(votes) ||
        votes.length === 0 ||
        !votes.every(
          (vote) =>
            isStringList(vote?.text) &&
            isStringList(vote.result) &&
            vote.text.length + vote.result.length > 0
        )
      ) {
        errors.push(`resolutions/${id}.json: Punkt ${number} ist unvollständig`);
      }
    }
  }

  return errors;
}

function validateAgenda(file, id, { meeting, exportedAt, sourceUrl, items }) {
  const errors = [];
  const check = (isValid, message) => {
    if (!isValid) {
      errors.push(`${file}: ${message}`);
    }
  };

  check(
    isDate(meeting?.date) &&
      COMMITTEE_IDS.includes(meeting.committee) &&
      meetingId(meeting.date, meeting.committee) === id,
    "Datum oder Gremium passt nicht zum Dateinamen"
  );
  check(/^\d{2}:\d{2}$/.test(meeting?.time ?? ""), "meeting.time ist ungültig");
  check(isString(meeting?.location), "meeting.location ist ungültig");
  check(isDate(exportedAt), "exportedAt ist ungültig");
  check(
    sourceUrl === null ||
      (isString(sourceUrl) && sourceUrl.startsWith("https://")),
    "sourceUrl ist ungültig"
  );

  if (!Array.isArray(items) || items.length === 0) {
    return [...errors, `${file}: enthält keine Tagesordnungspunkte`];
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
    errors.push(`${file}: Punkt ${number} ist mehrfach vorhanden`);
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

    errors.push(...validateBudgetParts("budget.json", name, entry));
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

// Umgriff der Stadt mit ihren Ortsteilen: Süden, Westen, Norden, Osten
const CITY_BOUNDS = [49.3, 10.05, 49.45, 10.27];

function validateProjectPlaces({ places, projects }, { documents }) {
  const errors = [];
  const check = (isValid, message) => {
    if (!isValid) {
      errors.push(`project-places.json: ${message}`);
    }
  };
  const [south, west, north, east] = CITY_BOUNDS;
  const ids = places.map(({ id }) => id);
  const used = new Set();

  for (const id of findDuplicates(ids)) {
    check(false, `${id} ist mehrfach vorhanden`);
  }

  for (const { id, name, lat, lon, note, osm, search, icon } of places) {
    check(
      [undefined, "book", "music", "gate", "crane", "bridge", "cemetery"].includes(icon),
      `${id}: Piktogramm gibt es nicht`
    );
    check(search === undefined || isText(search), `${id}: Suchwort ist leer`);
    check(isText(id) && isText(name) && isString(note), `${id} ist unvollständig`);
    // Noch nicht ermittelte Orte haben weder Koordinaten noch Quelle.
    check(
      lat === null
        ? lon === null && osm?.length === 0
        : lat > south && lat < north && lon > west && lon < east,
      `${id}: Koordinaten liegen nicht in Rothenburg`
    );
    check(
      Array.isArray(osm) &&
        (lat === null || osm.length > 0) &&
        osm.every((source) => /^(node|way|relation)\/\d+$/.test(source)),
      `${id}: Quelle in OpenStreetMap fehlt`
    );
  }

  for (const [year, assignments] of Object.entries(projects)) {
    const document = documents.find((entry) => entry.year === Number(year));

    check(document, `Haushalt ${year} fehlt`);

    for (const [projectId, placeIds] of Object.entries(assignments)) {
      check(
        document?.projects.some(({ id }) => id === projectId),
        `${year}: Vorhaben ${projectId} gibt es nicht`
      );
      check(
        Array.isArray(placeIds) &&
          placeIds.length > 0 &&
          placeIds.every((id) => ids.includes(id)),
        `${year}: ${projectId}: unbekannter Ort`
      );

      for (const id of placeIds ?? []) {
        used.add(id);
      }
    }
  }

  for (const id of ids) {
    check(used.has(id), `${id} gehört zu keinem Vorhaben`);
  }

  return errors;
}

const NEWS_AREAS = ["sessions", "budget", "council", "seatmap", "website"];

// Neuigkeiten: das Neueste zuerst, jeder Link führt zu einer Seite hier.
function validateNews(news, agendas) {
  const errors = [];

  news.forEach(({ date, area, title, text, href }, index) => {
    const check = (valid, message) => {
      if (!valid) {
        errors.push(`news.json: "${title}": ${message}`);
      }
    };
    const [, page, meeting, target] =
      /^([\w/-]+\.html)(?:\?sitzung=([\w-]+))?(?:#([\w-]+))?$/.exec(href ?? "") ?? [];
    const file = page && new URL(`../${page}`, import.meta.url);

    check(isDate(date), "Datum ist ungültig");
    check(index === 0 || date <= news[index - 1].date, "steht nicht nach Datum sortiert");
    check(NEWS_AREAS.includes(area), `unbekannter Bereich "${area}"`);
    check(isText(title) && isText(text), "Titel oder Text fehlt");
    check(file && existsSync(file), `Seite "${href}" gibt es nicht`);
    check(!meeting || agendas[meeting], `Sitzung ${meeting} gibt es nicht`);
    check(
      !target || (file && existsSync(file) &&
        readFileSync(file, "utf8").includes(`id="${target}"`)),
      `Abschnitt "${target}" gibt es nicht`
    );
  });

  return errors;
}

/**
 * Prüft die von der Anwendung geladenen Daten.
 * Fehler machen die Daten ungültig, Warnungen nennen offene Angaben.
 */
export function validateData(data) {
  const errors = [
    ...validateAgendas(data.agendas, data.agendaIndex),
    ...validateAgendaTags(data.agendaTags, data.agendas),
    ...validateResolutions(data.resolutions, data.resolutionIndex, data.agendas),
    ...validateFactionMotions(data.factionMotions, data.agendas, data.factions),
    ...validateMotionOutcomes(
      data.motionOutcomes,
      data.factionMotions,
      data.agendas,
      data.resolutions
    ),
    ...validateBudgetHistory(data.budgetHistory, data.agendas, data.budget),
    ...validateQuizTimeline(data.quizTimeline, data.agendas),
    ...validateProjectLinks(data.projectLinks, data.agendas, data.investments),
    ...validateMunicipality(data.municipality),
    ...validatePastMeetings(data.pastMeetings),
    ...validateBudget(data.budget),
    ...validateInvestments(data.investments, data.budget),
    ...validateFacilities(data.facilities, data.budget),
    ...validateProjectPlaces(data.projectPlaces, data.investments),
    ...validateNews(data.news, data.agendas)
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

  errors.push(...validateFactionOrder(data.factions, data.councilMembers));
  errors.push(...validateCommitteeMembers(data.committeeMembers, data));
  errors.push(...validateCouncilDuties(data.councilDuties, data));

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
  const read = (file) =>
    JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"));
  // Alle Dateien eines Ordners, nach Sitzung.
  const readFolder = (folder) =>
    Object.fromEntries(
      readdirSync(new URL(`../data/${folder}`, import.meta.url))
        .filter((file) => file.endsWith(".json") && file !== "index.json")
        .map((file) => [file.replace(".json", ""), read(`${folder}/${file}`)])
    );

  return {
    ...Object.fromEntries(
      Object.entries(fileNames).map(([key, file]) => [key, read(file)])
    ),
    agendas: readFolder("agendas"),
    resolutions: readFolder("resolutions")
  };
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
