import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildFacilities } from "./budget-facilities.mjs";
import { parseInvestments } from "./budget-investments.mjs";
import { writeBudgetPages } from "./generate-budget-pages.mjs";
import { readPages } from "./import-agenda.mjs";

/*
 * Erzeugt data/budget.json aus den Haushaltsplänen der Stadt (PDF). Jeder
 * Plan enthält das Ergebnis des Vorvorjahres, den Ansatz des Vorjahres und
 * den neuen Ansatz. Der jüngste liefert zusätzlich Finanzplan, Eckwerte und
 * die Stände am Jahresende. data/investments.json enthält die Vorhaben aus
 * dem Investitionsprogramm, data/facilities.json die Einrichtungen. Danach entstehen die Jahresseiten neu.
 */
const SOURCE_PREFIX = "https://ratsinfo.rothenburg.de/";
const AREA_COUNT = 10;
// Direkte Adressen der PDFs, soweit bekannt.
const DOCUMENT_URLS = {
  2027: "https://ratsinfo.rothenburg.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZarB1sNAtwJYAnZh7juZPaxo8hUJ0xhQyFCYgiP081ee/Haushaltsentwurf_2027.pdf"
};
const AMOUNT = /(?<![\w.,])\d{1,3}(?:\.\d{3})*(?:,\d\d)?-?(?![\w.,])/g;

/* Zahlen und Tabellen */

// Negative Beträge tragen das Minuszeichen in den Tabellen hinten.
export function parseAmounts(text) {
  return (text.match(AMOUNT) ?? []).map((value) => {
    const number = Number(
      value.replace("-", "").replaceAll(".", "").replace(",", ".")
    );

    return value.endsWith("-") ? -number : number;
  });
}

const cents = (value) => Math.round(value * 100);

function toBudget(rows, total, column) {
  const pick = (offset) => ({
    total: total[column + offset],
    areas: rows.map((row) => row[column + offset])
  });
  const budget = { income: pick(0), expenses: pick(1) };

  for (const { total: expected, areas } of Object.values(budget)) {
    const sum = areas.reduce((result, value) => result + cents(value), 0);

    if (sum !== cents(expected)) {
      throw new Error(`Summe ${expected} passt nicht zu den Einzelplänen.`);
    }
  }

  return budget;
}

// Eine Seite enthält drei Spaltenpaare für beide Teilhaushalte.
function parseTable(lines) {
  const tables = [];
  let rows = [];

  for (const { text } of lines) {
    const area = text.match(/^│\s*(\d) (\p{Lu}.*)/u);
    const amounts = parseAmounts(area?.[2] ?? text);

    if (area && amounts.length === 6) {
      if (Number(area[1]) !== rows.length) {
        throw new Error(`Einzelplan ${rows.length} fehlt.`);
      }

      rows.push(amounts);
    } else if (/Summe (Verwaltungs|Vermögens)haushalt/.test(text)) {
      if (rows.length !== AREA_COUNT || amounts.length !== 6) {
        throw new Error("Die Übersicht der Einzelpläne ist unvollständig.");
      }

      tables.push({ rows, total: amounts });
      rows = [];
    }
  }

  if (tables.length !== 2) {
    throw new Error("Verwaltungs- oder Vermögenshaushalt fehlt.");
  }

  return [0, 2, 4].map((column) => ({
    operating: toBudget(tables[0].rows, tables[0].total, column),
    capital: toBudget(tables[1].rows, tables[1].total, column)
  }));
}

/* Dokumente */

export function parsePlan(pages) {
  const contains = (lines, pattern) =>
    lines.some(({ text }) => pattern.test(text));
  const index = pages.findIndex(
    (lines) =>
      contains(lines, /Gesamtplan \d{4}/) &&
      contains(lines, /Ansatz \d{4}.*Ergebnis \d{4}/) &&
      contains(lines, /Stadt Rothenburg ob der Tauber/)
  );

  if (index === -1) {
    throw new Error("Keine Übersicht der Einzelpläne gefunden.");
  }

  const text = pages[index].map((line) => line.text).join("\n");
  const [year, previous, result] = text
    .match(/Ansatz (\d{4}).*Ansatz (\d{4}).*Ergebnis (\d{4})/)
    .slice(1)
    .map(Number);
  const created = text.match(/erstellt am (\d{2})\.(\d{2})\.(\d{4})/);

  if (previous !== year - 1 || result !== year - 2 || !created) {
    throw new Error(`Haushalt ${year}: unerwarteter Aufbau.`);
  }

  const [draft, plan, actual] = parseTable(pages[index]);

  return {
    year,
    createdAt: `${created[3]}-${created[2]}-${created[1]}`,
    page: index + 1,
    draft,
    plan,
    result: actual,
    forecast: () => parseTable(pages[index + 1])
  };
}

/*
 * Eckwerte je Jahr aus den Tabellen, die in allen Dokumenten gleich sind.
 * Ein einzelner Strich steht dort für "kein Betrag".
 */
export function parseFigures(pages) {
  const findRow = (pattern) => {
    for (const [index, lines] of pages.entries()) {
      const line = lines.find(({ text }) => pattern.test(text));

      if (line) {
        return { page: index + 1, text: line.text.replace(pattern, " ") };
      }
    }

    throw new Error(`Zeile nicht gefunden: ${pattern}`);
  };
  const values = { result: {}, plan: {}, draft: {} };
  const add = (id, [result, plan, draft]) => {
    Object.assign(values.result, { [id]: result });
    Object.assign(values.plan, { [id]: plan });
    Object.assign(values.draft, { [id]: draft });
  };
  const rows = {
    tradeTax: findRow(/^│\s*0030 Gewerbesteuer(?= )/),
    stateGrants: findRow(/^│\s*0410 Schlüsselzuweisungen vom Land(?= )/),
    districtLevy: findRow(/^│\s*8321 Kreisumlage(?= )/)
  };

  for (const [id, { text }] of Object.entries(rows)) {
    // Ergebnis, zwei Ansätze und drei Jahre Finanzplanung
    const amounts = parseAmounts(text.replace(/ -(?= )/g, " 0"));

    if (amounts.length !== 6) {
      throw new Error(`Eckwert ${id} ist unvollständig: ${text}`);
    }

    add(id, amounts);
  }

  // Hier stehen neuer Ansatz, alter Ansatz und Ergebnis mit Prozentwerten.
  const personnel = findRow(/^│\s*4?\s*Personalausgaben(?= [\d.,]+ [+-]?[\d.,]+ %)/);
  const amounts = parseAmounts(
    personnel.text.replace(/[+-]?[\d.,]+ %/g, "")
  );

  if (amounts.length !== 3) {
    throw new Error(`Personalausgaben unvollständig: ${personnel.text}`);
  }

  add("personnel", amounts.reverse());

  return {
    values,
    financePage: rows.tradeTax.page,
    personnelPage: personnel.page
  };
}

// Rücklage und Schulden zum 31.12. aus dem Vorbericht des jüngsten Haushalts.
export function parseYearEnds(pages) {
  const years = {};

  for (const { text } of pages.flat()) {
    const reserves = text.match(/^(20\d\d) (\d{1,3}(?:\.\d{3})+)$/);
    const debt = text.match(
      /^(20\d\d) ([\d.]+,\d\d) ([\d.]+) ([\d.]+,\d\d)$/
    );

    if (reserves) {
      years[reserves[1]] = {
        ...years[reserves[1]],
        reserves: parseAmounts(reserves[2])[0]
      };
    } else if (debt) {
      years[debt[1]] = {
        ...years[debt[1]],
        debt: parseAmounts(debt[2])[0],
        residents: parseAmounts(debt[3])[0],
        debtPerResident: parseAmounts(debt[4])[0]
      };
    }
  }

  return Object.entries(years).map(([year, values]) => {
    if (Object.keys(values).length !== 4) {
      throw new Error(`Stand am Jahresende ${year} ist unvollständig.`);
    }

    return { year: Number(year), ...values };
  });
}

/*
 * Eckwerte aus dem Vorbericht: Vorjahr (Plan) und Haushaltsjahr. Die
 * Seitenzahl steht dabei, damit sich jeder Wert nachschlagen lässt.
 */
export function parseKeyFigures(pages, year) {
  const find = (id, pattern, pick) => {
    for (const [index, lines] of pages.entries()) {
      const line = lines.find(({ text }) => pattern.test(text));

      if (line) {
        return { page: index + 1, value: pick(parseAmounts(
          line.text.replace(pattern, "")
        )) };
      }
    }

    throw new Error(`Eckwert ${id} fehlt im Vorbericht.`);
  };
  // Spalten: Ergebnis, Plan Vorjahr, Plan Haushaltsjahr, Abweichung
  const fromRow = (id, pattern) => {
    const { page, value } = find(id, pattern, (amounts) => amounts);

    if (value.length < 3) {
      throw new Error(`Eckwert ${id} ist unvollständig.`);
    }

    return { id, page, previous: value[1], current: value[2] };
  };
  const fromYears = (id, pattern, pick) => {
    const [previous, current] = [year - 1, year].map((value) =>
      find(id, pattern(value), pick)
    );

    return {
      id,
      page: current.page,
      previous: previous.value,
      current: current.value
    };
  };

  return [
    fromRow("tradeTax", /^0030 - Gewerbesteuer (?=\d)/),
    fromRow("stateGrants", /^0410 - Schlüsselzuweisungen vom Land (?=\d)/),
    fromRow("districtLevy", /^Kreisumlage (?=\d)/),
    fromRow("personnel", /^Personalausgaben \(HGr 4\) (?=\d)/),
    // "2027 1.636.090": Jahr und genau ein Betrag mit Cent-freier Angabe
    fromYears(
      "reserves",
      (value) => new RegExp(`^${value} (?=\\d{1,3}(\\.\\d{3})+$)`),
      ([amount]) => amount
    ),
    // "2027 22.838.611,00 11.331 2.015,59": Schulden, Einwohner, je Kopf
    fromYears(
      "debtPerResident",
      (value) => new RegExp(`^${value} (?=[\\d.]+,\\d\\d [\\d.]+ [\\d.]+,\\d\\d$)`),
      (amounts) => amounts[2]
    )
  ];
}

export function buildBudget(documents, sourceUrl) {
  if (!sourceUrl?.startsWith(SOURCE_PREFIX)) {
    throw new Error(`--source-url muss mit ${SOURCE_PREFIX} beginnen.`);
  }

  const plans = documents
    .map((pages) => ({
      ...parsePlan(pages),
      figures: parseFigures(pages),
      pages
    }))
    .sort((first, second) => first.year - second.year);

  plans.forEach(({ year }, index) => {
    if (year !== plans[0].year + index) {
      throw new Error("Die Haushaltsjahre müssen lückenlos und einmalig sein.");
    }
  });

  const latest = plans.at(-1);
  const entry = (year, kind, values) => ({ year, kind, ...values });
  const entries = (kind, offset) =>
    plans.map((plan) =>
      entry(plan.year - offset, kind, {
        ...plan[kind],
        figures: plan.figures.values[kind]
      })
    );

  return {
    year: latest.year,
    status: "draft",
    asOf: latest.createdAt,
    sourceUrl,
    documents: plans.map(({ year, createdAt, page, figures }) => ({
      year,
      createdAt,
      page,
      financePage: figures.financePage,
      personnelPage: figures.personnelPage,
      url: DOCUMENT_URLS[year] ?? null
    })),
    keyFigures: parseKeyFigures(latest.pages, latest.year),
    // Nur im Vorbericht, der am Anfang des Dokuments steht.
    yearEnds: parseYearEnds(latest.pages.slice(0, latest.page - 1)),
    entries: [
      ...entries("result", 2),
      ...entries("plan", 1),
      ...entries("draft", 0),
      ...latest
        .forecast()
        .map((values, index) =>
          entry(latest.year + index + 1, "forecast", values)
        )
    ]
  };
}

const sortDocuments = (documents) =>
  documents
    .map((pages) => ({ year: parsePlan(pages).year, pages }))
    .sort((first, second) => first.year - second.year);

// Nur der jüngste Haushalt enthält die Einzelposten der Vorhaben.
export function buildInvestments(plans) {
  return {
    documents: plans.map(({ year, pages }) => ({
      year,
      projects: parseInvestments(pages, year, year === plans.at(-1).year)
    }))
  };
}

async function writeData(name, data) {
  const path = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../data",
    name
  );
  // Zahlenreihen bleiben in einer Zeile, damit Änderungen lesbar sind.
  const json = JSON.stringify(data, null, 2).replace(
    /\[\s+(-?[\d.]+(?:,\s+-?[\d.]+)*)\s+\]/g,
    (_, values) => `[${values.replace(/\s+/g, " ")}]`
  );

  await writeFile(path, `${json}\n`, "utf8");

  return path;
}

async function importBudget(args = process.argv.slice(2)) {
  const position = args.indexOf("--source-url");
  const paths = position === -1 ? args : args.slice(0, position);

  if (paths.length === 0 || position === -1) {
    throw new Error(
      "Aufruf: npm run import:budget -- <PDF> [<PDF> …] --source-url <Adresse>"
    );
  }

  const documents = [];

  for (const path of paths) {
    documents.push(await readPages(resolve(path)));
  }

  const budget = buildBudget(documents, args[position + 1]);
  const outputPath = await writeData("budget.json", budget);
  const plans = sortDocuments(documents);
  await writeData("investments.json", buildInvestments(plans));
  await writeData("facilities.json", buildFacilities(plans, budget.entries));
  await writeBudgetPages(budget);

  console.log(
    `Haushalt ${budget.year} mit ${budget.entries.length} Jahreswerten: ${outputPath}`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await importBudget();
}
