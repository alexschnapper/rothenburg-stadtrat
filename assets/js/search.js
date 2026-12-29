/*
 * Suche über alle eingepflegten Tagesordnungen. Sie läuft im Browser und lädt
 * die Dateien erst bei der ersten Suche. Der Suchbegriff steht hinter dem "#",
 * damit er verlinkbar ist, aber nie beim Server ankommt:
 * "sitzungen.html#suche=Stadion&gremium=bau&jahr=2012". Ohne Suchbegriff
 * zeigt "#schlagwort=verkehr" alle Punkte mit diesem Schlagwort und
 * "#antrag=csu" alle Punkte mit einem Antrag dieser Fraktion.
 */
const SEARCH_PAGE_SIZE = 20;
const SEARCH_MIN_LENGTH = 2;
const SEARCH_EXCERPT_LENGTH = 160;

let searchEntries = null;
let searchTags = {};
let searchMotions = {};
let searchRun = 0;

// Groß- und Kleinschreibung, Akzente und "ß" spielen keine Rolle.
const foldText = (text) =>
  text
    .toLowerCase()
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

const searchTerms = (query) => foldText(query).split(/\s+/).filter(Boolean);

/*
 * Findet Suchwörter im Originaltext. Beim Vereinfachen ändert sich die Länge,
 * deshalb merkt sich "origins" zu jedem Zeichen die Stelle im Original.
 */
function findMatches(text, terms) {
  const origins = [];
  let folded = "";
  let position = 0;

  for (const character of text) {
    const part = foldText(character);

    folded += part;
    origins.push(...Array(part.length).fill(position));
    position += character.length;
  }

  origins.push(text.length);

  const ranges = terms
    .flatMap((term) => {
      const found = [];
      let start = folded.indexOf(term);

      while (start !== -1) {
        const last = origins[start + term.length - 1];

        found.push([
          origins[start],
          last + String.fromCodePoint(text.codePointAt(last)).length
        ]);
        start = folded.indexOf(term, start + term.length);
      }

      return found;
    })
    .sort(([first], [second]) => first - second);

  return ranges.reduce((merged, [start, end]) => {
    const previous = merged.at(-1);

    if (previous && start <= previous[1]) {
      previous[1] = Math.max(previous[1], end);
    } else {
      merged.push([start, end]);
    }

    return merged;
  }, []);
}

function createMarkedText(className, text, terms) {
  const element = agendaElement("span", className);
  let position = 0;

  for (const [start, end] of findMatches(text, terms)) {
    element.append(
      text.slice(position, start),
      agendaElement("mark", "", text.slice(start, end))
    );
    position = end;
  }

  element.append(text.slice(position));

  return element;
}

// Ein Ausschnitt um den ersten Treffer, an Wortgrenzen gekürzt.
function searchExcerpt(paragraphs, terms) {
  for (const text of paragraphs) {
    const match = findMatches(text, terms)[0];

    if (match) {
      const from = Math.max(0, match[0] - SEARCH_EXCERPT_LENGTH / 3);
      const start = from > 0 ? text.indexOf(" ", from) + 1 : 0;
      const safeStart = start > match[0] ? match[0] : start;
      const limit = Math.max(safeStart + SEARCH_EXCERPT_LENGTH, match[1]);
      const space = text.lastIndexOf(" ", limit);
      const end =
        limit >= text.length
          ? text.length
          : space >= match[1] ? space : limit;

      return (
        (safeStart > 0 ? "… " : "") +
        text.slice(safeStart, end) +
        (end < text.length ? " …" : "")
      );
    }
  }

  return "";
}

function createSearchEntries(id, agenda) {
  return agenda.items.map((item) => {
    const { background = [], costs = [], decision = [], department = "" } =
      item.proposal ?? {};
    const paragraphs = [...decision, ...background, ...costs];

    return {
      id,
      date: agenda.meeting.date,
      committee: agenda.meeting.committee,
      item,
      paragraphs,
      tags: searchTags[id]?.[item.number] ?? [],
      motions: searchMotions[id]?.[item.number] ?? [],
      folded: foldText(
        [item.title, item.reference ?? "", department, ...paragraphs].join("\n")
      )
    };
  });
}

// Fehlgeschlagene Dateien werden bei der nächsten Suche erneut versucht.
async function loadSearchEntries(ids) {
  searchEntries ??= new Map();

  await Promise.all(
    ids
      .filter((id) => !searchEntries.has(id))
      .map(async (id) => {
        const agenda = await loadOptionalJson(`data/agendas/${id}.json`);

        if (agenda?.items) {
          searchEntries.set(id, createSearchEntries(id, agenda));
        }
      })
  );

  return {
    entries: [...ids]
      .sort()
      .reverse()
      .flatMap((id) => searchEntries.get(id) ?? []),
    missing: ids.filter((id) => !searchEntries.has(id)).length
  };
}

function createSearchResult(
  { id, date, committee, item, paragraphs, tags, motions },
  terms
) {
  const element = agendaElement("li", "search-result");
  const link = agendaElement("a");
  const meta = agendaElement("p", "search-meta");
  const excerpt = searchExcerpt(paragraphs, terms);

  link.href = `?sitzung=${id}#${agendaItemId(item)}`;
  link.append(createMarkedText("", item.title, terms));
  meta.append(
    formatMeetingDate(archiveDate(date), {
      day: "numeric",
      month: "long",
      year: "numeric"
    }),
    " ",
    createCommitteeTag(committee),
    ` ${uiText("search.item", "Punkt")} ${item.number}`
  );

  if (item.reference) {
    meta.append(
      " · ",
      agendaElement("span", "search-reference", item.reference)
    );
  }

  for (const labels of [tags.map(tagLabel), motions.map(motionLabel)]) {
    if (labels.length > 0) {
      meta.append(` · ${labels.join(", ")}`);
    }
  }

  element.append(link, meta);

  if (excerpt) {
    element.append(createMarkedText("search-excerpt", excerpt, terms));
  }

  return element;
}

function renderSearchResults(results, terms) {
  const list = document.getElementById("searchResults");
  const more = document.getElementById("searchMore");

  const showMore = () => {
    const shown = list.children.length;
    const next = results.slice(shown, shown + SEARCH_PAGE_SIZE);

    list.append(...next.map((entry) => createSearchResult(entry, terms)));
    more.hidden = list.children.length >= results.length;

    return list.children[shown];
  };

  list.replaceChildren();
  showMore();
  more.onclick = () => showMore().querySelector("a").focus();
}

function searchStatusText(count, { query, tag, motion }, missing) {
  const texts = query
    ? [
        uiText("search.none", "Keine Treffer für „{query}“."),
        uiText("search.one", "1 Treffer für „{query}“"),
        uiText("search.many", "{count} Treffer für „{query}“")
      ]
    : !tag
    ? [
        uiText("search.motionNone", "Keine Punkte zu „{query}“."),
        uiText("search.motionOne", "1 Punkt zu „{query}“"),
        uiText("search.motionMany", "{count} Punkte zu „{query}“")
      ]
    : [
        uiText("search.tagNone", "Keine Punkte zum Schlagwort „{query}“."),
        uiText("search.tagOne", "1 Punkt zum Schlagwort „{query}“"),
        uiText("search.tagMany", "{count} Punkte zum Schlagwort „{query}“")
      ];
  const text = texts[Math.min(count, 2)];
  const missingText =
    missing > 0
      ? ` ${uiText(
          "search.incomplete",
          "Nicht alle Tagesordnungen konnten geladen werden, es können Treffer fehlen."
        )}`
      : "";

  // Als Funktion, damit Zeichen wie "$&" in der Eingabe nichts auslösen.
  return (
    text
      .replace("{count}", String(count))
      .replace("{query}", () =>
        query || (tag ? tagLabel(tag) : motionLabel(motion))
      ) +
    missingText
  );
}

function readSearchHash() {
  if (!/^#(suche|schlagwort|antrag)=/.test(location.hash)) {
    return null;
  }

  const values = new URLSearchParams(location.hash.slice(1));

  return {
    query: (values.get("suche") ?? "").trim(),
    tag: values.get("schlagwort") ?? "",
    motion: values.get("antrag") ?? "",
    committee: values.get("gremium") ?? "",
    year: values.get("jahr") ?? ""
  };
}

// Das "x" erscheint nur, wenn es etwas zu löschen gibt.
function updateSearchClear() {
  document.getElementById("searchClear").hidden =
    document.getElementById("searchQuery").value === "";
}

async function runSearch(ids) {
  const status = document.getElementById("searchStatus");
  const search = readSearchHash();
  const run = ++searchRun;

  if (
    !search ||
    (search.query.length < SEARCH_MIN_LENGTH && !search.tag && !search.motion)
  ) {
    status.hidden = true;
    renderSearchResults([], []);

    return;
  }

  const fields = document.getElementById("searchForm").elements;

  fields.suche.value = search.query;
  updateSearchClear();

  for (const [name, value] of [
    ["schlagwort", search.tag],
    ["antrag", search.motion],
    ["gremium", search.committee],
    ["jahr", search.year]
  ]) {
    fields[name].value = value;
    // Unbekannte Werte aus der Adresse gelten wie "alle".
    fields[name].selectedIndex = Math.max(0, fields[name].selectedIndex);
  }

  const tag = fields.schlagwort.value;
  const motion = fields.antrag.value;
  const committee = fields.gremium.value;
  const year = fields.jahr.value;

  // Die Adresse nennt nur ein unbekanntes Schlagwort oder eine unbekannte
  // Fraktion: Das wäre sonst eine Liste aller Punkte.
  if (search.query.length < SEARCH_MIN_LENGTH && !tag && !motion) {
    status.hidden = true;
    renderSearchResults([], []);

    return;
  }

  status.textContent = uiText("search.loading", "Suche läuft …");
  status.hidden = false;
  renderSearchResults([], []);

  const { entries, missing } = await loadSearchEntries(ids);

  // Inzwischen wurde neu gesucht.
  if (run !== searchRun) {
    return;
  }

  const terms = searchTerms(search.query);
  const results = entries.filter(
    (entry) =>
      (!tag || entry.tags.includes(tag)) &&
      (!motion || entry.motions.includes(motion)) &&
      (!committee || entry.committee === committee) &&
      (!year || entry.date.startsWith(year)) &&
      terms.every((term) => entry.folded.includes(term))
  );

  status.textContent = searchStatusText(
    results.length,
    { query: search.query, tag, motion },
    missing
  );
  renderSearchResults(results, terms);
  // Schließt auch die Bildschirmtastatur und liest die Trefferzahl vor.
  status.focus({ preventScroll: true });
  // Safari scrollt beim Fokussieren nicht zuverlässig.
  status.scrollIntoView({ block: "nearest" });
}

function setupSearch(ids, { tags = {}, motions = {}, factions = [] }) {
  if (ids.length === 0) {
    return;
  }

  searchTags = tags;
  searchMotions = motions;

  const form = document.getElementById("searchForm");
  const usedTags = [
    ...new Set(Object.values(tags).flatMap((items) => Object.values(items).flat()))
  ].sort((first, second) => tagLabel(first).localeCompare(tagLabel(second), "de"));
  const years = [...new Set(ids.map((id) => id.slice(0, 4)))].sort().reverse();
  const committees = ids.map((id) => ({ committee: id.slice(11) || "council" }));

  form.elements.schlagwort.replaceChildren(
    new Option(uiText("search.allTags", "Alle Schlagwörter"), ""),
    ...usedTags.map((tag) => new Option(tagLabel(tag), tag))
  );
  document.getElementById("searchTagField").hidden = usedTags.length === 0;

  const withMotions = new Set(
    Object.values(motions).flatMap((items) => Object.values(items).flat())
  );

  form.elements.antrag.replaceChildren(
    new Option(uiText("search.allMotions", "Alle Punkte"), ""),
    ...factions
      .filter(({ id }) => withMotions.has(id))
      .map(({ id, shortName }) => new Option(shortName, id))
  );
  document.getElementById("searchMotionField").hidden =
    form.elements.antrag.length < 2;
  form.elements.gremium.replaceChildren(...committeeOptions(committees));
  form.elements.jahr.replaceChildren(
    new Option(uiText("search.allYears", "Alle Jahre"), ""),
    ...years.map((year) => new Option(year, year))
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const field = form.elements.suche;

    if (
      !field.value.trim() &&
      !form.elements.schlagwort.value &&
      !form.elements.antrag.value
    ) {
      field.setCustomValidity(
        uiText(
          "search.required",
          "Bitte einen Suchbegriff, ein Schlagwort oder eine Fraktion angeben."
        )
      );
      field.reportValidity();

      return;
    }

    const values = new URLSearchParams();

    for (const [name, value] of new FormData(form)) {
      if (value.trim()) {
        values.set(name, value.trim());
      }
    }

    // Gleiche Suche noch einmal: Die Adresse ändert sich nicht.
    if (location.hash === `#${values}`) {
      runSearch(ids);
    } else {
      location.hash = String(values);
    }
  });
  form.elements.suche.addEventListener("input", updateSearchClear);
  // Sonst bliebe das Formular nach der Meldung gesperrt.
  form.addEventListener("input", () =>
    form.elements.suche.setCustomValidity("")
  );
  document.getElementById("searchClear").addEventListener("click", () => {
    form.elements.suche.value = "";
    updateSearchClear();

    // Ohne "#" in der Adresse springt die Seite nicht nach oben.
    if (readSearchHash()) {
      history.pushState(null, "", location.pathname + location.search);
      runSearch(ids);
    }

    form.elements.suche.focus();
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === "" || readSearchHash()) {
      runSearch(ids);
    }
  });
  // Der Browser kann das Feld beim Zurückgehen selbst gefüllt haben.
  updateSearchClear();
  document.getElementById("search").hidden = false;

  if (readSearchHash()) {
    runSearch(ids);
  }
}
