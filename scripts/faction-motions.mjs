/*
 * Abschnitt "Anträge der Fraktionen" auf der Seite "Stadtrat": ein Zeitstrahl
 * und die Liste aller Einträge. Welche Fraktion einen Antrag gestellt hat,
 * steht in data/faction-motions.json, der Ausgang in data/motion-outcomes.json.
 * Beides ist von Hand eingetragen.
 */
const escapeHtml = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const germanDate = (value) => value.split("-").reverse().join(".");

// Ausgang mit Zeichen, gezeichnet in einem Feld von 16 × 16
export const MOTION_OUTCOMES = {
  beschlossen: { label: "Beschlossen", icon: '<path d="m3.5 8.5 3 3 6-7"/>' },
  teilweise: {
    label: "Teilweise oder anders beschlossen",
    icon: '<path d="M3 6c1.7-2 3.3-2 5 0s3.3 2 5 0M3 11c1.7-2 3.3-2 5 0s3.3 2 5 0"/>'
  },
  pruefung: {
    label: "Prüfung oder Planung beauftragt",
    icon: '<circle cx="7" cy="7" r="3.5"/><path d="m9.7 9.7 3.3 3.3"/>'
  },
  verschoben: {
    label: "Vertagt oder abgesetzt",
    icon: '<path d="M5.5 3.5v9M10.5 3.5v9"/>'
  },
  zurueckgezogen: {
    label: "Zurückgezogen",
    icon: '<path d="M13 8H3.5M7 4 3 8l4 4"/>'
  },
  abgelehnt: { label: "Abgelehnt", icon: '<path d="m4 4 8 8M12 4l-8 8"/>' },
  // Über die Zustimmung abgestimmt, im Original steht kein „abgelehnt“
  gegenstimmen: {
    label: "Mehr Gegen- als Ja-Stimmen",
    icon: '<path d="M3.5 8h9"/>'
  }
};
// Diese drei stehen nicht in den Daten, sie ergeben sich aus den Unterlagen.
const OPEN_OUTCOMES = {
  haushalt: { label: "Ausgang der einzelnen Anträge fehlt", icon: "" },
  mitteilung: {
    label: "Nur Mitteilung, kein Beschluss vorgesehen",
    icon: '<path d="M8 7.5V12M8 4.3v.01"/>'
  },
  fehlt: {
    label: "Ergebnis fehlt noch",
    icon: '<path d="M5.7 6.1a2.3 2.3 0 1 1 3.4 2C8.3 8.5 8 8.9 8 9.6M8 12.3v.01"/>'
  }
};
const OUTCOMES = { ...MOTION_OUTCOMES, ...OPEN_OUTCOMES };

/*
 * In einer Haushaltsberatung stehen mehrere Einzelanträge unter einem Punkt.
 * Sie zählt als ein Eintrag und hat ein eigenes Zeichen.
 */
export const isBudgetMotion = (title) =>
  /^Haushaltsberatung|zum Haushalt \d{4}/.test(title);

// Eine Wahlperiode dauert in Bayern sechs Jahre und beginnt am 1. Mai.
const TERM_YEARS = 6;
const TERM_REFERENCE = 2026;

/* Anfangsjahr der Wahlperiode, zu der ein Datum (JJJJ-MM-TT) gehört */
export function termStart(date) {
  const year = Number(date.slice(0, 4)) - (date.slice(5) < "05-01" ? 1 : 0);

  return (
    TERM_REFERENCE +
    Math.floor((year - TERM_REFERENCE) / TERM_YEARS) * TERM_YEARS
  );
}

export function collectMotions({ motions, outcomes, agendas, resolutions }) {
  return Object.entries(motions)
    .flatMap(([meeting, items]) =>
      Object.entries(items).map(([number, factionIds]) => {
        const item = agendas[meeting].items.find(
          (entry) => entry.number === number
        );
        const votes = resolutions[meeting]?.[number] ?? [];
        const isBudget = isBudgetMotion(item.title);
        const known = outcomes[meeting]?.[number];

        return {
          meeting,
          number,
          factionIds,
          isBudget,
          title: item.title,
          year: Number(meeting.slice(0, 4)),
          date: meeting.slice(0, 10),
          term: termStart(meeting.slice(0, 10)),
          committee: meeting.slice(11) || "council",
          note: known?.note ?? "",
          outcome:
            known?.outcome ??
            (isBudget
              ? "haushalt"
              : item.proposal?.kind === "Mitteilungsvorlage"
                ? "mitteilung"
                : "fehlt"),
          // Wer bei der Abstimmung gefehlt hat, steht nur beim Punkt selbst.
          results: known
            ? [
                ...new Set(
                  votes
                    .flatMap(({ result }) => result)
                    .filter((line) => !line.startsWith("Abstimmung ohne "))
                )
              ]
            : []
        };
      })
    )
    .sort(
      (first, second) =>
        second.date.localeCompare(first.date) ||
        first.number.localeCompare(second.number, "de", { numeric: true })
    );
}

const factionStyle = ({ color, textColor }) =>
  `--faction: ${color}; --on-faction: ${textColor}`;
const outcomeIcon = (id) =>
  `<svg class="motion-icon" viewBox="0 0 16 16" aria-hidden="true">${OUTCOMES[id].icon}</svg>`;
/*
 * Zeichen für den Ausgang, für alle Fraktionen in derselben Farbe: Rot oder
 * Grün sähe sonst nach abgelehnt oder beschlossen aus. Gefüllt ist es, wenn
 * der Ausgang bekannt ist.
 */
const marker = (id) =>
  id === "haushalt"
    ? '<span class="motion-marker is-open is-budget">€</span>'
    : `<span class="motion-marker${id in MOTION_OUTCOMES ? "" : " is-open"}">${outcomeIcon(id)}</span>`;
const motionId = ({ meeting, number }) =>
  `antrag-${meeting}-${number.replaceAll(".", "-")}`;
const countText = (count) => `${count} ${count === 1 ? "Eintrag" : "Einträge"}`;

/*
 * Der Zeitstrahl ist für Maus und Finger. Dieselbe Auswahl bieten die Felder
 * darunter, deshalb ist er für Tastatur und Screenreader ausgeblendet.
 * Es gibt einen für alle Jahre und einen je Wahlperiode ("term"). Das erste
 * und das letzte Jahr einer Wahlperiode sind im Mai geteilt.
 */
function createChart(entries, factions, years, missingYears, term = null) {
  const yearText = (year) =>
    term !== null && year === term
      ? `${year}<small>ab Mai</small>`
      : term !== null && year === term + TERM_YEARS
        ? `${year}<small>bis April</small>`
        : year;
  const label = (className, data, style, text) =>
    `          <button type="button" tabindex="-1" class="${className}" ${data} style="${style}">${text}</button>`;

  return `        <div class="motion-chart" data-term="${term ?? ""}" aria-hidden="true"${term === null ? "" : " hidden"} style="--years: ${years.length}; --factions: ${factions.length}">
${years
  .map((year, index) =>
    label("motion-year", `data-year="${year}"`, `--year: ${index}`, yearText(year))
  )
  .join("\n")}
${factions
  .map((faction, row) =>
    [
      label(
        "motion-faction",
        `data-faction="${faction.id}"`,
        `--row: ${row}; ${factionStyle(faction)}`,
        `<span class="faction-tag">${escapeHtml(faction.shortName)}</span>`
      ),
      ...years.map((year, index) => {
        const found = entries.filter(
          (entry) => entry.year === year && entry.factionIds.includes(faction.id)
        );
        const style = `--row: ${row}; --year: ${index}`;

        return found.length > 0
          ? label(
              "motion-cell",
              `data-faction="${faction.id}" data-year="${year}" title="${escapeHtml(faction.shortName)} ${year}: ${countText(found.length)}"`,
              style,
              // Im Jahr von links nach rechts
              [...found].reverse().map(({ outcome }) => marker(outcome)).join("")
            )
          : `          <span class="motion-cell${missingYears.includes(year) ? " is-missing" : ""}" style="${style}"></span>`;
      })
    ].join("\n")
  )
  .join("\n")}
        </div>`;
}

/*
 * Zweite Ansicht: eine Zeile je Ausgang, darin ein Schild je Eintrag und
 * Fraktion. Auch sie ist nur für Maus und Finger.
 */
function createOutcomeChart(entries, factions, used) {
  const rows = used.map((id) => {
    const tags = entries
      .filter(({ outcome }) => outcome === id)
      .flatMap((entry) =>
        factions
          .filter((faction) => entry.factionIds.includes(faction.id))
          .map(
            (faction) =>
              `            <button type="button" tabindex="-1" class="faction-tag" data-faction="${faction.id}" data-year="${entry.year}" data-outcome="${id}" data-term="${entry.term}" title="${escapeHtml(entry.title)}" style="${factionStyle(faction)}">${escapeHtml(faction.shortName)} ${entry.year}</button>`
          )
      );

    return `          <div class="outcome-row">
            <button type="button" tabindex="-1" class="outcome-label" data-outcome="${id}">${marker(id)}${id === "haushalt" ? "Anträge zum Haushalt" : OUTCOMES[id].label}</button>
            <div class="outcome-tags">
${tags.join("\n")}
            </div>
          </div>`;
  });

  return `        <div class="outcome-chart" id="motionOutcomeView" aria-hidden="true" hidden>
${rows.join("\n")}
        </div>`;
}

function createEntry(entry, factions, committeeNames) {
  const { meeting, number, factionIds, isBudget, title, date, outcome } = entry;
  const tags = factions
    .filter(({ id }) => factionIds.includes(id))
    .map(
      (faction) =>
        `<span class="faction-tag" style="${factionStyle(faction)}">${escapeHtml(faction.shortName)}</span>`
    )
    .join(" ");
  const details = [
    entry.note,
    entry.results.length > 0
      ? `Ergebnis im Original: ${entry.results.map((line) => `„${line.replace(/\.$/, "")}“`).join(" und ")}.`
      : ""
  ]
    .filter(Boolean)
    .join(" ");

  return `          <li class="motion-entry" id="${motionId(entry)}" data-factions="${factionIds.join(" ")}" data-year="${entry.year}" data-term="${entry.term}" data-outcome="${outcome}">
            <p class="motion-meta">${tags} <span>${germanDate(date)}, ${escapeHtml(committeeNames[entry.committee])}</span></p>
            <h3><a href="sitzungen.html?sitzung=${meeting}#top-${number}">${escapeHtml(title)}</a></h3>
            <p class="motion-outcome${outcome in MOTION_OUTCOMES ? "" : " is-open"}">${isBudget ? '<span class="motion-marker is-open is-budget" aria-hidden="true">€</span>' : outcomeIcon(outcome)}<span>${OUTCOMES[outcome].label}</span></p>
${details ? `            <p class="person-note">${escapeHtml(details)}</p>\n` : ""}          </li>`;
}

const listYears = (years) =>
  years.length === 0
    ? ""
    : years.length > 2 && years.at(-1) - years[0] === years.length - 1
      ? `${years[0]} bis ${years.at(-1)}`
      : years.join(years.length === 2 ? " und " : ", ");

export function createMotionSection(data) {
  const { factions, agendaIds, committeeNames } = data;
  const entries = collectMotions(data);
  const agendaYears = agendaIds.map((id) => Number(id.slice(0, 4)));
  const first = Math.min(...agendaYears);
  const years = Array.from(
    { length: Math.max(...agendaYears) - first + 1 },
    (_, index) => first + index
  );
  const terms = [
    ...new Set(agendaIds.map((id) => termStart(id.slice(0, 10))))
  ].sort((a, b) => b - a);
  const termYears = (term) =>
    years.filter((year) => year >= term && year <= term + TERM_YEARS);
  const missingYears = years.filter((year) => !agendaYears.includes(year));
  const single = entries.filter(({ isBudget }) => !isBudget);
  const decided = single.filter(({ outcome }) => outcome in MOTION_OUTCOMES);
  const used = Object.keys(OUTCOMES).filter((id) =>
    entries.some(({ outcome }) => outcome === id)
  );
  const field = (id, label, all, options) => `          <p class="search-field">
            <label for="${id}">${label}</label>
            <select id="${id}" autocomplete="off">
              <option value="">${all}</option>
${options.map(([value, text]) => `              <option value="${value}">${escapeHtml(String(text))}</option>`).join("\n")}
            </select>
          </p>`;

  return `    <section class="council-motions" aria-labelledby="antraege">
      <h2 id="antraege">Anträge der Fraktionen</h2>
      <p>${entries.length} Tagesordnungspunkte seit ${first}, bei denen die Unterlagen ausdrücklich einen Antrag einer Fraktion nennen. Bei ${decided.length} von ${single.length} einzelnen Themen ist der Ausgang bekannt, bei den übrigen fehlt ein Beschlusstext oder es war keiner vorgesehen. Dazu kommen ${entries.length - single.length} Punkte zum Haushalt, in denen mehrere Anträge zusammengefasst sein können.</p>
      <details class="motion-help">
        <summary>Warum das keine Rangliste ist</summary>
        <p>${missingYears.length > 0 ? `Die Unterlagen für ${listYears(missingYears)} fehlen noch, ebenso viele Sitzungen der Ausschüsse und einzelne des Stadtrats. ` : "Viele Sitzungen der Ausschüsse und einzelne des Stadtrats fehlen noch. "}Manche Anträge stehen nur in Anlagen oder werden mündlich gestellt. Ein Thema kann mehrmals auf der Tagesordnung stehen, und gemeinsame Anträge erscheinen bei jeder beteiligten Fraktion. Die Zahl sagt deshalb wenig darüber, wie aktiv oder erfolgreich eine Fraktion ist. Der Ausgang ist von Hand aus dem Beschlusstext zugeordnet, maßgeblich ist der verlinkte Wortlaut.</p>
      </details>
      <div class="motion-panel" id="motionPanel" hidden>
        <div class="motion-controls">
          <div class="motion-switch" role="group" aria-label="Ansicht der Anträge">
            <span class="motion-control-label" aria-hidden="true">Ansicht</span>
            <button type="button" class="archive-chip" data-view="motionYearView" aria-pressed="true">Nach Jahr</button>
            <button type="button" class="archive-chip" data-view="motionOutcomeView" aria-pressed="false">Nach Ausgang</button>
          </div>
          <div class="motion-pager">
            <label class="motion-control-label" for="motionTerm">Wahlperiode</label>
            <button type="button" class="archive-chip" id="motionEarlier" aria-label="Frühere Wahlperiode"><span aria-hidden="true">‹</span> Frühere</button>
            <span class="search-field">
            <select id="motionTerm" autocomplete="off">
              <option value="">Alle Jahre</option>
${terms.map((term) => `              <option value="${term}">${term}–${term + TERM_YEARS}</option>`).join("\n")}
            </select>
            </span>
            <button type="button" class="archive-chip" id="motionLater" aria-label="Spätere Wahlperiode">Spätere <span aria-hidden="true">›</span></button>
          </div>
        </div>
        <div id="motionYearView">
${createChart(entries, factions, years, missingYears)}
${terms
  .map((term) =>
    createChart(
      entries.filter((entry) => entry.term === term),
      factions,
      termYears(term),
      missingYears,
      term
    )
  )
  .join("\n")}
        <ul class="motion-legend" role="list" aria-label="Zeichen">
${used
  .map(
    (id) =>
      `          <li><span aria-hidden="true">${marker(id)}</span>${id === "haushalt" ? "Anträge zum Haushalt" : OUTCOMES[id].label}</li>`
  )
  .join("\n")}
${missingYears.length > 0 ? `          <li><span class="motion-gap"></span>Unterlagen fehlen noch</li>\n` : ""}        </ul>
        </div>
${createOutcomeChart(entries, factions, used)}
        <div class="motion-filter">
${field("motionFaction", "Fraktion", "Alle Fraktionen", factions.map(({ id, shortName }) => [id, shortName]))}
${field("motionYear", "Jahr", "Alle Jahre", [...years].reverse().map((year) => [year, missingYears.includes(year) ? `${year} (fehlt noch)` : year]))}
${field("motionOutcome", "Ausgang", "Jeder Ausgang", used.map((id) => [id, OUTCOMES[id].label]))}
          <button type="button" class="search-button" id="motionReset" hidden>Auswahl zurücksetzen</button>
        </div>
        <p id="motionStatus" class="motion-status" role="status"></p>
      </div>
      <ul class="motion-list" id="motionList" role="list">
${entries.map((entry) => createEntry(entry, factions, committeeNames)).join("\n")}
      </ul>
      <button type="button" class="search-button" id="motionMore" hidden>Alle Einträge anzeigen</button>
    </section>`;
}
