import { readFile, readdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Zählt die Tokens, die Claude Code für dieses Projekt verbraucht hat, und
 * schreibt sie in docs/token-usage.json und in die README. Die Fußzeile der
 * Website übernimmt sie mit npm run generate:pages.
 *
 * Gelesen werden die Protokolle auf diesem Computer. Gespeichert werden nur
 * Summen je Tag und Modell, nie Inhalte aus Gesprächen. Claude Code löscht alte
 * Protokolle; schon gespeicherte Tage bleiben deshalb erhalten.
 */
export const USAGE_FILE = "docs/token-usage.json";

// Ordner der Protokolle heißen nach dem Pfad des Projekts.
const PROJECT_NAME = "rothenburg-stadtrat";
const START = "<!-- token-usage:start -->";
const END = "<!-- token-usage:end -->";
const TOKEN_FIELDS = ["input", "cacheWrite5m", "cacheWrite1h", "cacheRead", "output"];

/*
 * Listenpreise in US-Dollar je Million Tokens, Stand 01.01.2027:
 * https://platform.claude.com/docs/en/about-claude/pricing
 * "longPrompt" gilt ab mehr als 100.000 Tokens Eingabe samt Cache.
 */
const PRICES = {
  "claude-opus-5-6": {
    input: 4, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2, output: 20
  },
  "claude-haiku-5-5": {
    input: 0.1, cacheWrite5m: 0.125, cacheWrite1h: 0.2, cacheRead: 0.01, output: 0.5,
    longPrompt: {
      input: 0.5, cacheWrite5m: 0.625, cacheWrite1h: 1, cacheRead: 0.05, output: 2.5
    }
  }
};
const LONG_PROMPT = 100_000;

const sum = (values) => values.reduce((total, value) => total + value, 0);

function readTokens(usage) {
  const written = usage.cache_creation_input_tokens ?? 0;
  const cacheWrite1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;

  return {
    input: usage.input_tokens ?? 0,
    cacheWrite5m: written - cacheWrite1h,
    cacheWrite1h,
    cacheRead: usage.cache_read_input_tokens ?? 0,
    output: usage.output_tokens ?? 0
  };
}

export function responseCost(model, tokens) {
  const prices = PRICES[model];

  if (!prices) {
    throw new Error(`Für das Modell „${model}“ fehlt der Preis in scripts/count-tokens.mjs.`);
  }

  const prompt = sum(TOKEN_FIELDS.map((field) => tokens[field])) - tokens.output;
  const rates = prices.longPrompt && prompt > LONG_PROMPT ? prices.longPrompt : prices;

  return sum(TOKEN_FIELDS.map((field) => tokens[field] * rates[field])) / 1_000_000;
}

function localDay(timestamp) {
  return new Date(timestamp).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
}

/** Summen je Tag und Modell aus den Zeilen der Protokolle. */
export function countUsage(lines) {
  const responses = new Map();

  for (const line of lines) {
    if (!line.includes('"usage"')) continue;

    let entry;

    try {
      entry = JSON.parse(line);
    } catch {
      // Die letzte Zeile eines laufenden Gesprächs kann unvollständig sein.
      continue;
    }

    const { id, model, usage } = entry.message ?? {};

    // "<synthetic>" sind Meldungen von Claude Code selbst, ohne Modell.
    if (entry.type !== "assistant" || !usage || model === "<synthetic>") continue;

    // Eine Antwort steht mehrmals im Protokoll, vollständig ist die längste.
    const tokens = readTokens(usage);
    const known = responses.get(id);

    responses.set(id, {
      model,
      day: known?.day ?? localDay(entry.timestamp),
      tokens: known && known.tokens.output > tokens.output ? known.tokens : tokens
    });
  }

  const totals = new Map();

  for (const { model, day, tokens } of responses.values()) {
    const key = `${day} ${model}`;
    const total = totals.get(key) ?? {
      date: day,
      model,
      responses: 0,
      ...Object.fromEntries(TOKEN_FIELDS.map((field) => [field, 0])),
      costUsd: 0
    };

    total.responses += 1;
    for (const field of TOKEN_FIELDS) total[field] += tokens[field];
    total.costUsd += responseCost(model, tokens);
    totals.set(key, total);
  }

  return [...totals.values()].map((total) => ({
    ...total,
    costUsd: Math.round(total.costUsd * 10_000) / 10_000
  }));
}

/** Behält je Tag und Modell den vollständigeren Stand. */
export function mergeUsage(saved, counted) {
  const merged = new Map();

  for (const entry of [...saved, ...counted]) {
    const key = `${entry.date} ${entry.model}`;
    const known = merged.get(key);

    if (!known || entry.responses >= known.responses) merged.set(key, entry);
  }

  return [...merged.keys()].sort().map((key) => merged.get(key));
}

const formatNumber = (value, digits) =>
  value.toLocaleString("de-DE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
const formatMillions = (value) => `${formatNumber(value / 1_000_000, 2)} Mio.`;
const formatDate = (date) => date.split("-").reverse().join(".");

function tableRow(label, days) {
  const total = (field) => sum(days.map((day) => day[field]));

  return `| ${[
    label,
    formatMillions(total("output")),
    formatMillions(total("input") + total("cacheWrite5m") + total("cacheWrite1h")),
    formatMillions(total("cacheRead")),
    `${formatNumber(total("costUsd"), 0)} $`
  ].join(" | ")} |`;
}

export function createUsageTable(days) {
  const months = [...new Set(days.map(({ date }) => date.slice(0, 7)))];

  return [
    `Gezählt vom ${formatDate(days[0].date)} bis ${formatDate(days.at(-1).date)}:`,
    "",
    "| Monat | Geschrieben | Neu gelesen | Erneut gelesen | Kosten ohne Abo, etwa |",
    "|-------|------------:|------------:|---------------:|----------------------:|",
    ...months.map((month) =>
      tableRow(
        month.split("-").reverse().join("/"),
        days.filter(({ date }) => date.startsWith(month))
      )
    ),
    tableRow("**Gesamt**", days)
  ].join("\n");
}

export function updateReadme(readme, days) {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);

  if (start === -1 || end < start) {
    throw new Error("In der README fehlen die Markierungen für die Token-Tabelle.");
  }

  return `${readme.slice(0, start + START.length)}\n${createUsageTable(days)}\n${readme.slice(end)}`;
}

/** Gerundete Angaben für die Fußzeile der Website. */
export function createUsageSummary(days) {
  const total = (fields) => sum(days.flatMap((day) => fields.map((field) => day[field])));
  const tokens = total(TOKEN_FIELDS);

  return {
    start: formatDate(days[0].date),
    end: formatDate(days.at(-1).date),
    tokens: formatNumber(Math.round(tokens / 10_000_000) * 10, 0),
    reread: formatNumber((total(["cacheRead"]) / tokens) * 100, 0),
    cost: formatNumber(Math.round(total(["costUsd"]) / 10) * 10, 0)
  };
}

async function readTranscripts() {
  const root = join(homedir(), ".claude", "projects");
  const files = (await readdir(root, { recursive: true })).filter(
    (file) => file.split(/[\\/]/)[0].includes(PROJECT_NAME) && file.endsWith(".jsonl")
  );
  const contents = await Promise.all(files.map((file) => readFile(join(root, file), "utf8")));

  return contents.flatMap((content) => content.split("\n"));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL("../", import.meta.url);
  const usageUrl = new URL(USAGE_FILE, root);
  const readmeUrl = new URL("README.md", root);
  const saved = JSON.parse(await readFile(usageUrl, "utf8"));
  const days = mergeUsage(saved, countUsage(await readTranscripts()));

  await writeFile(usageUrl, `${JSON.stringify(days, null, 2)}\n`);
  await writeFile(readmeUrl, updateReadme(await readFile(readmeUrl, "utf8"), days));
  console.log(createUsageTable(days));
}
