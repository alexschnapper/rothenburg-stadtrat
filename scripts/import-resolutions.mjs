import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { committeeOf, meetingId } from "./committees.mjs";
import { joinSuperscripts, readPages, toParagraphs } from "./import-agenda.mjs";

/*
 * Erzeugt data/resolutions/<Sitzung>.json aus den Beschlusstexten (PDF) des
 * Ratsinformationssystems. Jeder Beschlusstext gehört zu einem Punkt einer
 * bereits eingepflegten Tagesordnung. Ein Punkt kann mehrere Abstimmungen
 * enthalten, jede mit ihrem Wortlaut und Ergebnis.
 */
const RESULT_START = /^Abstimmungsergebnis:\s*/;
const PAGE_FOOTER = /^Beschluss der Sitzung .* Seite \d+$/;
const SIGNATURE = /^(Der|Die) Vorsitzende:?$|^Für die Übereinstimmung /;
// Zeilen, die nach "Abstimmungsergebnis:" noch zum Ergebnis gehören, wenn
// danach der nächste Teil des Beschlusses folgt.
const RESULT_LINE =
  /^(einstimmig|\d+ Ja-Stimme|Antrag (angenommen|abgelehnt)|Abstimmung ohne |Ohne Abstimmung$|keine Gegenstimme)/i;
// Lange Nummern stoßen an die Vorlage: "11.10VL-101/2017", der Punkt rutscht in
// die nächste Zeile.
const TITLE = /^(\d+(?:\.\d+)*)(?:\.|(?=[A-Z]{2}-\d))\s*(?:([A-Z]{2}-\d+\/\d{4}(?: \d+\. Ergänzung)?)\s*)?(.*)$/;

// "22 Ja-Stimme(n), 1 Gegenstimme(n)," ist ein Vordruck.
export function cleanResult(text) {
  return text
    .replace(/(\d+) (Ja-Stimme|Gegenstimme)\(n\)/g, (_, count, word) =>
      `${count} ${word}${count === "1" ? "" : "n"}`
    )
    .replace(/,$/, "")
    .replace(/^einstimmig/, "Einstimmig")
    .trim();
}

function fieldValue(lines, label) {
  return (
    lines
      .find(({ text }) => text.startsWith(label))
      ?.text.slice(label.length)
      .trim() ?? ""
  );
}

// Ohne diese Zeilen bliebe ein umbrochener Satz im Ergebnis zerteilt.
function toResult(lines) {
  return lines
    .reduce((result, { text }) => {
      if (result.length > 0 && /-$/.test(result.at(-1))) {
        result.push(result.pop().slice(0, -1) + text);
      } else if (result.length > 0 && /^\p{Ll}/u.test(text) && !/^(zu \d|keine Gegenstimme)/.test(text)) {
        result.push(`${result.pop()} ${text}`);
      } else {
        result.push(text);
      }

      return result;
    }, [])
    .map(cleanResult)
    .filter(Boolean);
}

/*
 * agendas: eingepflegte Tagesordnungen nach Kürzel. Erst mit dem Titel von dort
 * ist klar, wo der eingerückte Titel aufhört und ein eingerückter Beschluss
 * beginnt.
 */
export function parseResolution(pages, agendas) {
  const lines = pages.flatMap((page, index) =>
    page
      .filter(({ text }) => !PAGE_FOOTER.test(text))
      .map((line) => ({ ...line, page: index }))
  );
  const body = fieldValue(lines, "Gremium:");
  // Bei Ortsterminen heißt es "a) öffentliche Sitzung des …".
  const committee = committeeOf(body.replace(/^(a\) )?öffentliche /, ""));
  const [, day, month, year] =
    fieldValue(lines, "Sitzungsdatum:").match(/(\d{2})\.(\d{2})\.(\d{4})/) ?? [];

  if (!lines.some(({ text }) => /^B ?E ?S ?C ?H ?L ?U ?S ?S/.test(text)) || !year) {
    throw new Error("Das ist kein Beschlusstext.");
  }

  if (!/^(a\) )?öffentliche /.test(body)) {
    throw new Error("Der Beschlusstext stammt nicht aus einer öffentlichen Sitzung.");
  }

  if (!committee) {
    throw new Error(`Unbekanntes Gremium: ${body}`);
  }

  const start = lines.findIndex(({ text }) => /^_{10,}$/.test(text)) + 1;
  const [, number, reference = null, title] = lines[start]?.text.match(TITLE) ?? [];

  if (!start || !number) {
    throw new Error("Der Tagesordnungspunkt fehlt.");
  }

  const id = meetingId(`${year}-${month}-${day}`, committee);

  if (!agendas[id]) {
    throw new Error(`Die Tagesordnung ${id} ist nicht eingepflegt.`);
  }

  const item = findItem(agendas[id].items, { number, reference, title });

  if (!item) {
    throw new Error(`Punkt ${number} passt zu keinem Punkt der Tagesordnung ${id}.`);
  }

  // Weitere Zeilen des Titels sind eingerückt.
  const titleLength = plainText(item.title).length;
  let titleText = plainText(title);
  const left = lines[start].x;
  const end = lines.findIndex(
    ({ text }, index) => index > start && SIGNATURE.test(text)
  );
  let position = start + 1;

  while (
    position < end &&
    (lines[position].x > left + 10 || /^\. /.test(lines[position].text)) &&
    (titleText.length < titleLength - 3 ||
      /\p{L}-$/u.test(lines[position - 1].text))
  ) {
    titleText += plainText(lines[position].text);
    position += 1;
  }

  const votes = [];
  let text = [];

  while (position < end) {
    const line = lines[position];

    position += 1;

    if (!RESULT_START.test(line.text)) {
      text.push(line);
      continue;
    }

    const isLast = !lines
      .slice(position, end)
      .some((other) => RESULT_START.test(other.text));
    const result = [{ ...line, text: line.text.replace(RESULT_START, "") }];

    while (
      position < end &&
      (isLast || RESULT_LINE.test(lines[position].text))
    ) {
      result.push(lines[position]);
      position += 1;
    }

    votes.push({ text, result: toResult(result) });
    text = [];
  }

  if (text.length > 0) {
    votes.push({ text, result: [] });
  }

  const result = {
    id,
    number: item.number,
    votes: votes
      .map((vote) => ({
        text: vote.text.length > 0
          ? toParagraphs(joinSuperscripts(vote.text)).filter(
              (paragraph) => !/^[-–—_ ]+$/.test(paragraph)
            )
          : [],
        result: vote.result
      }))
      // Am Ende steht manchmal noch ein leerer Vordruck.
      .filter((vote) => vote.text.length + vote.result.length > 0)
  };

  // Bei reinen Berichten bleibt der Vordruck leer.
  if (result.votes.length === 0) {
    throw new Error("Der Beschlusstext enthält weder Beschluss noch Ergebnis.");
  }

  return result;
}

const plainText = (value) => value.toLowerCase().replace(/[^\p{L}\d]/gu, "");

/*
 * Die Vorlagennummer ist verlässlicher als die Nummer des Punktes, denn
 * manche Tagesordnung wurde in der Sitzung geändert.
 */
export function findItem(items, { number, reference, title }) {
  if (reference) {
    const matches = items.filter((item) => item.reference === reference);

    // Beschlusstext und Tagesordnung nennen eine Ergänzung nicht immer beide.
    const base = (value) => value?.replace(/ \d+\. Ergänzung$/, "");

    return matches.find((item) => item.number === number) ??
      (matches.length === 1 ? matches[0] : undefined) ??
      items.find(
        (item) =>
          item.number === number && base(item.reference) === base(reference)
      );
  }

  const start = plainText(title).slice(0, 20);

  return items.find(
    (item) => item.number === number && plainText(item.title).startsWith(start)
  );
}

function optionValues(args, optionName) {
  return args.flatMap((value, index) =>
    value === optionName && args[index + 1] ? [args[index + 1]] : []
  );
}

const readJson = async (path, fallback) => {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") {
      return fallback;
    }

    throw error;
  }
};

const byNumber = ([first], [second]) =>
  first.localeCompare(second, "de", { numeric: true });

async function importResolutions(args = process.argv.slice(2)) {
  const firstOption = args.findIndex((value) => value.startsWith("--"));
  const paths = firstOption === -1 ? args : args.slice(0, firstOption);

  if (paths.length === 0) {
    throw new Error(
      "Aufruf: npm run import:resolutions -- <PDF>… " +
      '[--remove-name "<Name>"] [--remove-address "<Anschrift>"]'
    );
  }

  const removals = [
    ...optionValues(args, "--remove-address").map((text) => [text, "[Anschrift im Original]"]),
    ...optionValues(args, "--remove-name").map((text) => [text, "[Name im Original]"])
  ];
  const dataPath = resolve(dirname(fileURLToPath(import.meta.url)), "../data");
  const outputPath = resolve(dataPath, "resolutions");
  const agendaIds = await readJson(resolve(dataPath, "agendas/index.json"), []);
  const agendas = Object.fromEntries(
    await Promise.all(
      agendaIds.map(async (id) => [
        id,
        await readJson(resolve(dataPath, `agendas/${id}.json`), null)
      ])
    )
  );
  const meetings = {};
  let count = 0;

  await mkdir(outputPath, { recursive: true });

  for (const path of paths) {
    const name = path.split("/").at(-1);

    try {
      const { id, number, votes } = parseResolution(
        await readPages(resolve(path)),
        agendas
      );

      meetings[id] ??= await readJson(resolve(outputPath, `${id}.json`), {});
      meetings[id][number] = votes;
      count += 1;
    } catch (error) {
      console.warn(`Übersprungen: ${name}: ${error.message}`);
    }
  }

  const found = new Set();

  for (const [id, items] of Object.entries(meetings)) {
    let json = JSON.stringify(
      Object.fromEntries(Object.entries(items).sort(byNumber)),
      null,
      2
    );

    for (const [text, replacement] of removals) {
      if (json.includes(text)) {
        found.add(text);
        json = json.replaceAll(text, replacement);
      }
    }

    await writeFile(resolve(outputPath, `${id}.json`), `${json}\n`, "utf8");

    for (const [address] of json.matchAll(/[^".;:]{0,40}\b\d{5} \p{Lu}\p{L}+/gu)) {
      console.warn(`Bitte prüfen, mögliche Anschrift: ${id}: ${address.trim()}`);
    }
  }

  for (const [text] of removals) {
    if (!found.has(text)) {
      console.warn(`Nicht gefunden: ${text}`);
    }
  }

  // Der Browser kann kein Verzeichnis lesen und braucht diese Liste.
  const ids = (await readdir(outputPath))
    .filter((file) => file !== "index.json" && file.endsWith(".json"))
    .map((file) => file.replace(".json", ""))
    .sort();
  await writeFile(
    resolve(outputPath, "index.json"),
    `${JSON.stringify(ids, null, 2)}\n`,
    "utf8"
  );
  console.log(`${count} Beschlusstexte in ${Object.keys(meetings).length} Sitzungen übernommen.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await importResolutions();
}
