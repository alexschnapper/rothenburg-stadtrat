/*
 * Karte der Vorhaben: Orte aus data/project-places.json auf der eigenen
 * Grundkarte aus data/project-map.json, gezeichnet von project-map-view.js.
 * Die Liste darunter enthält alles, was die Karte zeigt.
 */
// Spalten der Beträge: Ergebnis, Plan, Entwurf und drei Jahre Finanzplanung
const COLUMN_KINDS = ["result", "plan", "draft", "forecast", "forecast", "forecast"];
const PLANNED_COLUMNS = [2, 3, 4, 5];
const PLAY_INTERVAL = 1600;

const sumColumn = (projects, field, column) =>
  projects.reduce((sum, project) => sum + project[field][column], 0);

// Vorhaben mit geplanten Ausgaben im neuesten Haushalt, nach Orten
function groupProjects({ documents }, { places, projects }) {
  const { year, projects: all } = documents.at(-1);
  const assigned = projects[year] ?? {};
  const planned = rankProjects(all, PLANNED_COLUMNS);
  const sites = places
    .filter(({ lat }) => lat !== null)
    .map((place) => {
      const matches = planned.filter(({ id }) =>
        assigned[id]?.includes(place.id)
      );

      return {
        ...place,
        projects: matches,
        total: sumExpenses(matches),
        yearly: PLANNED_COLUMNS.map((column) =>
          sumColumn(matches, "spending", column)
        )
      };
    })
    .filter(({ projects: matches }) => matches.length > 0)
    .sort((first, second) => second.total - first.total)
    .map((place, index) => ({ ...place, number: index + 1 }));
  const shown = new Set(
    sites.flatMap(({ projects: matches }) => matches.map(({ id }) => id))
  );

  return {
    year,
    years: PLANNED_COLUMNS.map((column) => year + column - 2),
    planned,
    sites,
    located: planned.filter(({ id }) => shown.has(id)),
    unlocated: planned.filter(({ id }) => !shown.has(id))
  };
}

function createProjectEntries(projects) {
  return createElement(
    "ul",
    "place-projects",
    ...projects.map(({ name, expenses, income, page }) =>
      createElement(
        "li",
        "",
        name,
        createElement(
          "small",
          "",
          `Ausgaben ${formatEuro(expenses)}` +
          (income > 0 ? `, geplante Zuschüsse ${formatEuro(income)}` : "") +
          ` · PDF-Seite ${page}`
        )
      )
    )
  );
}

/* Auswahl: Jahr, Bereich und Ort */

const mapState = {
  year: null,
  // Eintrag aus CATEGORIES oder null
  category: null,
  map: null,
  site: null,
  found: new Set(),
  sites: [],
  years: [],
  items: {}
};

const isShown = (project) =>
  !mapState.category || categoryOf(project) === mapState.category;

function siteAmount({ projects }) {
  const index = mapState.years.indexOf(mapState.year);

  return projects
    .filter(isShown)
    .reduce(
      (sum, project) =>
        sum +
        (index < 0
          ? project.expenses
          : project.spending[PLANNED_COLUMNS[index]]),
      0
    );
}

const visibleSites = () =>
  mapState.sites.filter(({ projects }) => projects.some(isShown));

function describePeriod() {
  const { year, years } = mapState;

  return year ? String(year) : `${years[0]} bis ${years.at(-1)}`;
}

// Der Bereich mit den höchsten Ausgaben bestimmt Farbe und Piktogramm.
// Bücherei und Musikschule haben in der Kultur ein eigenes Zeichen.
function siteCategory({ projects, icon }) {
  const category = mapState.category ?? categoryOf(projects[0]);

  return icon && category.id === "culture"
    ? { ...category, icon: PLACE_ICONS[icon].icon }
    : category;
}

// Passt Karte, Zusammenfassung und Fortschritt an die Auswahl an.
function updateMap() {
  const visible = visibleSites();
  const maximum = Math.max(...mapState.sites.map(({ total }) => total));
  const amounts = new Map(
    visible.map((site) => [site.id, Math.max(siteAmount(site), 0)])
  );

  mapState.map.update(
    new Map(
      visible.map((site) => {
        const amount = amounts.get(site.id);
        const category = siteCategory(site);
        const isFound = mapState.found.has(site.id);

        return [
          site.id,
          {
            amount,
            category,
            isFound,
            isSelected: site === mapState.site,
            text: `${describePeriod()}: ${formatEuro(amount)}`,
            description:
              `${site.name}, ${category.name}, ` +
              `${site.projects.length} Vorhaben, ` +
              `${describePeriod()}: ${formatEuro(amount)}` +
              (isFound ? ", schon angesehen" : "")
          }
        ];
      })
    ),
    maximum
  );

  const active = visible.filter(({ id }) => amounts.get(id) > 0);
  const projects = new Set(
    active.flatMap((site) => site.projects.filter(isShown).map(({ id }) => id))
  );
  const total = active.reduce((sum, { id }) => sum + amounts.get(id), 0);

  document.getElementById("mapSummary").textContent = mapState.year
    ? `${mapState.year}: ${formatMillions(total)} an ` +
      `${active.length} ${active.length === 1 ? "Ort" : "Orten"}.`
    : `${projects.size} Vorhaben an ${active.length} Orten, zusammen ` +
      `${formatMillions(total, 1)} von ${mapState.years[0]} bis ${mapState.years.at(-1)}.`;

  const progress = document.getElementById("tourProgress");
  const count = mapState.found.size;

  progress.max = mapState.sites.length;
  progress.value = count;
  document.getElementById("tourText").textContent =
    count === mapState.sites.length
      ? `Alle ${count} Orte angesehen`
      : `Schon angesehen: ${count} von ${mapState.sites.length} Orten`;
}

// Piktogramme und Namen der Bereiche, zu denen die Vorhaben gehören
function createCategoryList({ projects, icon }) {
  return createElement(
    "p",
    "place-categories",
    ...[...new Set(projects.map(categoryOf))].map((category) =>
      createElement(
        "span",
        "place-category",
        icon && category.id === "culture" && createCategoryIcon(PLACE_ICONS[icon]),
        createCategoryIcon(category),
        category.name
      )
    )
  );
}

// Kleine Beträge in Tausend Euro, sonst stünde überall 0,00.
function createSiteChart(site) {
  const groups = COLUMN_KINDS.map((kind, column) => ({
    year: mapState.years[0] + column - 2,
    columns: [
      { kind, value: sumColumn(site.projects, "spending", column) }
    ]
  }));
  const isSmall = groups.every(({ columns: [{ value }] }) => value < 1e5);
  const block = createColumnChart(
    "Ausgaben je Jahr",
    groups,
    mapState.year ?? mapState.years[0],
    isSmall
      ? { unit: "in Tausend Euro", divisor: 1000, format: formatEuro }
      : { ...MILLIONS, unit: "in Mio. Euro" }
  );

  block
    .querySelector(".chart")
    .before(createKindLegend([...new Set(COLUMN_KINDS)]));
  block.append(
    createValueTable(
      `${site.name}: Ausgaben und Zuschüsse in Euro`,
      ["Jahr", "Ausgaben", "Zuschüsse"],
      groups.map(({ year, columns: [{ kind, value }] }, column) => [
        `${year} (${KIND_LABELS[kind]})`,
        formatNumber(value),
        formatNumber(sumColumn(site.projects, "grants", column))
      ])
    )
  );

  return block;
}

// Nur Tagesordnungen auf dieser Website, keine Links zum Ratsinformationssystem
function createSiteItems({ id }) {
  const { items = [], matches = 0, search = "" } = mapState.items[id] ?? {};
  const heading = createElement("h4", "", "Im Stadtrat und in den Ausschüssen");

  if (matches === 0) {
    return createElement(
      "div",
      "",
      heading,
      createElement(
        "p",
        "",
        "In den eingepflegten Tagesordnungen kommt dieser Ort nicht vor."
      )
    );
  }

  const link = createElement(
    "a",
    "",
    matches === 1
      ? `Suche nach „${search}“: 1 Punkt`
      : `Suche nach „${search}“: alle ${matches} Punkte`
  );

  link.href = `sitzungen.html#${new URLSearchParams({ suche: search })}`;

  return createElement(
    "div",
    "",
    heading,
    createElement(
      "ul",
      "place-items",
      ...items.map(({ meeting, date, committee, number, title, isLinked }) => {
        const item = createElement("a", "", title);

        item.href = `sitzungen.html?sitzung=${meeting}#top-${number}`;

        return createElement(
          "li",
          "",
          item,
          createElement(
            "small",
            "",
            `${formatBudgetDate(date)} · ${committee}, Punkt ${number}` +
              (isLinked ? " · nennt das Vorhaben im Haushalt" : "")
          )
        );
      })
    ),
    createElement("p", "", link)
  );
}

function createSiteDetails(site) {
  const all = mapState.sites.reduce((sum, { total }) => sum + total, 0);

  return [
    createElement(
      "h3",
      "",
      site.name,
      ...(site.note
        ? [createElement("small", "", `Ungefähr: ${site.note}`)]
        : [])
    ),
    createCategoryList(site),
    createElement(
      "p",
      "place-facts",
      createElement("strong", "", formatEuro(site.total)),
      ` von ${mapState.years[0]} bis ${mapState.years.at(-1)}. ` +
        `Platz ${site.number} von ${mapState.sites.length}, ` +
        `${site.total / all < 0.001 ? "unter 0,1\u00a0%" : formatShare(site.total, all)} der Ausgaben auf der Karte.`
    ),
    createElement(
      "div",
      "place-columns",
      createSiteChart(site),
      createElement(
        "div",
        "",
        createElement("h4", "", "Vorhaben"),
        createProjectEntries(site.projects),
        createSiteItems(site)
      )
    )
  ];
}

function selectSite(site, isAnnounced = false) {
  mapState.site = site;

  const details = document.getElementById("placeDetails");

  if (site) {
    mapState.found.add(site.id);
    details.replaceChildren(...createSiteDetails(site));
  } else {
    details.replaceChildren(
      createElement(
        "p",
        "",
        "Wähle einen Ort auf der Karte oder lass dir einen zufälligen zeigen."
      )
    );
  }

  // Der Link zum gewählten Ort lässt sich so teilen.
  history.replaceState(
    null,
    "",
    site ? `#ort=${site.id}` : location.pathname + location.search
  );
  document.getElementById("placeStatus").textContent =
    site && isAnnounced
      ? `${site.name}, ${formatEuro(site.total)}. Einzelheiten stehen nach der Karte.`
      : "";
  updateMap();

  if (site) {
    mapState.map.focusSite(site);
  } else {
    mapState.map.hideLabel();
  }
}

/*
 * Holt die Karte ins Bild: auf breiten Seiten ab der Jahresauswahl, auf
 * schmalen ab der Karte, damit darunter noch der Name des Orts zu sehen ist.
 */
function mapStart() {
  const isNarrow = matchMedia("(max-width: 900px)").matches;

  return document.getElementById(isNarrow ? "projectMap" : "mapFilters");
}

function scrollToMap() {
  mapStart().scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth"
  });
}

// Bewegt die Seite nur, wenn Karte oder Angaben nicht gut zu sehen sind.
function revealPlace() {
  const { top } = mapStart().getBoundingClientRect();
  const { bottom } = document
    .querySelector("#placeDetails h3")
    .getBoundingClientRect();

  if (top < 0 || top > innerHeight * 0.3 || bottom > innerHeight * 0.9) {
    scrollToMap();
  }
}

function showOnMap(site) {
  chooseCategory(null);
  selectSite(site, true);
  scrollToMap();
}

/* Knöpfe über und unter der Karte */

const categoryButtons = new Map();
const playButton = createElement("button", "archive-chip play-button", "Abspielen");
let yearPicker = null;
let playTimer = 0;

function chooseCategory(category) {
  mapState.category = category;

  for (const [value, button] of categoryButtons) {
    button.setAttribute("aria-pressed", String(value === category));
  }
}

function chooseYear(year) {
  mapState.year = year;
  yearPicker.set(year ?? "");
  updateMap();
}

function stopPlaying() {
  clearInterval(playTimer);
  playTimer = 0;
  playButton.textContent = "Abspielen";
  playButton.classList.remove("is-playing");
}

// Zeigt die Jahre nacheinander und am Ende wieder alle zusammen.
function togglePlaying() {
  if (playTimer) {
    stopPlaying();
    return;
  }

  const steps = [...mapState.years, null];
  const next = () => {
    chooseYear(steps.shift());

    if (steps.length === 0) {
      stopPlaying();
    }
  };

  playButton.textContent = "Anhalten";
  playButton.classList.add("is-playing");
  playTimer = setInterval(next, PLAY_INTERVAL);
  next();
}

function createCategoryFilter() {
  const used = CATEGORIES.filter((category) =>
    mapState.sites.some(({ projects }) =>
      projects.some((project) => categoryOf(project) === category)
    )
  );
  const group = createElement(
    "div",
    "view-switch",
    createElement("span", "view-switch-label", "Bereich"),
    ...[null, ...used].map((category) => {
      const button = createElement(
        "button",
        "archive-chip view-button",
        category && createCategoryIcon(category),
        category?.name ?? "Alle Bereiche"
      );

      button.type = "button";
      button.addEventListener("click", () => {
        chooseCategory(category);
        updateMap();
      });
      categoryButtons.set(category, button);

      return button;
    })
  );

  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Bereich");
  chooseCategory(null);

  return group;
}

/* Legende */

// Muster wie auf der Karte, 34 mal 34 Punkte
function createLegendSample(className, ...shapes) {
  return createSvgElement(
    "svg",
    {
      class: `project-map-sample ${className}`,
      viewBox: "-17 -17 34 34",
      "aria-hidden": "true",
      focusable: "false"
    },
    ...shapes.map(([name, attributes]) => createSvgElement(name, attributes))
  );
}

function createLegend() {
  const disc = ["circle", { class: "map-disc", r: 10 }];
  const createItem = (...content) => createElement("li", "", ...content);
  const createList = (title, items) => {
    const list = createElement("ul", "", ...items);

    list.setAttribute("role", "list");

    return createElement("div", "", createElement("h3", "", title), list);
  };
  const legend = createElement(
    "details",
    "map-legend",
    createElement("summary", "", "Legende: Was die Zeichen bedeuten"),
    createElement(
      "div",
      "map-legend-lists",
      createList(
        "Bereiche",
        [...categoryButtons.keys()].filter(Boolean).flatMap((category) => [
          createItem(createCategoryIcon(category), category.name),
          ...(category.id === "culture"
            ? Object.values(PLACE_ICONS).map((entry) =>
                createItem(createCategoryIcon(entry), `${entry.name} (Kultur)`)
              )
            : [])
        ])
      ),
      createList("Zeichen", [
        createItem(
          createLegendSample("", ["circle", { class: "map-halo", r: 15 }]),
          "Großer Kreis: hohe geplante Ausgaben. Kleine Beträge verschwinden hinter dem Zeichen."
        ),
        createItem(
          createLegendSample("slice-rest is-chosen", disc),
          "Dunkler Rand, größer und pulsierend: gewählter Ort"
        ),
        createItem(
          createLegendSample("slice-rest is-empty", disc),
          "Gestrichelt: im gewählten Jahr nichts geplant"
        ),
        createItem(
          createLegendSample("slice-rest is-found", disc, [
            "path",
            { class: "map-check", d: "M3-9l4 4 8-9" }
          ]),
          "Haken: schon angesehen"
        ),
        createItem(
          createLegendSample(
            "slice-rest map-pointer",
            ["line", { x1: -12, y1: 12, x2: 5, y2: -5 }],
            ["circle", { cx: -12, cy: 12, r: 3 }],
            ["circle", { class: "map-disc", cx: 5, cy: -5, r: 9 }]
          ),
          "Punkt mit Linie: genaue Lage, wenn es an der Stelle zu eng ist"
        )
      ]),
      createList(
        "Karte",
        [
          ["river", "Tauber"],
          ["wall", "Stadtmauer"],
          ["rail", "Bahn"],
          ["major", "größere Straße"]
        ].map(([layer, name]) =>
          createItem(
            createLegendSample("", [
              "path",
              { class: `map-${layer}`, d: "M-15 0h30" }
            ]),
            name
          )
        )
      )
    )
  );

  // Auf schmalen Seiten zunächst zu, damit die Angaben zum Ort nah bleiben.
  legend.open = !matchMedia("(max-width: 900px)").matches;
  document.getElementById("mapLegend").append(legend);
}

function setupControls() {
  const picker = createElement("div");

  picker.id = "mapYear";
  yearPicker = createYearPicker(picker, {
    label: "Jahr",
    years: mapState.years,
    allLabel: "Alle Jahre",
    isUpcoming: true,
    onChange: (year) => {
      stopPlaying();
      chooseYear(year || null);
    }
  });
  yearPicker.set("");

  const hint = createElement(
    "p",
    "map-hint",
    `„Abspielen“ zeigt die Jahre ${mapState.years[0]} bis ${mapState.years.at(-1)} nacheinander. ` +
      "Die Kreise wachsen oder schrumpfen dabei mit den geplanten Ausgaben."
  );

  hint.id = "playHint";
  playButton.setAttribute("aria-describedby", hint.id);
  playButton.type = "button";
  playButton.addEventListener("click", togglePlaying);
  document.getElementById("mapFilters").append(
    createElement(
      "div",
      "view-switch",
      createElement("span", "view-switch-label", "Jahr"),
      picker,
      playButton
    ),
    hint,
    createCategoryFilter()
  );
  createLegend();

  const step = (offset) => () => {
    const visible = visibleSites();
    const index = visible.indexOf(mapState.site);
    const start = index < 0 && offset < 0 ? 0 : index;

    selectSite(visible.at((start + offset) % visible.length), true);
    revealPlace();
  };
  // Noch nicht angesehene Orte zuerst
  const surprise = () => {
    const others = visibleSites().filter((site) => site !== mapState.site);
    const fresh = others.filter(({ id }) => !mapState.found.has(id));
    const pool = fresh.length > 0 ? fresh : others;

    if (pool.length > 0) {
      selectSite(pool[Math.floor(Math.random() * pool.length)], true);
      revealPlace();
    }
  };

  document.getElementById("tourButtons").append(
    ...[
      ["Vorheriger Ort", step(-1)],
      ["Nächster Ort", step(1)],
      ["Zufälliger Ort", surprise]
    ].map(([name, listener]) => {
      const button = createElement("button", "archive-chip", name);

      button.type = "button";
      button.addEventListener("click", listener);

      return button;
    })
  );
}

function selectFromHash() {
  const id = new URLSearchParams(location.hash.slice(1)).get("ort");
  const site = mapState.sites.find((entry) => entry.id === id);

  if (site) {
    selectSite(site, true);
  }
}

function createSiteButton(site) {
  const button = createElement(
    "button",
    "archive-chip",
    "Mehr zu diesem Ort",
    createElement("span", "visually-hidden", `: ${site.name}`)
  );

  button.type = "button";
  button.addEventListener("click", () => showOnMap(site));

  return button;
}

const countProjects = ({ length }) => `${length} Vorhaben`;

function renderSites(sites, city) {
  const list = document.getElementById("placeList");

  list.append(
    ...sites.map((site) => {
      const heading = createElement("h3", "", site.name);

      if (site.note) {
        heading.append(createElement("small", "", `Ungefähr: ${site.note}`));
      }

      if (!isInView(city, site)) {
        heading.append(
          createElement("small", "", "Liegt außerhalb der Karte.")
        );
      }

      return createElement(
        "li",
        "",
        heading,
        createCategoryList(site),
        createProjectEntries(site.projects),
        createSiteButton(site)
      );
    })
  );
  setupEntryViews(document.getElementById("placeViews"), {
    title: "Alle Orte",
    restName: "weitere Orte",
    list,
    entries: sites.map((site) => ({
      name: site.name,
      note: countProjects(site.projects),
      value: site.total,
      createContent: () => [
        createCategoryList(site),
        createProjectEntries(site.projects),
        createSiteButton(site)
      ]
    }))
  });
}

/* Diagramme zu allen Vorhaben */

function renderCharts(planned, years) {
  // Was zu keinem Bereich der Karte gehört, steht unter "Weitere Bereiche".
  const areas = [...CATEGORIES, { name: "Verwaltung, Sicherheit, Erholung" }]
    .map((category) => {
      const projects = planned.filter((project) =>
        category.pattern
          ? category.pattern.test(project.id)
          : !categoryOf(project)
      );

      return { ...category, projects, value: sumExpenses(projects) };
    })
    .filter(({ value }) => value > 0)
    .sort((first, second) => second.value - first.value);
  const total = sumExpenses(planned);
  const isLarge = ({ value, pattern }) => pattern && value / total >= 0.03;
  const small = areas.filter((area) => !isLarge(area));
  const slices = areas.filter(isLarge).map(({ name, className, projects, value }) => ({
    name,
    note: `${projects.length} Vorhaben`,
    value,
    className,
    createContent: () => [
      createProjectEntries(projects.slice(0, 5)),
      ...(projects.length > 5
        ? [createElement("p", "", describeMore(projects.slice(5)))]
        : [])
    ]
  }));

  if (small.length > 0) {
    slices.push(
      createRestSlice(
        "Weitere Bereiche",
        small.map(({ name }) => name).join(", "),
        small.reduce((sum, { value }) => sum + value, 0),
        () =>
          small.map(({ name, value }) =>
            createElement("li", "", `${name}: ${formatMillions(value)}`)
          )
      )
    );
  }

  const block = createColumnChart(
    "Ausgaben je Jahr",
    years.map((year, index) => ({
      year,
      columns: [
        {
          kind: COLUMN_KINDS[PLANNED_COLUMNS[index]],
          value: sumColumn(planned, "spending", PLANNED_COLUMNS[index])
        }
      ]
    })),
    years[0]
  );

  block.querySelector(".chart").before(createKindLegend(["draft", "plan", "forecast"]));
  block.append(
    createValueTable(
      "Alle Vorhaben: Ausgaben in Euro",
      ["Jahr", "Ausgaben"],
      years.map((year, index) => [
        String(year),
        formatNumber(sumColumn(planned, "spending", PLANNED_COLUMNS[index]))
      ])
    )
  );
  document.getElementById("projectShares").append(
    createRingChart(slices, {
      formatValue: (value) => formatMillions(value),
      formatTotal: (total) => [formatNumber(total / 1e6, 2), "Mio. €"]
    })
  );
  document.getElementById("projectYears").append(block);
}

const describeMore = (projects) =>
  `Dazu ${projects.length === 1 ? "kommt 1 weiteres" : `kommen ${projects.length} weitere`} ` +
  `Vorhaben mit zusammen ${formatMillions(sumExpenses(projects))}.`;

function renderProjectMap(investments, places, map, items) {
  const { years, planned, sites, unlocated } = groupProjects(
    investments,
    places
  );
  const [city, oldTown] = map.views;

  Object.assign(mapState, { sites, years, items: items ?? {} });
  mapState.map = createProjectMap(document.getElementById("projectMap"), {
    city,
    oldTown,
    sites: sites.filter((site) => isInView(city, site)),
    onSelect: (site, isPointer) => {
      selectSite(site);

      if (isPointer) {
        revealPlace();
      }
    }
  });
  setupControls();
  renderSites(sites, city);
  renderCharts(planned, years);
  setupQuiz(sites, years, showOnMap);

  document.getElementById("unlocatedSummary").textContent =
    `${unlocated.length} Vorhaben mit zusammen ` +
    `${formatMillions(sumExpenses(unlocated), 1)} betreffen mehrere Orte, ` +
    "haben keinen festen Ort oder er ist nicht bekannt.";
  setupEntryViews(document.getElementById("unlocatedList"), {
    title: "Vorhaben ohne Ort",
    restName: "weitere Vorhaben",
    entries: unlocated.map((project) => ({
      name: project.name,
      note: categoryOf(project)?.name ?? "Weitere Bereiche",
      value: project.expenses,
      createContent: () => [createProjectEntries([project])]
    }))
  });

  if (location.hash.startsWith("#ort=")) {
    selectFromHash();
  }

  if (!mapState.site) {
    const { hash } = location;

    selectSite(null);
    // Ein Sprungziel wie "#listTitle" bleibt in der Adresse.
    history.replaceState(null, "", hash || location.href);
  }

  window.addEventListener("hashchange", selectFromHash);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      stopPlaying();
      selectSite(null);
    }
  });
}

async function initProjectMap() {
  try {
    const [investments, places, map, items] = await Promise.all([
      ...["investments", "project-places", "project-map"].map((name) =>
        loadJson(`data/${name}.json`)
      ),
      // Ohne diese Datei entfallen nur die Links zu den Tagesordnungen.
      loadOptionalJson("data/place-items.json")
    ]);

    renderProjectMap(investments, places, map, items);
    document.getElementById("budgetContent").hidden = false;

    if (mapState.site) {
      revealPlace();
    }
  } catch (error) {
    console.error("Karte konnte nicht geladen werden:", error);
    document.getElementById("budgetError").hidden = false;
  }
}

initProjectMap();
