import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { committeeOf, meetingId } from "./committees.mjs";
import { municipality } from "./municipality.mjs";

/*
 * Erzeugt data/meetings.json aus dem öffentlichen Sitzungskalender der
 * Stadt. Der Browser kann ihn mangels CORS-Freigabe nicht selbst laden.
 */
const PUBLISHED_URL = `${municipality.siteUrl}data/meetings.json`;
const TIMEOUT_MS = 30_000;
const FALLBACK_DURATION_MS = 4 * 60 * 60 * 1000;

function parseUtcDate(value) {
  const match = value.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/
  );

  if (!match) {
    return null;
  }

  const [year, month, ...rest] = match.slice(1).map(Number);

  return new Date(Date.UTC(year, month - 1, ...rest));
}

function unescapeText(value) {
  return value
    .replace(/\\([nN,;\\])/g, (_, character) =>
      character.toLowerCase() === "n" ? " " : character
    )
    .trim();
}

function parseEvent(block) {
  const properties = {};

  for (const line of block.split(/\r?\n/)) {
    const match = line.match(/^([A-Z-]+)(?:;[^:]*)?:(.*)$/);

    if (match) {
      properties[match[1]] = unescapeText(match[2]);
    }
  }

  return properties;
}

function toMeeting(event) {
  const start = parseUtcDate(event.DTSTART ?? "");
  const title = (event.SUMMARY ?? "")
    .replace(/\bHH\b/g, "Haushalt")
    .replace(/ - /g, " – ");

  if (!start || !title || !event.UID) {
    return null;
  }

  // Ohne brauchbares Ende gilt eine Sitzung vier Stunden lang als aktuell.
  const parsedEnd = parseUtcDate(event.DTEND ?? "");
  const end =
    parsedEnd && parsedEnd > start
      ? parsedEnd
      : new Date(start.getTime() + FALLBACK_DURATION_MS);

  const url = event.DESCRIPTION?.match(/https:\/\/\S+/)?.[0] ?? "";

  return {
    id: event.UID,
    type: committeeOf(title) === "council" ? "council" : "other",
    title,
    start: start.toISOString(),
    end: end.toISOString(),
    location: event.LOCATION ?? "",
    agendaUrl: url.startsWith(municipality.councilSystemUrl) ? url : null
  };
}

// Vergangene Sitzung mit Kalendertag in Rothenburg.
function toPastMeeting({ start, title, agendaUrl }) {
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin"
  }).format(new Date(start));

  return { date, committee: committeeOf(title), title, agendaUrl };
}

/*
 * Ergänzt gespeicherte Sitzungen um neue. Alte bleiben erhalten, auch wenn
 * die Stadt sie aus dem Kalender entfernt.
 */
export function mergePastMeetings(saved, current) {
  const id = ({ date, committee }) => meetingId(date, committee);

  return [
    ...new Map(
      [...saved, ...current].map((meeting) => [id(meeting), meeting])
    ).values()
  ].sort((first, second) => id(first).localeCompare(id(second)));
}

export function createMeetings(calendar, now = new Date()) {
  if (!calendar.includes("BEGIN:VCALENDAR")) {
    throw new Error("Die Antwort ist kein iCal-Kalender.");
  }

  const unfolded = calendar.replace(/\r?\n[ \t]/g, "");
  const events = [
    ...unfolded.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)END:VEVENT/g)
  ].map(([, block]) => parseEvent(block));

  const allMeetings = events
    .filter(
      (event) =>
        event.STATUS !== "CANCELLED" &&
        !/abgesagt|entfällt/i.test(event.SUMMARY ?? "")
    )
    .map((event) => {
      const meeting = toMeeting(event);

      if (!meeting) {
        console.warn(
          `Termin übersprungen: ${event.UID ?? "ohne UID"} ` +
          `(${event.DTSTART ?? "ohne Beginn"})`
        );
      }

      return meeting;
    })
    .filter(Boolean)
    .sort((first, second) => first.start.localeCompare(second.start));
  const isOver = ({ end }) => new Date(end) <= now;
  const meetings = allMeetings.filter((meeting) => !isOver(meeting));
  const over = allMeetings.filter(isOver);
  // Bürgerversammlungen und Schulverband sind keine Gremien des Stadtrats.
  const pastMeetings = over.filter(({ title }) => committeeOf(title));

  if (meetings.length === 0) {
    throw new Error("Der Kalender enthält keine künftigen Sitzungen.");
  }

  return {
    updatedAt: now.toISOString(),
    // Damit die Seite weiß, welche Tagesordnung zur letzten Sitzung gehört.
    previousCouncil: over.filter(({ type }) => type === "council").at(-1)?.start ?? null,
    pastMeetings: pastMeetings.map(toPastMeeting),
    meetings
  };
}

async function fetchOk(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });

  if (!response.ok) {
    throw new Error(`${url} antwortet mit Status ${response.status}.`);
  }

  return response;
}

/*
 * Mit fallbackUrl werden bei einem Fehler die zuletzt veröffentlichten
 * Termine übernommen. Ohne sie bricht der Lauf ab. Mit reuse kommen sie
 * zuerst dran, damit nicht jede Veröffentlichung die Stadt abfragt.
 */
export async function loadMeetings({ fallbackUrl = null, reuse = false } = {}) {
  if (reuse && fallbackUrl) {
    const published = await loadPublished(fallbackUrl);

    if (published) {
      return published;
    }
  }

  try {
    const response = await fetchOk(municipality.calendarUrl);

    return createMeetings(await response.text());
  } catch (error) {
    if (!fallbackUrl) {
      throw error;
    }

    console.warn(
      `::warning::Sitzungskalender nicht aktualisiert: ${error.message}`
    );
  }

  return reuse ? null : loadPublished(fallbackUrl);
}

async function loadPublished(url) {
  try {
    const published = await (await fetchOk(url)).json();

    if (!Array.isArray(published.meetings)) {
      throw new Error("Die veröffentlichten Termine sind ungültig.");
    }

    return published;
  } catch (error) {
    console.warn(
      `::warning::Keine veröffentlichten Termine übernommen: ${error.message}`
    );

    return null;
  }
}

function optionValue(args, optionName) {
  const index = args.indexOf(optionName);

  return index === -1 ? null : args[index + 1] ?? null;
}

// Auch übernommene Termine bekommen das Kürzel, null bei anderen Gremien.
export const withCommittees = (meetings) =>
  meetings.map((meeting) => ({
    ...meeting,
    committee: committeeOf(meeting.title)
  }));

async function updateMeetingsFile(args = process.argv.slice(2)) {
  const projectRoot = resolve(
    dirname(fileURLToPath(import.meta.url)),
    ".."
  );
  const outputPath = resolve(
    projectRoot,
    optionValue(args, "--output") ?? "data/meetings.json"
  );

  const data = await loadMeetings({
    fallbackUrl: args.includes("--use-published") ? PUBLISHED_URL : null,
    reuse: args.includes("--reuse")
  });

  if (!data) {
    return;
  }

  data.meetings = withCommittees(data.meetings);

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(
    outputPath,
    `${JSON.stringify(data, null, 2)}\n`,
    "utf8"
  );

  console.log(
    `${data.meetings.length} Sitzungstermine gespeichert: ${outputPath}`
  );

  // Nur auf Wunsch, weil diese Datei zum Repository gehört.
  if (args.includes("--save-past")) {
    const historyPath = resolve(projectRoot, "data/past-meetings.json");
    const history = mergePastMeetings(
      JSON.parse(await readFile(historyPath, "utf8")),
      data.pastMeetings ?? []
    );

    await writeFile(
      historyPath,
      `${JSON.stringify(history, null, 2)}\n`,
      "utf8"
    );
    console.log(`${history.length} vergangene Sitzungen: ${historyPath}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await updateMeetingsFile();
}
