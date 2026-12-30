/*
 * Karte der Vorhaben: Orte aus data/project-places.json auf der eigenen
 * Grundkarte aus data/project-map.json. Die Liste darunter enthält alles, was
 * die Karte zeigt, und kommt ohne sie aus.
 */
const MAP_WIDTH = 1000;
// Auch bei 320 Pixeln Bildschirmbreite mindestens 24 Pixel groß
const MARKER_RADIUS = 48;
const MARKER_DISTANCE = 2 * MARKER_RADIUS + 4;
// Spalten der Beträge: Ergebnis, Plan, Entwurf und drei Jahre Finanzplanung
const COLUMN_KINDS = ["result", "plan", "draft", "forecast", "forecast", "forecast"];
const PLANNED_COLUMNS = [2, 3, 4, 5];
// Fläche des größten Kreises. Kleine Beträge verschwinden hinter der Nummer.
const HALO_RADIUS = 165;
const PLAY_INTERVAL = 1600;
// Erste Ziffer der Vorhabennummer, kürzer als die Namen in AREAS
const AREA_FILTERS = {
  2: "Schulen",
  3: "Kultur",
  4: "Soziales",
  6: "Straßen",
  7: "Abwasser und Einrichtungen"
};
const MAP_LAYERS = ["river", "rail", "minor", "major", "wall"];

function projectPosition({ bounds, height }, { lat, lon }) {
  const [south, west, north, east] = bounds;

  return {
    x: ((lon - west) / (east - west)) * MAP_WIDTH,
    y: ((north - lat) / (north - south)) * height
  };
}

const isInView = ({ bounds: [south, west, north, east] }, { lat, lon }) =>
  lat > south && lat < north && lon > west && lon < east;

/*
 * Schiebt Zeichen auseinander, die sich überdecken. Eine Linie führt dann zum
 * genauen Ort.
 */
function spreadMarkers(markers, height) {
  const clamp = (value, maximum) =>
    Math.min(Math.max(value, MARKER_RADIUS + 4), maximum - MARKER_RADIUS - 4);

  for (let round = 0; round < 300; round += 1) {
    let isSettled = true;

    markers.forEach((first, index) => {
      for (const second of markers.slice(index + 1)) {
        const x = second.x - first.x;
        const y = second.y - first.y;
        const distance = Math.hypot(x, y) || 1;

        if (distance < MARKER_DISTANCE - 0.5) {
          const shift = (MARKER_DISTANCE - distance) / 2 / distance;

          first.x -= (x || 1) * shift;
          first.y -= y * shift;
          second.x += (x || 1) * shift;
          second.y += y * shift;
          isSettled = false;
        }
      }
    });

    for (const marker of markers) {
      marker.x = clamp(marker.x, MAP_WIDTH);
      marker.y = clamp(marker.y, height);
    }

    if (isSettled) {
      break;
    }
  }
}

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
  area: null,
  site: null,
  found: new Set(),
  sites: [],
  years: [],
  items: {}
};

const inArea = ({ id }) => !mapState.area || id.startsWith(mapState.area);

function siteAmount({ projects }) {
  const index = mapState.years.indexOf(mapState.year);

  return projects
    .filter(inArea)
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
  mapState.sites.filter(({ projects }) => projects.some(inArea));

function describePeriod() {
  const { year, years } = mapState;

  return year ? String(year) : `${years[0]} bis ${years.at(-1)}`;
}

// Passt Kreise, Beschriftungen und Zusammenfassung an die Auswahl an.
function updateMap() {
  const visible = visibleSites();
  const maximum = Math.max(...mapState.sites.map(({ total }) => total));
  const amounts = new Map(visible.map((site) => [site.id, siteAmount(site)]));

  for (const site of mapState.sites) {
    const parts = document.querySelectorAll(`[data-place="${site.id}"]`);
    const amount = Math.max(amounts.get(site.id) ?? 0, 0);

    for (const part of parts) {
      part.classList.toggle("is-filtered", !amounts.has(site.id));

      if (part.matches(".map-halo")) {
        part.setAttribute("r", HALO_RADIUS * Math.sqrt(amount / maximum));
      }

      if (part.matches(".map-marker")) {
        const isFound = mapState.found.has(site.id);

        part.classList.toggle("is-empty", amount === 0);
        part.classList.toggle("is-found", isFound);
        part.setAttribute("aria-pressed", String(site === mapState.site));
        // Beginnt mit der sichtbaren Nummer, damit Sprachsteuerung sie findet.
        part.setAttribute(
          "aria-label",
          `${site.number}. ${site.name}, ${site.projects.length} Vorhaben, ` +
            `${describePeriod()}: ${formatEuro(amount)}` +
            (isFound ? ", schon entdeckt" : "")
        );
      }
    }
  }

  const active = visible.filter(({ id }) => amounts.get(id) > 0);
  const projects = new Set(
    active.flatMap((site) => site.projects.filter(inArea).map(({ id }) => id))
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
      ? `Alle ${count} Orte entdeckt`
      : `Entdeckt: ${count} von ${mapState.sites.length} Orten`;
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
      `${site.number}. ${site.name}`,
      ...(site.note
        ? [createElement("small", "", `Ungefähr: ${site.note}`)]
        : [])
    ),
    createElement(
      "p",
      "place-facts",
      createElement("strong", "", formatEuro(site.total)),
      ` von ${mapState.years[0]} bis ${mapState.years.at(-1)}. ` +
        `Platz ${site.number} von ${mapState.sites.length}, ` +
        `${formatShare(site.total, all)} der Ausgaben auf der Karte.`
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
        "Wähle eine Nummer oder lass dir einen zufälligen Ort zeigen."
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
      ? `${site.number}. ${site.name}, ${formatEuro(site.total)}. Einzelheiten stehen unter der Karte.`
      : "";
  updateMap();
}

// Auf Smartphones stehen die Angaben sonst außerhalb des Bildschirms.
function revealPlace() {
  const heading = document.querySelector("#placeDetails h3");
  const { top, bottom } = heading.getBoundingClientRect();

  if (top < 0 || bottom > innerHeight * 0.75) {
    heading.scrollIntoView({ block: "center" });
  }
}

function showOnMap(site) {
  mapState.area = null;
  updateFilterButtons();
  selectSite(site, true);
  document.getElementById("mapFilters").scrollIntoView();
}

/* Knöpfe über und unter der Karte */

const filterButtons = [];
let playTimer = 0;

function updateFilterButtons() {
  for (const { button, field, value } of filterButtons) {
    button.setAttribute("aria-pressed", String(mapState[field] === value));
  }
}

function createFilterGroup(label, field, options) {
  const group = createElement(
    "div",
    "view-switch",
    createElement("span", "view-switch-label", label),
    ...options.map(([name, value]) => {
      const button = createElement("button", "archive-chip", name);

      button.type = "button";
      button.addEventListener("click", () => {
        stopPlaying();
        mapState[field] = value;
        updateFilterButtons();
        updateMap();
      });
      filterButtons.push({ button, field, value });

      return button;
    })
  );

  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);

  return group;
}

const playButton = createElement("button", "archive-chip", "Abspielen");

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
    mapState.year = steps.shift();
    updateFilterButtons();
    updateMap();

    if (steps.length === 0) {
      stopPlaying();
    }
  };

  playButton.textContent = "Anhalten";
  playButton.classList.add("is-playing");
  playTimer = setInterval(next, PLAY_INTERVAL);
  next();
}

function setupControls() {
  const years = createFilterGroup("Jahr", "year", [
    ["Alle Jahre", null],
    ...mapState.years.map((year) => [String(year), year])
  ]);
  const areas = createFilterGroup("Bereich", "area", [
    ["Alle Bereiche", null],
    ...Object.entries(AREA_FILTERS)
      .filter(([area]) =>
        mapState.sites.some(({ projects }) =>
          projects.some(({ id }) => id.startsWith(area))
        )
      )
      .map(([area, name]) => [name, area])
  ]);

  playButton.type = "button";
  playButton.classList.add("play-button");
  playButton.addEventListener("click", togglePlaying);
  years.append(playButton);
  document.getElementById("mapFilters").append(years, areas);
  updateFilterButtons();

  const step = (offset) => () => {
    const visible = visibleSites();
    const index = visible.indexOf(mapState.site);
    const start = index < 0 && offset < 0 ? 0 : index;

    selectSite(visible.at((start + offset) % visible.length), true);
    revealPlace();
  };
  // Noch nicht entdeckte Orte zuerst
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

/* Karte */

// Genauer Ort und Linie dorthin, falls das Zeichen verschoben wurde
function createPointer(site, view, position) {
  const target = projectPosition(view, site);

  return createSvgElement(
    "g",
    { class: "map-pointer", "data-place": site.id },
    createSvgElement("line", {
      x1: target.x,
      y1: target.y,
      x2: position.x,
      y2: position.y
    }),
    createSvgElement("circle", { cx: target.x, cy: target.y, r: 9 })
  );
}

function createMarker(site, position) {
  const marker = createSvgElement(
    "g",
    {
      class: "map-marker",
      tabindex: "0",
      role: "button",
      "data-place": site.id,
      "aria-controls": "placeDetails"
    },
    createSvgElement("circle", {
      class: "map-disc",
      cx: position.x,
      cy: position.y,
      r: MARKER_RADIUS
    }),
    createSvgElement(
      "text",
      { x: position.x, y: position.y, dy: "0.35em" },
      String(site.number)
    ),
    // Haken für entdeckte Orte
    createSvgElement("path", {
      class: "map-check",
      d: `M${position.x + 20} ${position.y - 38}l12 12 24-26`
    })
  );

  marker.addEventListener("click", () => {
    selectSite(site);
    revealPlace();
  });
  marker.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectSite(site);
    }
  });

  return marker;
}

function createMapView(view, sites, inset) {
  const markers = sites.map((site) => ({
    site,
    ...projectPosition(view, site)
  }));

  spreadMarkers(markers, view.height);

  const svg = createSvgElement(
    "svg",
    {
      class: "project-map",
      viewBox: `0 0 ${MAP_WIDTH} ${view.height}`,
      role: "group",
      "aria-label": `Karte ${view.name}, Norden ist oben`
    },
    ...MAP_LAYERS.map((layer) =>
      createSvgElement("path", { class: `map-${layer}`, d: view.layers[layer] })
    )
  );

  if (inset) {
    const [south, west, north, east] = inset.bounds;
    const start = projectPosition(view, { lat: north, lon: west });
    const end = projectPosition(view, { lat: south, lon: east });

    svg.append(
      createSvgElement("rect", {
        class: "map-inset",
        x: start.x,
        y: start.y,
        width: end.x - start.x,
        height: end.y - start.y
      }),
      createSvgElement(
        "text",
        {
          class: "map-label",
          "aria-hidden": "true",
          x: (start.x + end.x) / 2,
          y: (start.y + end.y) / 2
        },
        "Altstadt"
      )
    );
  }

  // Erst alle Kreise und Linien, damit nichts über einer Nummer liegt
  svg.append(
    ...markers.map(({ site, x, y }) =>
      createSvgElement("circle", {
        class: "map-halo",
        "data-place": site.id,
        cx: x,
        cy: y,
        r: 0
      })
    ),
    ...markers.map(({ site, ...position }) =>
      createPointer(site, view, position)
    ),
    ...markers.map(({ site, ...position }) => createMarker(site, position))
  );

  return createElement(
    "figure",
    "",
    createElement("figcaption", "", view.name),
    svg
  );
}

function renderSites(sites, views) {
  document.getElementById("placeList").append(
    ...sites.map((site) => {
      const heading = createElement("h3", "", site.name);
      const bar = createElement("span", "place-bar");
      const button = createElement(
        "button",
        "archive-chip",
        "Mehr zu diesem Ort",
        createElement("span", "visually-hidden", `: ${site.name}`)
      );

      if (site.note) {
        heading.append(createElement("small", "", `Ungefähr: ${site.note}`));
      }

      if (!views.some((view) => isInView(view, site))) {
        heading.append(
          createElement("small", "", "Liegt außerhalb der beiden Karten.")
        );
      }

      bar.style.width = `${(site.total / sites[0].total) * 100}%`;
      bar.setAttribute("aria-hidden", "true");
      button.type = "button";
      button.addEventListener("click", () => showOnMap(site));

      return createElement(
        "li",
        "",
        heading,
        bar,
        createProjectEntries(site.projects),
        button
      );
    })
  );
}

/* Diagramme zu allen Vorhaben */

function renderCharts(planned, years) {
  const areas = AREAS.map(([name], area) => {
    const projects = planned.filter(({ id }) => id.startsWith(String(area)));

    return { name, area, projects, value: sumExpenses(projects) };
  })
    .filter(({ value }) => value > 0)
    .sort((first, second) => second.value - first.value);
  const total = sumExpenses(planned);
  const isLarge = ({ value }) => value / total >= 0.03;
  const small = areas.filter((area) => !isLarge(area));
  const slices = areas.filter(isLarge).map(({ name, area, projects, value }) => ({
    name,
    note: `${projects.length} Vorhaben`,
    value,
    className: `slice-area-${area}`,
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
        `${small.length} Bereiche mit je unter 3 Prozent`,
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

  block.querySelector(".chart").before(createKindLegend(["draft", "forecast"]));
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
  const inOldTown = sites.filter((site) => isInView(oldTown, site));
  const inCity = sites.filter(
    (site) => isInView(city, site) && !inOldTown.includes(site)
  );

  Object.assign(mapState, { sites, years, items: items ?? {} });
  document.getElementById("projectMaps").append(
    createMapView(city, inCity, oldTown),
    createMapView(oldTown, inOldTown)
  );
  setupControls();
  renderSites(sites, map.views);
  renderCharts(planned, years);
  setupQuiz(sites, years, showOnMap);

  document.getElementById("unlocatedSummary").textContent =
    `${unlocated.length} Vorhaben mit zusammen ` +
    `${formatMillions(sumExpenses(unlocated), 1)} betreffen mehrere Orte, ` +
    "haben keinen festen Ort oder er ist nicht bekannt.";
  document.getElementById("unlocatedList").append(
    createProjectEntries(unlocated)
  );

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
