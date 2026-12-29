import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mergeCouncilMeetings } from "./update-meetings.mjs";

/*
 * Erzeugt data/agendas/<Datum>.json aus dem "Gesamten Sitzungspaket" (PDF) des
 * Ratsinformationssystems. Übernommen werden nur die öffentliche
 * Tagesordnung und der Text öffentlicher Vorlagen, keine Anlagen.
 */
const SOURCE_PREFIX = "https://ratsinfo.rothenburg.de/";
const PROPOSAL_START = /^(\S+vorlage) (\S+) zum TOP ([\d.]+?)\.? \(exportiert/;
const ATTACHMENT_START = /^Anlage \d+ zum TOP /;
const PAGE_FOOTER = /^\S+vorlage \S+ vom [\d.]+ Seite \d+$/;
const REFERENCE = /\s+([A-Z]{2}-\d+\/\d{4})$/;
const PARAGRAPH_GAP = 20;
const REMOVED_ADDRESS = "[Anschrift im Original]";

/* Zeilen und Absätze */

// Setzt Zeilen zusammen und löst Silbentrennungen auf. "isBroken" steht für
// eine Trennung, deren Strich im ausgelesenen Text fehlt.
export function joinLines(first, second, isBroken = false) {
  if (isBroken && /\p{L}$/u.test(first) && /^\p{Ll}/u.test(second)) {
    return first + second;
  }

  if (/[\p{L}\d]-$/u.test(first)) {
    if (/^(und|oder|bzw\.|sowie)(\s|$)/.test(second)) {
      return `${first} ${second}`;
    }

    // "Kfz-" + "Kosten" und "öffentlich-" + "rechtlich" behalten den Strich.
    if (/^\p{Ll}/u.test(second) && !/öffentlich-$/.test(first)) {
      return first.slice(0, -1) + second;
    }

    return first + second;
  }

  return `${first} ${second}`;
}

function toParagraphs(lines) {
  const paragraphs = [];
  let previous = null;

  for (const line of lines) {
    const isNewPage = previous && previous.page !== line.page;
    const gap = previous ? previous.y - line.y : 0;
    const startsParagraph =
      !previous ||
      /^- /.test(line.text) ||
      /^\p{Lu}[\p{L}-]+: /u.test(line.text) ||
      /^\d+\. .+:$/.test(previous.text) ||
      (isNewPage
        ? /[.:!?“]$/.test(previous.text)
        : gap > PARAGRAPH_GAP);

    if (startsParagraph) {
      paragraphs.push(line.text);
    } else {
      paragraphs.push(
        joinLines(paragraphs.pop(), line.text, previous.isBroken)
      );
    }

    previous = line;
  }

  return paragraphs.map((text) => text.replace(/^- /, "– "));
}

function toText(lines) {
  return lines
    .reduce(
      (result, { text }, index) =>
        joinLines(result, text, lines[index - 1]?.isBroken),
      ""
    )
    .trim();
}

/* Tagesordnung und Vorlagen */

function germanDate(value) {
  const match = value?.match(/(\d{2})\.(\d{2})\.(\d{4})/);

  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

function fieldValue(lines, label) {
  return lines
    .find(({ text }) => text.startsWith(label))
    ?.text.slice(label.length)
    .trim();
}

function parseItems(lines) {
  const start = lines.findIndex(({ text }) =>
    /^(I\. )?Öffentliche Sitzung$/.test(text)
  );

  if (start === -1) {
    throw new Error("Der öffentliche Teil der Tagesordnung fehlt.");
  }

  const items = [];

  for (const line of lines.slice(start + 1)) {
    const match = line.text.match(/^(\d+(?:\.\d+)*)\.\s+(.+)$/);

    if (match) {
      const reference = match[2].match(REFERENCE)?.[1] ?? null;

      items.push({
        x: line.x,
        number: match[1],
        title: match[2].replace(REFERENCE, ""),
        reference,
        isBroken: line.isBroken
      });
    } else if (items.length > 0 && line.x > items.at(-1).x + 10) {
      const item = items.at(-1);
      item.title = joinLines(item.title, line.text, item.isBroken);
      item.isBroken = line.isBroken;
    } else {
      // Unterschrift oder nichtöffentlicher Teil: ab hier nichts übernehmen.
      break;
    }
  }

  return items.map(({ number, title, reference }) => ({
    number,
    title,
    reference
  }));
}

function parseProposal(lines) {
  const [, kind, reference, number] = lines[0].text.match(PROPOSAL_START);
  const isPublic = lines.some(({ text }) =>
    /^Drucksache:.*- öffentlich -$/.test(text)
  );

  if (!isPublic) {
    return null;
  }

  const indexOf = (pattern) =>
    lines.findIndex(({ text }) => pattern.test(text));
  const headings = [
    ["attachments", indexOf(/^Anlagen:$/)],
    ["background", indexOf(/^Sachverhalt:$/)],
    ["costs", indexOf(/^Finanzielle Auswirkungen:$/)],
    ["decision", indexOf(/^Beschlussvorschlag:$/)]
  ].filter(([, index]) => index !== -1);

  const section = (name) => {
    const position = headings.findIndex(([key]) => key === name);

    if (position === -1) {
      return [];
    }

    return toParagraphs(
      lines.slice(
        headings[position][1] + 1,
        headings[position + 1]?.[1] ?? lines.length
      )
    );
  };

  const department = toText(
    lines.slice(indexOf(/^AL\/SG:/), indexOf(/^(\p{Lu} ){5,}/u))
      .map((line) => ({
        text: line.text
          .replace(/^AL\/SG:\s*/, "")
          .replace(/\s*Rothenburg, den.*$/, "")
      }))
  ).replace(/^([IVX]+\/\d+|[A-Z]{2,4}) /, "");

  // Der Titel steht zwischen Beratungsfolge und Anlagen.
  const titleStart = lines.findIndex(
    ({ text }, index) =>
      index > indexOf(/^Beratungsfolge/) &&
      !/\d{2}\.\d{2}\.\d{4}( |$)/.test(text)
  );

  return {
    number,
    reference,
    title: toText(lines.slice(titleStart, headings[0][1])),
    proposal: {
      kind,
      department,
      background: section("background"),
      costs: section("costs"),
      decision: section("decision")
    }
  };
}

/*
 * Ohne sourceUrl gilt der Link, der für das Datum in councilMeetings
 * (data/council-meetings.json) steht.
 */
export function parseAgenda(pages, sourceUrl, councilMeetings = []) {
  const cover = [];
  const proposalLines = [];
  let current = cover;

  pages.forEach((lines, page) => {
    const isStart = PROPOSAL_START.test(lines[0]?.text ?? "");

    if (isStart) {
      current = [];
      proposalLines.push(current);
    } else if (lines.some(({ text }) => ATTACHMENT_START.test(text))) {
      current = null;
    }

    current?.push(
      ...lines
        .filter(({ text }) => !PAGE_FOOTER.test(text))
        .map((line) => ({ ...line, page }))
    );
  });

  const committee = fieldValue(cover, "Gremium:") ?? "";
  const date = germanDate(fieldValue(cover, "Sitzungsdatum:"));
  const time = fieldValue(cover, "Sitzungsbeginn:")?.match(/\d{2}:\d{2}/)?.[0];

  if (!/Stadtrat/.test(committee) || !date || !time) {
    throw new Error("Keine Bekanntmachung einer Stadtratssitzung gefunden.");
  }

  const url =
    sourceUrl ??
    councilMeetings.find((meeting) => meeting.date === date)?.agendaUrl;

  if (!url?.startsWith(SOURCE_PREFIX)) {
    throw new Error(
      `Sitzung vom ${date}: Bitte --source-url angeben, ` +
      `beginnend mit ${SOURCE_PREFIX}`
    );
  }

  const proposals = proposalLines.map(parseProposal).filter(Boolean);
  const items = parseItems(cover).map((item) => {
    const match = proposals.find(
      ({ number, reference }) =>
        number === item.number && reference === item.reference
    );

    return {
      ...item,
      title: match?.title || item.title,
      proposal: match?.proposal ?? null
    };
  });

  return {
    meeting: {
      date,
      time,
      location: fieldValue(cover, "Sitzungsort:") ?? ""
    },
    exportedAt: germanDate(cover[0].text) ?? date,
    sourceUrl: url,
    items
  };
}

/* PDF lesen */

const withoutSpaces = (text) => text.replace(/\s+/g, "");

/*
 * getTextContent() verschluckt bedingte Trennstriche (U+00AD). In den
 * Zeichenbefehlen stehen sie noch: Gesammelt wird der Text direkt davor.
 */
function findSoftHyphens({ fnArray, argsArray }, showText) {
  const breaks = [];
  let text = "";

  fnArray.forEach((operation, index) => {
    if (operation !== showText) {
      return;
    }

    for (const { unicode = "" } of argsArray[index][0]) {
      if (unicode === "\u00ad") {
        breaks.push(withoutSpaces(text).slice(-15));
      }

      text += unicode;
    }
  });

  return breaks;
}

// Rechts neben einem getrennten Titel kann noch die Vorlagennummer stehen.
function isBrokenRow(parts, breaks) {
  return parts.some((_, index) => {
    const text = withoutSpaces(
      parts
        .slice(0, index + 1)
        .map((part) => part.text)
        .join("")
    );

    return breaks.some((ending) => text.endsWith(ending));
  });
}

function toLines(items, breaks) {
  const rows = [];

  for (const item of items) {
    if (!item.str.trim()) {
      continue;
    }

    const [x, y] = item.transform.slice(4);
    let row = rows.find((candidate) => Math.abs(candidate.y - y) < 3);

    if (!row) {
      row = { y, parts: [] };
      rows.push(row);
    }

    row.parts.push({ x, end: x + item.width, text: item.str });
  }

  return rows
    .sort((first, second) => second.y - first.y)
    .map(({ y, parts }) => {
      parts.sort((first, second) => first.x - second.x);

      const text = parts.reduce(
        (result, part, index) =>
          result +
          (index > 0 && part.x - parts[index - 1].end > 1 ? " " : "") +
          part.text,
        ""
      );

      return {
        x: parts[0].x,
        y,
        text: text.replace(/\s+/g, " ").trim(),
        isBroken: isBrokenRow(parts, breaks)
      };
    });
}

export async function readPages(path, lastPage = Infinity) {
  const { getDocument, OPS } = await import(
    "pdfjs-dist/legacy/build/pdf.mjs"
  );
  const task = getDocument({
    data: new Uint8Array(await readFile(path)),
    verbosity: 0
  });
  const document = await task.promise;
  const pages = [];
  const count = Math.min(document.numPages, lastPage);

  for (let number = 1; number <= count; number += 1) {
    const page = await document.getPage(number);
    const { items } = await page.getTextContent();
    const operators = await page.getOperatorList();
    pages.push(toLines(items, findSoftHyphens(operators, OPS.showText)));
    page.cleanup();
  }

  await task.destroy();

  return pages;
}

function optionValues(args, optionName) {
  return args.flatMap((value, index) =>
    value === optionName && args[index + 1] ? [args[index + 1]] : []
  );
}

async function importAgenda(args = process.argv.slice(2)) {
  const [pdfPath] = args;

  if (!pdfPath || pdfPath.startsWith("--")) {
    throw new Error(
      "Aufruf: npm run import:agenda -- <PDF> [--source-url <Adresse>] " +
      '[--remove-address "<Anschrift>"]'
    );
  }

  const dataPath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../data"
  );
  const historyPath = resolve(dataPath, "council-meetings.json");
  const history = JSON.parse(await readFile(historyPath, "utf8"));
  const agenda = parseAgenda(
    await readPages(resolve(pdfPath)),
    optionValues(args, "--source-url")[0],
    history
  );
  let json = JSON.stringify(agenda, null, 2);

  for (const address of optionValues(args, "--remove-address")) {
    if (!json.includes(address)) {
      throw new Error(`Anschrift nicht gefunden: ${address}`);
    }

    json = json.replaceAll(address, REMOVED_ADDRESS);
  }

  const agendasPath = resolve(dataPath, "agendas");
  const outputPath = resolve(agendasPath, `${agenda.meeting.date}.json`);
  await writeFile(outputPath, `${json}\n`, "utf8");

  // Sitzungen, die älter sind als der Kalender der Stadt, fehlen dort.
  const { date } = agenda.meeting;

  if (
    date < new Date().toISOString().slice(0, 10) &&
    !history.some((meeting) => meeting.date === date)
  ) {
    const meetings = mergeCouncilMeetings(history, [
      { date, title: "Stadtrat", agendaUrl: agenda.sourceUrl }
    ]);
    await writeFile(
      historyPath,
      `${JSON.stringify(meetings, null, 2)}\n`,
      "utf8"
    );
  }

  // Der Browser kann kein Verzeichnis lesen und braucht diese Liste.
  const dates = (await readdir(agendasPath))
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.json$/.test(file))
    .map((file) => file.replace(".json", ""))
    .sort();
  await writeFile(
    resolve(agendasPath, "index.json"),
    `${JSON.stringify(dates, null, 2)}\n`,
    "utf8"
  );

  const count = agenda.items.filter(({ proposal }) => proposal).length;
  console.log(
    `${agenda.items.length} Punkte, davon ${count} mit Vorlage: ${outputPath}`
  );

  for (const [address] of json.matchAll(/[^".;:]{0,40}\b\d{5} \p{Lu}\p{L}+/gu)) {
    console.warn(`Bitte prüfen, mögliche Anschrift: ${address.trim()}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await importAgenda();
}
