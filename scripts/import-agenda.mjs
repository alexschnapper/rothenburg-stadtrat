import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { committeeOf, meetingId } from "./committees.mjs";
import { municipality } from "./municipality.mjs";
import { mergePastMeetings } from "./update-meetings.mjs";

/*
 * Erzeugt data/agendas/<Datum>.json aus dem "Gesamten Sitzungspaket" (PDF) des
 * Ratsinformationssystems. Übernommen werden nur die öffentliche
 * Tagesordnung und der Text öffentlicher Vorlagen, keine Anlagen.
 */
const SOURCE_PREFIX = municipality.councilSystemUrl;
// Ältere Pakete schreiben "aktualisiert" statt "exportiert".
// Auch Seltenes wie "Dringlichkeitsentscheidung", nur Anlagen nicht.
const PROPOSAL_START =
  /^(?!Anlage )(\S+) (\S+(?: \d+\. Ergänzung)?) zum TOP ([\d.]+?)\.? \((?:exportiert|aktualisiert)/;
const ATTACHMENT_START = /^Anlage \d+ zum TOP /;
const PAGE_FOOTER = /^\S+ [A-Z]{2}-\d+\/\d{4}(?: \d+\. Ergänzung)? vom [\d.]+ Seite \d+$/;
const REFERENCE = /\s+([A-Z]{2}-\d+\/\d{4}(?: \d+\.)?)$/;
const PARAGRAPH_GAP = 20;
const REMOVED_ADDRESS = "[Anschrift im Original]";
const REMOVED_NAME = "[Name im Original]";
const REMOVED_TABLE = "[Tabelle im Original]";
const EMPTY_FORM = "[Leere Felder im Original]";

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

// "2. OG" und "1. Stellvertreter" am Zeilenanfang sind keine Listenpunkte.
const ORDINAL =
  /^\d+\. (OG|UG|Obergeschoss|Stock|Stellvertreter|Bürgermeister|Fortschreibung|Änderung|Ergänzung|Beratung|Lesung|Nachtrag|Bauabschnitt|BA|Halbjahr|Quartal|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b/;

/*
 * Erkennt Zeilen, mit denen ein nummerierter Punkt beginnt ("1.", "2)",
 * "a)"). Eine Zahl zählt nur in der richtigen Reihenfolge, sonst würde ein
 * umbrochenes Datum als Punkt gelten.
 */
function createListDetector() {
  const last = {};

  return (text) => {
    const [, marker, sign] = text.match(/^(\d{1,2}|[a-z])([.)]) \S/) ?? [];

    if (!marker || ORDINAL.test(text)) {
      return false;
    }

    const isNumber = /\d/.test(marker);
    const value = isNumber ? Number(marker) : marker.charCodeAt(0) - 96;
    const kind = (isNumber ? "1" : "a") + sign;

    if (value !== 1 && value !== last[kind] + 1) {
      return false;
    }

    last[kind] = value;

    return true;
  };
}

// Danach geht der Satz weiter, auch wenn die Zeile früh endet.
const OPEN_ENDING =
  / (der|die|das|den|dem|des|und|oder|von|vom|für|mit|im|in|zu|zum|zur|am|an|auf|bei|durch|Herrn?|Frau|Dr\.|Fa\.|Nr\.|Abs\.|Art\.|ca\.)$/;

// Hätte das nächste Wort noch in die Zeile gepasst, ist der Umbruch gewollt.
function endsEarly(previous, line, right) {
  const [word] = line.text.split(" ");
  const letterWidth = (line.end - line.x) / line.text.length;

  return (
    /^[\p{Lu}\d„]/u.test(word) &&
    !OPEN_ENDING.test(previous.text) &&
    previous.end + (word.length + 3) * letterWidth * 1.2 < right
  );
}

/*
 * Setzt Zeilen zu Absätzen zusammen. Ein Block reicht bis zum nächsten
 * Abstand und enthält oft mehrere Absätze, etwa die Punkte einer Liste.
 * Tabellen sind nur am ganzen Block zu erkennen, nicht an einer Zeile.
 */
export function toParagraphs(rawLines) {
  const blocks = [];
  const startsListItem = createListDetector();
  // Aufzählungszeichen aus Symbolschriften zeigt der Browser als Kästchen.
  const lines = rawLines.map((line) => ({
    ...line,
    text: line.text
      .replace(/^([•·\uE000-\uF8FF] ?|o (?=\p{L})|-(?=\p{Lu}\p{Ll}))/u, "- ")
      .replace(/ ?[\uE000-\uF8FF]/gu, "")
  }));
  const right = Math.max(...lines.map(({ end = 0 }) => end));
  let previous = null;

  for (const line of lines) {
    const isNewPage = previous && previous.page !== line.page;
    const gap = previous ? previous.y - line.y : 0;
    const isListItem = startsListItem(line.text);
    const startsBlock =
      !previous ||
      /^- /.test(line.text) ||
      /^\p{Lu}[\p{L}-]+: /u.test(line.text) ||
      /^\d+\. .+:$/.test(previous.text) ||
      (isNewPage
        ? /[.:!?“]$/.test(previous.text)
        : gap > PARAGRAPH_GAP);

    if (startsBlock) {
      blocks.push([line.text]);
    } else if (isListItem || endsEarly(previous, line, right)) {
      blocks.at(-1).push(line.text);
    } else {
      const block = blocks.at(-1);

      block.push(joinLines(block.pop(), line.text, previous.isBroken));
    }

    previous = line;
  }

  return replaceTables(
    blocks.flatMap((block) =>
      isTable(block.join(" ")) ? [REMOVED_TABLE] : block
    )
  )
    .map((text) =>
      // Trennlinien unter Tabellen hängen sonst am Absatz davor.
      text.replace(/^- /, "– ").replace(/(\S) _{10,}/g, "$1")
    );
}

// Drei Zahlen oder Währungen hintereinander stammen aus Spalten.
function isTable(text) {
  return (
    /(^| )([+-]?\d[\d.,]*\d|\d)( ([+-]?\d[\d.,]*\d|\d)){2}( |$)/.test(text) ||
    /(^| )(€|EUR)( (€|EUR)){2}( |$)/.test(text)
  );
}

/*
 * Tabellen verlieren beim Auslesen ihre Spalten. Statt durcheinander
 * geratener Zahlen steht dort ein Hinweis.
 */
export function replaceTables(paragraphs) {
  // Zeilen wie "SPD-Fraktion ………… …………" sind Vordrucke ohne Inhalt.
  const isEmptyForm = (text) =>
    /…[.…]{2,}/.test(text) &&
    text.replace(/-Fraktion|Stellvertreter|[^\p{L}]/gu, "").length <= 12;

  return paragraphs
    .map((text) =>
      isTable(text) ? REMOVED_TABLE : isEmptyForm(text) ? EMPTY_FORM : text
    )
    .filter(
      (text, index, all) =>
        ![REMOVED_TABLE, EMPTY_FORM].includes(text) || all[index - 1] !== text
    );
}

// Die hochgestellte Zahl von "m²" steht als eigene Zeile über dem Text.
export function joinSuperscripts(lines) {
  return lines.flatMap((line, index) => {
    if (/^[23]$/.test(line.text) && / m(?= |$)/.test(lines[index + 1]?.text)) {
      return [];
    }

    const above = lines[index - 1]?.text;

    return /^[23]$/.test(above)
      ? [{ ...line, text: line.text.replace(/(\d) m(?= |$)/, `$1 m${above === "2" ? "²" : "³"}`) }]
      : [line];
  });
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
    // Bei "1.1.1.Umwandlung" fehlt manchmal der Abstand. Bei "11.10Umbau"
    // rutscht der Punkt an den Anfang der nächsten Zeile.
    const match = line.text.match(
      /^(?:(\d+)\.\s+|(\d+(?:\.\d+)+)(?:\.\s*|(?=\p{Lu})))(\S.*)$/u
    );
    const isShifted = /^\. \S/.test(line.text);
    // Eingerückt gehört "1." oder ein Datum zum Titel davor, außer es ist
    // ein Unterpunkt wie "1.1" nach "1".
    const isIndented = items.length > 0 && line.x > items[0].x + 10;
    const isSubitem =
      match?.[2]?.split(".")[0] === items.at(-1)?.number.split(".")[0];

    if (match && (!isIndented || isSubitem)) {
      const reference = match[3].match(REFERENCE)?.[1] ?? null;

      items.push({
        x: line.x,
        number: match[1] ?? match[2],
        title: match[3].replace(REFERENCE, ""),
        reference,
        isBroken: line.isBroken
      });
    } else if (
      items.length > 0 &&
      (isShifted || line.x > items.at(-1).x + 10)
    ) {
      const item = items.at(-1);
      let text = line.text.replace(/^\. /, "");

      // "VL-119/2011 1." und "Ergänzung" stehen in der rechten Spalte
      // untereinander.
      if (/ \d+\.$/.test(item.reference ?? "") && /(^| )Ergänzung$/.test(text)) {
        item.reference += " Ergänzung";
        text = text.replace(/ ?Ergänzung$/, "");
      }

      // Bei langen Titeln steht der ganze Zusatz erst in einer Folgezeile.
      const supplement = text.match(/(?:^| )(\d+\. Ergänzung)$/);

      if (supplement && /\/\d{4}$/.test(item.reference ?? "")) {
        item.reference += ` ${supplement[1]}`;
        text = text.slice(0, supplement.index);
      }

      if (text) {
        item.title = joinLines(item.title, text, item.isBroken);
      }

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

/*
 * Der Titel steht unter der Beratungsfolge, deren Gremien auch mehrere Zeilen
 * füllen. Er beginnt wie in der Bekanntmachung.
 */
function findTitleStart(lines, agendaTitle) {
  const table = lines.findIndex(({ text }) => /^Beratungsfolge/.test(text));
  const start = withoutSpaces(agendaTitle ?? "").slice(0, 12);
  const index = lines.findIndex(
    ({ text }, position) =>
      position > table && start && withoutSpaces(text).startsWith(start)
  );

  return index !== -1
    ? index
    : lines.findIndex(
        ({ text }, position) =>
          position > table &&
          !/^\p{Lu}\S*(rat|ausschuss|ausschusses|senat)( .*)? \d{2}\.\d{2}\.\d{4}( |$)/u.test(text)
      );
}

function parseProposal(lines, agendaItems) {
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
    ["attachments", indexOf(/^Anlagen:/)],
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
      joinSuperscripts(
        lines.slice(
          headings[position][1] + 1,
          headings[position + 1]?.[1] ?? lines.length
        )
      )
    ).filter((text) => !/^[-–—_ ]+$/.test(text));
  };

  const department = toText(
    lines.slice(indexOf(/^AL\/SG:/), indexOf(/^(\p{Lu} ){5,}/u))
      .map((line) => ({
        text: line.text
          .replace(/^AL\/SG:\s*/, "")
          .replace(/\s*Rothenburg, den.*$/, "")
      }))
  ).replace(/^([IVX]+\/\d+|[A-Z]{2,4}) /, "");

  const titleStart = findTitleStart(
    lines,
    (
      agendaItems.find((item) => item.reference === reference) ??
      agendaItems.find((item) => item.number === number)
    )?.title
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
 * Ohne sourceUrl gilt der Link, der für das Datum in pastMeetings
 * (data/past-meetings.json) steht.
 */
export function parseAgenda(pages, sourceUrl, pastMeetings = []) {
  const cover = [];
  const proposalLines = [];
  let current = cover;

  pages.forEach((lines, page) => {
    const isStart = PROPOSAL_START.test(lines[0]?.text ?? "");

    if (isStart) {
      current = [];
      proposalLines.push(current);
    } else if (
      lines.some(({ text }) => ATTACHMENT_START.test(text)) ||
      // Bei gedrehten oder eingescannten Anlagen fehlt die Kopfzeile. Weitere
      // Seiten einer Vorlage enden dagegen immer mit "… Seite 2".
      (current !== cover &&
        !lines.some(({ text }) => PAGE_FOOTER.test(text)))
    ) {
      current = null;
    }

    current?.push(
      ...lines
        .filter(({ text }) => !PAGE_FOOTER.test(text))
        .map((line) => ({ ...line, page }))
    );
  });

  // Nennt die erste Zeile nur eine Ortsbesichtigung, steht das Gremium in der
  // Zeile "b) Sitzung des …".
  const committee =
    committeeOf(fieldValue(cover, "Gremium:") ?? "") ??
    committeeOf(fieldValue(cover, "b) ") ?? "");
  const date = germanDate(fieldValue(cover, "Sitzungsdatum:"));
  // Vor der Sitzung kann eine Ortsbesichtigung mit eigener Uhrzeit stehen.
  const time = (
    fieldValue(cover, "für b) Sitzung:") ?? fieldValue(cover, "Sitzungsbeginn:")
  )
    ?.match(/\d{2}[:.]\d{2}/)?.[0]
    .replace(".", ":");

  if (!committee || !date || !time) {
    throw new Error(
      "Keine Bekanntmachung eines bekannten Gremiums gefunden. " +
      "Die Gremien stehen in data/municipality.json."
    );
  }

  const url =
    sourceUrl ??
    pastMeetings.find(
      (meeting) => meeting.date === date && meeting.committee === committee
    )?.agendaUrl;

  if (url && !url.startsWith(SOURCE_PREFIX)) {
    throw new Error(`--source-url muss mit ${SOURCE_PREFIX} beginnen.`);
  }

  const agendaItems = parseItems(cover);
  const proposals = proposalLines
    .map((lines) => parseProposal(lines, agendaItems))
    .filter(Boolean);
  const items = agendaItems.map((item) => {
    const candidates = proposals.filter(
      ({ reference }) => reference === item.reference
    );
    // Manche Tagesordnung wurde nach dem Export der Vorlagen umnummeriert.
    // Dann zählt die Vorlagennummer, sofern sie nur einmal vorkommt.
    // Manche Tagesordnung nennt "VL-13/2017", obwohl dem Paket schon
    // "VL-13/2017 1. Ergänzung" oder unter demselben Titel eine ganz andere
    // Vorlagennummer beiliegt.
    const match =
      candidates.find(({ number }) => number === item.number) ??
      (candidates.length === 1 ? candidates[0] : undefined) ??
      proposals.find(
        ({ number, reference, title }) =>
          item.reference &&
          number === item.number &&
          (reference.startsWith(`${item.reference} `) ||
            withoutSpaces(title) === withoutSpaces(item.title))
      );

    return {
      ...item,
      reference: match?.reference ?? item.reference,
      title: match?.title || item.title,
      proposal: match?.proposal ?? null
    };
  });

  return {
    meeting: {
      committee,
      date,
      time,
      location: fieldValue(cover, "Sitzungsort:") ?? ""
    },
    exportedAt: germanDate(cover[0].text) ?? date,
    sourceUrl: url ?? null,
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
        end: Math.max(...parts.map((part) => part.end)),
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

// Angaben, die nicht übernommen werden sollen, mit ihrem Ersatztext
export const removalsFrom = (args) =>
  [
    ["--remove-address", REMOVED_ADDRESS],
    ["--remove-name", REMOVED_NAME]
  ].flatMap(([option, replacement]) =>
    optionValues(args, option).map((text) => [text, replacement])
  );

// Textstellen mit Postleitzahl und Ort
export const possibleAddresses = (json) =>
  [...json.matchAll(/[^".;:]{0,40}\b\d{5} \p{Lu}\p{L}+/gu)].map(([text]) =>
    text.trim()
  );

async function importAgenda(args = process.argv.slice(2)) {
  const [pdfPath] = args;

  if (!pdfPath || pdfPath.startsWith("--")) {
    throw new Error(
      "Aufruf: npm run import:agenda -- <PDF> [--source-url <Adresse>] " +
      '[--remove-name "<Name>"] [--remove-address "<Anschrift>"]'
    );
  }

  const dataPath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../data"
  );
  const historyPath = resolve(dataPath, "past-meetings.json");
  const history = JSON.parse(await readFile(historyPath, "utf8"));
  const agenda = parseAgenda(
    await readPages(resolve(pdfPath)),
    optionValues(args, "--source-url")[0],
    history
  );
  let json = JSON.stringify(agenda, null, 2);

  for (const [text, replacement] of removalsFrom(args)) {
    if (!json.includes(text)) {
      throw new Error(`Nicht gefunden: ${text}`);
    }

    json = json.replaceAll(text, replacement);
  }

  const agendasPath = resolve(dataPath, "agendas");
  const outputPath = resolve(
    agendasPath,
    `${meetingId(agenda.meeting.date, agenda.meeting.committee)}.json`
  );
  await writeFile(outputPath, `${json}\n`, "utf8");

  // Sitzungen, die älter sind als der Kalender der Stadt, fehlen dort.
  const { date, committee } = agenda.meeting;

  if (
    date < new Date().toISOString().slice(0, 10) &&
    !history.some(
      (meeting) => meeting.date === date && meeting.committee === committee
    )
  ) {
    const meetings = mergePastMeetings(history, [
      {
        date,
        committee,
        title: JSON.parse(
          await readFile(resolve(dataPath, "ui-texts.json"), "utf8")
        ).committees[committee],
        agendaUrl: agenda.sourceUrl,
        manual: true
      }
    ]);
    await writeFile(
      historyPath,
      `${JSON.stringify(meetings, null, 2)}\n`,
      "utf8"
    );
  }

  // Der Browser kann kein Verzeichnis lesen und braucht diese Liste.
  const dates = (await readdir(agendasPath))
    .filter((file) => /^\d{4}-\d{2}-\d{2}(-[a-z]+)?\.json$/.test(file))
    .map((file) => file.replace(".json", ""))
    .sort();
  await writeFile(
    resolve(agendasPath, "index.json"),
    `${JSON.stringify(dates, null, 2)}\n`,
    "utf8"
  );

  if (!agenda.sourceUrl) {
    console.warn(
      "Kein Link zum Original bekannt. Er lässt sich mit --source-url angeben."
    );
  }

  console.log(
    "Bitte Schlagwörter in data/agenda-tags.json ergänzen oder prüfen. " +
    "npm run validate:data nennt Punkte ohne Schlagwort."
  );

  const count = agenda.items.filter(({ proposal }) => proposal).length;
  console.log(
    `${agenda.items.length} Punkte, davon ${count} mit Vorlage: ${outputPath}`
  );

  for (const address of possibleAddresses(json)) {
    console.warn(`Bitte prüfen, mögliche Anschrift: ${address}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await importAgenda();
}
