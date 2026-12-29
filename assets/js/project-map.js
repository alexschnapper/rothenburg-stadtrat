/*
 * Karte der Vorhaben: Orte aus data/project-places.json auf der eigenen
 * Grundkarte aus data/project-map.json. Die Liste darunter enthält alles, was
 * die Karte zeigt, und kommt ohne sie aus.
 */
const MAP_WIDTH = 1000;
// Auch bei 320 Pixeln Bildschirmbreite mindestens 24 Pixel groß
const MARKER_RADIUS = 48;
const MARKER_DISTANCE = 2 * MARKER_RADIUS + 4;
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

function mapSvg(name, attributes, ...children) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);

  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, value);
  }

  element.append(...children);

  return element;
}

// Vorhaben mit geplanten Ausgaben im neuesten Haushalt, nach Orten
function groupProjects({ documents }, { places, projects }) {
  const { year, projects: all } = documents.at(-1);
  const assigned = projects[year] ?? {};
  // Laufendes Jahr und drei Jahre Finanzplanung
  const planned = rankProjects(all, [2, 3, 4, 5]);
  const sites = places
    .filter(({ lat }) => lat !== null)
    .map((place) => {
      const matches = planned.filter(({ id }) =>
        assigned[id]?.includes(place.id)
      );

      return { ...place, projects: matches, total: sumExpenses(matches) };
    })
    .filter(({ projects: matches }) => matches.length > 0)
    .sort((first, second) => second.total - first.total)
    .map((place, index) => ({ ...place, number: index + 1 }));
  const shown = new Set(
    sites.flatMap(({ projects: matches }) => matches.map(({ id }) => id))
  );

  return {
    year,
    sites,
    located: planned.filter(({ id }) => shown.has(id)),
    unlocated: planned.filter(({ id }) => !shown.has(id))
  };
}

function createProjectEntries(projects) {
  return budgetElement(
    "ul",
    "place-projects",
    ...projects.map(({ name, expenses, income, page }) =>
      budgetElement(
        "li",
        "",
        name,
        budgetElement(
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

function selectSite(site) {
  for (const marker of document.querySelectorAll(".map-marker")) {
    marker.setAttribute(
      "aria-pressed",
      String(Boolean(site) && marker.dataset.place === site.id)
    );
  }

  const details = document.getElementById("placeDetails");

  if (!site) {
    details.replaceChildren(
      budgetElement("p", "", "Eine Nummer auswählen, um die Vorhaben zu sehen.")
    );

    return;
  }

  details.replaceChildren(
    budgetElement("h3", "", `${site.number}. ${site.name}`),
    createProjectEntries(site.projects)
  );
}

// Genauer Ort und Linie dorthin, falls das Zeichen verschoben wurde
function createPointer(site, view, position) {
  const target = projectPosition(view, site);

  return mapSvg(
    "g",
    { class: "map-pointer" },
    mapSvg("line", {
      x1: target.x,
      y1: target.y,
      x2: position.x,
      y2: position.y
    }),
    mapSvg("circle", { cx: target.x, cy: target.y, r: 9 })
  );
}

function createMarker(site, position) {
  const marker = mapSvg(
    "g",
    {
      class: "map-marker",
      tabindex: "0",
      role: "button",
      "data-place": site.id,
      // Beginnt mit der sichtbaren Nummer, damit Sprachsteuerung sie findet.
      "aria-label":
        `${site.number}. ${site.name}, ` +
        `${site.projects.length} Vorhaben, ` +
        formatEuro(site.total),
      "aria-pressed": "false",
      "aria-controls": "placeDetails"
    },
    mapSvg("circle", {
      class: "map-disc",
      cx: position.x,
      cy: position.y,
      r: MARKER_RADIUS
    }),
    mapSvg(
      "text",
      { x: position.x, y: position.y, dy: "0.35em" },
      String(site.number)
    )
  );

  marker.addEventListener("click", () => {
    selectSite(site);
    // Auf Smartphones stehen die Angaben sonst außerhalb des Bildschirms.
    document
      .getElementById("placeDetails")
      .scrollIntoView({ block: "nearest" });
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

  const svg = mapSvg(
    "svg",
    {
      class: "project-map",
      viewBox: `0 0 ${MAP_WIDTH} ${view.height}`,
      role: "group",
      "aria-label": `Karte ${view.name}, Norden ist oben`
    },
    ...MAP_LAYERS.map((layer) =>
      mapSvg("path", { class: `map-${layer}`, d: view.layers[layer] })
    )
  );

  if (inset) {
    const [south, west, north, east] = inset.bounds;
    const start = projectPosition(view, { lat: north, lon: west });
    const end = projectPosition(view, { lat: south, lon: east });

    svg.append(
      mapSvg("rect", {
        class: "map-inset",
        x: start.x,
        y: start.y,
        width: end.x - start.x,
        height: end.y - start.y
      }),
      mapSvg(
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

  // Erst alle Linien, damit keine über einer fremden Nummer liegt
  svg.append(
    ...markers.map(({ site, ...position }) =>
      createPointer(site, view, position)
    ),
    ...markers.map(({ site, ...position }) => createMarker(site, position))
  );

  return budgetElement(
    "figure",
    "",
    budgetElement("figcaption", "", view.name),
    svg
  );
}

function renderSites(sites, views) {
  document.getElementById("placeList").append(
    ...sites.map((site) => {
      const heading = budgetElement("h3", "", site.name);

      if (site.note) {
        heading.append(budgetElement("small", "", `Ungefähr: ${site.note}`));
      }

      if (!views.some((view) => isInView(view, site))) {
        heading.append(
          budgetElement("small", "", "Liegt außerhalb der beiden Karten.")
        );
      }

      return budgetElement("li", "", heading, createProjectEntries(site.projects));
    })
  );
}

function renderProjectMap(investments, places, map) {
  const { year, sites, located, unlocated } = groupProjects(
    investments,
    places
  );
  const [city, oldTown] = map.views;
  const inOldTown = sites.filter((site) => isInView(oldTown, site));
  const inCity = sites.filter(
    (site) => isInView(city, site) && !inOldTown.includes(site)
  );

  document.getElementById("mapSummary").textContent =
    `${located.length} Vorhaben an ${sites.length} Orten, zusammen ` +
    `${formatMillions(sumExpenses(located), 1)} von ${year} bis ${year + 3}.`;
  document.getElementById("projectMaps").append(
    createMapView(city, inCity, oldTown),
    createMapView(oldTown, inOldTown)
  );
  selectSite(null);
  renderSites(sites, map.views);

  document.getElementById("unlocatedSummary").textContent =
    `${unlocated.length} Vorhaben mit zusammen ` +
    `${formatMillions(sumExpenses(unlocated), 1)} betreffen mehrere Orte, ` +
    "haben keinen festen Ort oder er ist nicht bekannt.";
  document.getElementById("unlocatedList").append(
    createProjectEntries(unlocated)
  );

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      selectSite(null);
    }
  });
}

async function initProjectMap() {
  try {
    const [investments, places, map] = await Promise.all(
      ["investments", "project-places", "project-map"].map((name) =>
        loadJson(`data/${name}.json`)
      )
    );

    renderProjectMap(investments, places, map);
    document.getElementById("budgetContent").hidden = false;
  } catch (error) {
    console.error("Karte konnte nicht geladen werden:", error);
    document.getElementById("budgetError").hidden = false;
  }
}

initProjectMap();
