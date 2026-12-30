import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { projectItems } from "./budget-council.mjs";

/*
 * Tagesordnungspunkte zu den Orten der Vorhabenkarte. Die Karte braucht so
 * nicht alle Tagesordnungen zu laden. Die Links führen zu den eingepflegten
 * Tagesordnungen auf dieser Website.
 */
const DATA_URL = new URL("../data/", import.meta.url);
const ITEMS_URL = new URL("place-items.json", DATA_URL);
const ITEM_COUNT = 4;

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, DATA_URL), "utf8"));

// Wie foldText() in assets/js/search.js, damit die Trefferzahl dort stimmt.
const foldText = (text) =>
  text
    .toLowerCase()
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

function searchText({ title, reference, proposal }, votes) {
  const { background = [], costs = [], decision = [], department = "" } =
    proposal ?? {};

  return foldText(
    [
      title,
      reference ?? "",
      department,
      ...votes.flatMap(({ text, result }) => [...text, ...result]),
      ...decision,
      ...background,
      ...costs
    ].join("\n")
  );
}

/*
 * Punkte, die eine Haushaltsstelle der Vorhaben nennen. Nummern werden später
 * neu vergeben, deshalb zählt nur derselbe Name.
 */
function linkedItems(links, projects) {
  return new Set(
    Object.entries(links.projects).flatMap(([year, names]) => {
      const items = projectItems(links, year);

      return projects
        .filter(({ id, name }) => names[id] === name)
        .flatMap(({ id }) => items[id] ?? [])
        .map(({ meeting, number }) => `${meeting}#${number}`);
    })
  );
}

export function createPlaceItems() {
  const { places, projects: assignments } = read("project-places.json");
  const document = read("investments.json").documents.at(-1);
  const links = read("project-links.json");
  const { committees } = read("ui-texts.json");
  const resolved = new Set(read("resolutions/index.json"));
  const all = read("agendas/index.json").flatMap((meeting) => {
    const agenda = read(`agendas/${meeting}.json`);
    const resolutions = resolved.has(meeting)
      ? read(`resolutions/${meeting}.json`)
      : {};

    return agenda.items.map((item) => ({
      meeting,
      date: agenda.meeting.date,
      committee: agenda.meeting.committee,
      number: item.number,
      title: item.title,
      folded: searchText(item, resolutions[item.number] ?? [])
    }));
  });

  return Object.fromEntries(
    places
      .filter(({ search }) => search)
      .map(({ id, search }) => {
        const terms = foldText(search).split(/\s+/);
        const hasTerms = (text) => terms.every((term) => text.includes(term));
        const linked = linkedItems(
          links,
          document.projects.filter((project) =>
            assignments[document.year][project.id]?.includes(id)
          )
        );
        const isLinked = ({ meeting, number }) =>
          linked.has(`${meeting}#${number}`);
        const items = all
          .filter((item) => isLinked(item) || hasTerms(foldText(item.title)))
          .sort(
            (first, second) =>
              isLinked(second) - isLinked(first) ||
              second.date.localeCompare(first.date)
          )
          .slice(0, ITEM_COUNT)
          .map((item) => ({
            meeting: item.meeting,
            date: item.date,
            committee: committees[item.committee],
            number: item.number,
            title: item.title,
            isLinked: isLinked(item)
          }));

        return [
          id,
          {
            search,
            matches: all.filter(({ folded }) => hasTerms(folded)).length,
            items
          }
        ];
      })
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(
    ITEMS_URL,
    `${JSON.stringify(createPlaceItems(), null, 2)}\n`,
    "utf8"
  );
}
