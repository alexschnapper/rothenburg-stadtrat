/*
 * Suche über alle eingepflegten Tagesordnungen. Sie läuft im Browser und lädt
 * die Dateien erst bei der ersten Suche. Der Suchbegriff steht hinter dem "#",
 * damit er verlinkbar ist, aber nie beim Server ankommt:
 * "sitzungen.html#suche=Stadion&gremium=bau&jahr=2012". Ohne Suchbegriff
 * zeigt "#schlagwort=verkehr" alle Punkte mit diesem Schlagwort und
 * "#antrag=csu" alle Punkte mit einem Antrag dieser Fraktion,
 * "#ergebnis=gegenstimmen" alle Punkte mit Gegenstimmen.
 */
const SEARCH_PAGE_SIZE = 20;
const SEARCH_MIN_LENGTH = 2;
const SEARCH_EXCERPT_LENGTH = 160;

let searchEntries = null;
let searchTags = {};
let searchMotions = {};
let searchResolutionIds = [];
let searchRun = 0;
let searchYearPicker = null;

// Groß- und Kleinschreibung, Akzente und "ß" spielen keine Rolle.
const foldText = (text) =>
  text
    .toLowerCase()
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

/*
 * Nennt eine Zeile des Ergebnisses Gegenstimmen? Ob ein Punkt angenommen oder
 * abgelehnt wurde, leitet die Seite daraus nicht ab.
 */
const isOpposed = (line) =>
  /\b[1-9]\d*\s+Gegenstimme|sprechen sich gegen/i.test(line);

const hasOpposition = ({ result }) => result.some(isOpposed);

// Auswahl "Ergebnis": Wert in der Adresse, Beschriftung und Bedingung
const SEARCH_OUTCOMES = {
  beschluss: {
    label: () => uiText("search.outcomeAny", "Beschluss eingepflegt"),
    matches: ({ votes }) => votes.length > 0
  },
  gegenstimmen: {
    label: () => uiText("search.outcomeOpposed", "Mit Gegenstimmen"),
    matches: ({ votes }) => votes.some(hasOpposition)
  },
  geaendert: {
    label: () => uiText("search.outcomeChanged", "Anders als vorgeschlagen"),
    matches: ({ isChanged }) => isChanged
  }
};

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
  const element = createElement("span", className);
  let position = 0;

  for (const [start, end] of findMatches(text, terms)) {
    element.append(
      text.slice(position, start),
      createElement("mark", "", text.slice(start, end))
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

function createSearchEntries(id, agenda, resolutions) {
  return agenda.items.map((item) => {
    const { background = [], costs = [], decision = [], department = "" } =
      item.proposal ?? {};
    const votes = resolutions[item.number] ?? [];
    const change = resolutionChange(votes, decision);
    const paragraphs = [
      // Gleicher Wortlaut wie im Vorschlag: einmal genügt.
      ...(change === "unchanged" ? [] : votes.flatMap(({ text }) => text)),
      ...decision,
      ...background,
      ...costs
    ];

    return {
      id,
      date: agenda.meeting.date,
      committee: agenda.meeting.committee,
      item,
      paragraphs,
      votes,
      isChanged: change === "changed",
      tags: searchTags[id]?.[item.number] ?? [],
      motions: searchMotions[id]?.[item.number] ?? [],
      folded: foldText(
        [
          item.title,
          item.reference ?? "",
          department,
          ...paragraphs,
          ...votes.flatMap(({ result }) => result)
        ].join("\n")
      )
    };
  });
}

// Fehlgeschlagene Dateien werden bei der nächsten Suche erneut versucht.
async function loadSearchEntries(ids) {
  searchEntries ??= new Map();

  await Promise.all(
    ids
      .filter((id) => !searchEntries.get(id)?.isComplete)
      .map(async (id) => {
        const [agenda, resolutions] = await Promise.all([
          readOptionalJson(`data/agendas/${id}.json`),
          searchResolutionIds.includes(id)
            ? readOptionalJson(`data/resolutions/${id}.json`)
            : {}
        ]);

        if (agenda?.items) {
          // Ohne Beschlüsse bleibt wenigstens die Tagesordnung durchsuchbar.
          searchEntries.set(id, {
            entries: createSearchEntries(id, agenda, resolutions ?? {}),
            isComplete: Boolean(resolutions)
          });
        }
      })
  );

  return {
    entries: [...ids]
      .sort()
      .reverse()
      .flatMap((id) => searchEntries.get(id)?.entries ?? []),
    missing: ids.filter((id) => !searchEntries.get(id)?.isComplete).length
  };
}

// Ergebnis im Wortlaut, bei mehreren Abstimmungen nur die Anzahl
function searchOutcome({ votes, isChanged }) {
  const opposed = votes.filter(hasOpposition).length;
  const result =
    votes.length > 1
      ? voteSummary(votes) +
        (opposed === votes.length
          ? uiText("search.votesAllOpposed", ", alle mit Gegenstimmen")
          : opposed > 0
          ? uiText("search.votesOpposed", ", davon {count} mit Gegenstimmen")
              .replace("{count}", String(opposed))
          : "")
      : votes[0].result.join(" · ") ||
        uiText("agenda.voteMissing", "im Original nicht angegeben");

  return (
    `${uiText("agenda.voteLabel", "Ergebnis:")} ${result}` +
    (isChanged
      ? ` · ${uiText("search.changed", "anders als vorgeschlagen")}`
      : "")
  );
}

function createSearchResult(
  { id, date, committee, item, paragraphs, votes, isChanged, tags, motions },
  terms
) {
  const element = createElement("li", "search-result");
  const link = createElement("a");
  const meta = createElement("p", "search-meta");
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
      createElement("span", "search-reference", item.reference)
    );
  }

  for (const labels of [tags.map(tagLabel), motions.map(motionLabel)]) {
    if (labels.length > 0) {
      meta.append(` · ${labels.join(", ")}`);
    }
  }

  element.append(link, meta);

  if (votes.length > 0) {
    element.append(
      createMarkedText(
        "search-outcome",
        searchOutcome({ votes, isChanged }),
        terms
      )
    );
  }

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

function searchStatusText(count, { query, tag, motion, outcome }, missing) {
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
        query ||
        (tag
          ? tagLabel(tag)
          : motion ? motionLabel(motion) : SEARCH_OUTCOMES[outcome].label())
      ) +
    missingText
  );
}

function readSearchHash() {
  if (!/^#(suche|schlagwort|antrag|ergebnis)=/.test(location.hash)) {
    return null;
  }

  const values = new URLSearchParams(location.hash.slice(1));

  return {
    query: (values.get("suche") ?? "").trim(),
    tag: values.get("schlagwort") ?? "",
    motion: values.get("antrag") ?? "",
    outcome: values.get("ergebnis") ?? "",
    committee: values.get("gremium") ?? "",
    year: values.get("jahr") ?? ""
  };
}

/*
 * Die Felder heißen wie in der Adresse: suche, schlagwort, antrag, ergebnis,
 * gremium und jahr.
 */
const searchForm = () =>
  /** @type {HTMLFormElement & { elements: Record<string, any> }} */ (
    document.getElementById("searchForm")
  );

// Das "x" erscheint nur, wenn es etwas zu löschen gibt.
function updateSearchClear() {
  document.getElementById("searchClear").hidden =
    /** @type {HTMLInputElement} */ (document.getElementById("searchQuery"))
      .value === "";
}

async function runSearch(ids) {
  const status = document.getElementById("searchStatus");
  const search = readSearchHash();
  const run = ++searchRun;

  if (
    !search ||
    (search.query.length < SEARCH_MIN_LENGTH &&
      !search.tag &&
      !search.motion &&
      !search.outcome)
  ) {
    status.hidden = true;
    renderSearchResults([], []);

    return;
  }

  const fields = searchForm().elements;

  fields.suche.value = search.query;
  updateSearchClear();

  for (const [name, value] of [
    ["schlagwort", search.tag],
    ["antrag", search.motion],
    ["ergebnis", search.outcome],
    ["gremium", search.committee]
  ]) {
    fields[name].value = value;
    // Unbekannte Werte aus der Adresse gelten wie "alle".
    fields[name].selectedIndex = Math.max(0, fields[name].selectedIndex);
  }

  searchYearPicker.set(search.year);
  fields.jahr.value = searchYearPicker.getValue();

  const tag = fields.schlagwort.value;
  const motion = fields.antrag.value;
  const outcome = fields.ergebnis.value;
  const committee = fields.gremium.value;
  const year = fields.jahr.value;

  // Die Adresse nennt nur unbekannte Werte: Das wäre sonst eine Liste aller
  // Punkte.
  if (
    search.query.length < SEARCH_MIN_LENGTH &&
    !tag &&
    !motion &&
    !outcome
  ) {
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
      (!outcome || SEARCH_OUTCOMES[outcome].matches(entry)) &&
      (!committee || entry.committee === committee) &&
      (!year || entry.date.startsWith(year)) &&
      terms.every((term) => entry.folded.includes(term))
  );

  status.textContent = searchStatusText(
    results.length,
    { query: search.query, tag, motion, outcome },
    missing
  );
  renderSearchResults(results, terms);
  // Schließt auch die Bildschirmtastatur und liest die Trefferzahl vor.
  status.focus({ preventScroll: true });
  // Safari scrollt beim Fokussieren nicht zuverlässig.
  status.scrollIntoView({ block: "nearest" });
}

function setupSearch(
  ids,
  { tags = {}, motions = {}, factions = [], resolutionIds = [] }
) {
  if (ids.length === 0) {
    return;
  }

  searchTags = tags;
  searchMotions = motions;
  searchResolutionIds = resolutionIds;

  const form = searchForm();
  const usedTags = [
    ...new Set(Object.values(tags).flatMap((items) => Object.values(items).flat()))
  ].sort((first, second) => tagLabel(first).localeCompare(tagLabel(second), "de"));
  const years = [...new Set(ids.map((id) => id.slice(0, 4)))].sort();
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
  form.elements.ergebnis.replaceChildren(
    new Option(uiText("search.allOutcomes", "Alle Punkte"), ""),
    ...Object.entries(SEARCH_OUTCOMES).map(
      ([value, { label }]) => new Option(label(), value)
    )
  );
  document.getElementById("searchOutcomeField").hidden =
    resolutionIds.length === 0;
  form.elements.gremium.replaceChildren(...committeeOptions(committees));
  searchYearPicker = createYearPicker(document.getElementById("searchYear"), {
    label: uiText("search.yearLabel", "Jahr"),
    years,
    allLabel: uiText("search.allYears", "Alle Jahre"),
    hasArrows: false,
    onChange: (year) => {
      form.elements.jahr.value = year;
    }
  });
  searchYearPicker.set("");
  form.elements.jahr.value = "";
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const field = form.elements.suche;

    if (
      !field.value.trim() &&
      !form.elements.schlagwort.value &&
      !form.elements.antrag.value &&
      !form.elements.ergebnis.value
    ) {
      field.setCustomValidity(
        uiText(
          "search.required",
          "Bitte gib einen Suchbegriff, ein Schlagwort, eine Fraktion oder ein Ergebnis an."
        )
      );
      field.reportValidity();

      return;
    }

    const values = new URLSearchParams();

    for (const [name, value] of new FormData(form)) {
      const text = String(value).trim();

      if (text) {
        values.set(name, text);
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
