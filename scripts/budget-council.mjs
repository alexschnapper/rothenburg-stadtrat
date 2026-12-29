import { readFileSync } from "node:fs";

/*
 * Abschnitt "Vorhaben im Stadtrat" der Jahresseiten: Tagesordnungspunkte, die
 * eine Haushaltsstelle eines Vorhabens nennen. Die Zuordnung steht in
 * data/project-links.json und ist von Hand geprüft.
 */
const read = (path) =>
  JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8"));

const escapeHtml = (text) =>
  text.replace(
    /[&<>"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[character]
  );

const germanDate = (value) => value.split("-").reverse().join(".");

// Wie in der Tagesordnung: der Wortlaut, bei mehreren nur die Anzahl
function resultText(votes) {
  return votes.length > 1
    ? `${votes.length} Abstimmungen`
    : votes[0]?.result[0] ?? "";
}

// Sitzungen zu den Vorhaben eines Haushaltsjahres, die neueste zuerst
export function projectItems({ items }, year) {
  const projects = {};

  for (const [meeting, entries] of Object.entries(items).sort().reverse()) {
    for (const [number, budgets] of Object.entries(entries)) {
      for (const project of budgets[year] ?? []) {
        (projects[project] ??= []).push({ meeting, number });
      }
    }
  }

  return projects;
}

function itemMarkup({ meeting, number }, committees, resolved) {
  const agenda = read(`agendas/${meeting}.json`);
  const item = agenda.items.find((entry) => entry.number === number);
  const result = resolved.includes(meeting)
    ? resultText(read(`resolutions/${meeting}.json`)[number] ?? [])
    : "";
  const details = [
    germanDate(agenda.meeting.date),
    committees[agenda.meeting.committee],
    ...(result ? [`Ergebnis: ${result}`] : [])
  ].join(" · ");

  return `                <li>
                  <a href="../sitzungen.html?sitzung=${meeting}#top-${number}">${escapeHtml(item.title)}</a>
                  <small>${escapeHtml(details)}</small>
                </li>`;
}

export function createCouncilSection(year) {
  const links = read("project-links.json");
  const projects = Object.entries(projectItems(links, year));

  if (projects.length === 0) {
    return "";
  }

  const { committees } = read("ui-texts.json");
  const resolved = read("resolutions/index.json");
  const names = links.projects[year];
  const entries = projects
    .sort(
      ([first, firstItems], [second, secondItems]) =>
        secondItems.length - firstItems.length ||
        names[first].localeCompare(names[second], "de")
    )
    .map(
      ([project, items]) => `          <li id="vorhaben-${project}">
            <details class="area">
              <summary>
                <span class="area-head">
                  <span class="area-name">${escapeHtml(names[project])}</span>
                  <span class="area-examples">${items.length === 1 ? "1 Punkt" : `${items.length} Punkte`}</span>
                </span>
              </summary>
              <ul class="project-items">
${items.map((item) => itemMarkup(item, committees, resolved)).join("\n")}
              </ul>
            </details>
          </li>`
    );

  return `
      <section class="budget-card" aria-labelledby="councilTitle">
        <h2 id="councilTitle">Vorhaben im Stadtrat und in den Ausschüssen</h2>
        <p>
          Tagesordnungspunkte, die eine Haushaltsstelle dieser Vorhaben für
          ${year} nennen. Die Liste ist nicht vollständig: Es fehlen Punkte ohne
          diese Angabe und Sitzungen, die noch nicht eingepflegt sind.
        </p>
        <ul class="budget-areas" role="list">
${entries.join("\n")}
        </ul>
      </section>
`;
}
