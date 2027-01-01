/*
 * Zeichnung der Vorhabenkarte: Grundkarte, Zeichen mit Piktogramm, Zoom und
 * Namensschild. Welche Orte zu sehen sind, entscheidet project-map.js.
 */
const MAP_WIDTH = 1000;
const MAP_LAYERS = ["river", "rail", "minor", "major", "wall"];
// Zeichen sind immer gleich groß, mindestens 24 Pixel.
const MARKER_SIZES = { small: 13, large: 17 };
const MARKER_GAP = 3;
// Der gewählte Ort ist größer als die anderen.
const SELECTED_SCALE = 1.35;
// Fläche des größten Kreises. Kleine Beträge verschwinden hinter dem Zeichen.
const HALO_RADIUS = 150;
const ZOOM_LEVELS = [1, 1.7, 2.8];
const ZOOM_DURATION = 450;
const DRAG_DISTANCE = 6;

/*
 * Bereiche der Vorhaben nach ihrer Nummer. Die Piktogramme (24 mal 24 Punkte,
 * nur Linien) hat Claude Opus 5.6 von Anthropic erzeugt. Sie stehen unter
 * CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/deed.de
 */
const CATEGORIES = [
  {
    id: "streets",
    name: "Straßen und Bauen",
    pattern: /^6/,
    className: "slice-area-6",
    icon: "M8.5 3 4 21M15.5 3 20 21M12 4v3M12 10.5v3M12 17v4"
  },
  {
    id: "sewage",
    name: "Abwasser",
    pattern: /^70/,
    className: "slice-area-0",
    icon: "M12 3c3.8 4.6 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.2-6.4 6-11zM9 14.5a3 3 0 0 0 3 3"
  },
  {
    id: "facilities",
    name: "Einrichtungen",
    pattern: /^7(?!0)/,
    className: "slice-area-7",
    icon: "M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3"
  },
  {
    id: "schools",
    name: "Schulen",
    pattern: /^2/,
    className: "slice-area-2",
    icon: "M2.5 9.5 12 5l9.5 4.5L12 14zM6.5 11.5V17c3 2.4 8 2.4 11 0v-5.5M21.5 9.5V15"
  },
  {
    id: "culture",
    name: "Kultur",
    pattern: /^3/,
    className: "slice-area-3",
    icon: "M3.5 9.5 12 4l8.5 5.5zM6 10v7.5M10 10v7.5M14 10v7.5M18 10v7.5M3.5 20.5h17"
  },
  {
    id: "social",
    name: "Soziales",
    pattern: /^4/,
    className: "slice-area-4",
    icon: "M8.5 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM2.5 20c0-3.6 2.4-6 6-6s6 2.4 6 6M16.5 12.5a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2zM17 15.3c2.8 0 4.5 1.9 4.5 4.7"
  },
  {
    id: "property",
    name: "Gebäude und Grundstücke",
    pattern: /^8/,
    className: "slice-area-8",
    icon: "M3 11.5 12 4l9 7.5M6 9.5V20h12V9.5M10 20v-6h4v6"
  }
];

// Eigene Piktogramme einzelner Orte, Feld "icon" in project-places.json.
// Lizenz und Herkunft wie bei den Bereichen.
const PLACE_ICONS = {
  book: {
    name: "Bücherei",
    category: "culture",
    className: "slice-area-3",
    icon: "M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13"
  },
  music: {
    name: "Musikschule",
    category: "culture",
    className: "slice-area-3",
    icon: "M9 17.5v-12l10-2v12M9 17.5a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0zM19 15.5a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0z"
  },
  gate: {
    name: "Stadttor",
    category: "streets",
    className: "slice-area-6",
    icon: "M5 21V4h3v2.8h2.5V4h3v2.8H16V4h3v17zM9 21v-5.5a3 3 0 0 1 6 0V21"
  },
  crane: {
    name: "Baugebiet",
    category: "streets",
    className: "slice-area-6",
    icon: "M4.5 21h7M8 21V3M3 7.5h18M8 3l11 4.5M8 3 3.5 7.5M18 7.5v4M15.5 11.5h5v4.5h-5z"
  },
  bridge: {
    name: "Geh- und Radwegbrücke",
    category: "streets",
    className: "slice-area-6",
    icon: "M12.5 4a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM12.3 6.3 11.5 10l2.7 1.8.6 3.2M11.5 10l-2.3 5M9 9l3.3-2.7L15.5 9M1.5 17.5h21M4 22c.5-2.8 2.3-4.5 4-4.5s3.5 1.7 4 4.5c.5-2.8 2.3-4.5 4-4.5s3.5 1.7 4 4.5"
  },
  cemetery: {
    name: "Friedhof",
    category: "facilities",
    className: "slice-area-7",
    icon: "M6 20.5V10a6 6 0 0 1 12 0v10.5M3 20.5h18M12 7.5v8.5M9 10.8h6"
  }
};

const categoryOf = ({ id }) => CATEGORIES.find(({ pattern }) => pattern.test(id));

// Nur Schmuck: Der Name des Bereichs steht immer daneben.
function createCategoryIcon({ icon, className }) {
  return createSvgElement(
    "svg",
    {
      class: `category-icon ${className}`,
      viewBox: "0 0 24 24",
      "aria-hidden": "true",
      focusable: "false"
    },
    createSvgElement("path", { d: icon })
  );
}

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
function spreadMarkers(markers, { width, height }) {
  const clamp = (value, radius, maximum) =>
    Math.min(Math.max(value, radius + 2), maximum - radius - 2);

  for (let round = 0; round < 400; round += 1) {
    let isSettled = true;

    markers.forEach((first, index) => {
      for (const second of markers.slice(index + 1)) {
        const x = second.x - first.x || 0.1;
        const y = second.y - first.y;
        const current = Math.hypot(x, y);
        const distance = first.radius + second.radius + MARKER_GAP;

        if (current < distance - 0.5) {
          const shift = (distance - current) / 2 / current;

          first.x -= x * shift;
          first.y -= y * shift;
          second.x += x * shift;
          second.y += y * shift;
          isSettled = false;
        }
      }
    });

    for (const marker of markers) {
      marker.x = clamp(marker.x, marker.radius, width);
      marker.y = clamp(marker.y, marker.radius, height);
    }

    if (isSettled) {
      break;
    }
  }
}

function createBaseMap(city, oldTown) {
  const [south, west, north, east] = oldTown.bounds;
  const start = projectPosition(city, { lat: north, lon: west });
  const end = projectPosition(city, { lat: south, lon: east });
  const createPaths = ({ layers }) =>
    MAP_LAYERS.map((layer) =>
      createSvgElement("path", { class: `map-${layer}`, d: layers[layer] })
    );

  return createSvgElement(
    "g",
    { "aria-hidden": "true" },
    ...createPaths(city),
    // Die Altstadt ist genauer gezeichnet und liegt über der groben Fassung.
    createSvgElement(
      "svg",
      {
        x: start.x,
        y: start.y,
        width: end.x - start.x,
        height: end.y - start.y,
        viewBox: `0 0 ${MAP_WIDTH} ${oldTown.height}`,
        preserveAspectRatio: "none"
      },
      createSvgElement("rect", {
        class: "map-ground",
        width: MAP_WIDTH,
        height: oldTown.height
      }),
      ...createPaths(oldTown)
    )
  );
}

function createMarker(site, { onSelect, onPoint }) {
  const icon = createSvgElement("path", { class: "map-icon" });
  const marker = createSvgElement(
    "g",
    {
      class: "map-marker",
      tabindex: "0",
      role: "button",
      "data-place": site.id,
      "aria-pressed": "false",
      "aria-controls": "placeDetails"
    },
    // Pulsiert um den gewählten Ort
    createSvgElement("circle", { class: "map-pulse" }),
    createSvgElement("circle", { class: "map-disc" }),
    icon,
    // Haken für entdeckte Orte
    createSvgElement("path", { class: "map-check", d: "M5-13l4 4 8-9" })
  );

  marker.addEventListener("click", () => onSelect(site, true));
  marker.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(site, false);
    }
  });
  marker.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      onPoint(site, false, event);
    }
  });
  marker.addEventListener("pointerleave", () => onPoint(null));
  marker.addEventListener("focus", () => onPoint(site, true));
  marker.addEventListener("blur", () => onPoint(null));

  return { marker, icon };
}

/*
 * Baut die Karte in "container". "update" bekommt je Ort Betrag, Beschriftung
 * und Zustand, "focusSite" holt einen Ort ins Bild und nennt seinen Namen.
 */
function createProjectMap(container, { city, oldTown, sites, onSelect }) {
  const svg = createSvgElement("svg", {
    class: "project-map",
    role: "group",
    "aria-label": "Karte von Rothenburg ob der Tauber, Norden ist oben"
  });
  const label = createElement("p", "map-name");
  const frame = createElement("div", "map-frame", svg, label);
  const view = { x: 0, y: 0, zoom: 1 };
  let entries = new Map();
  let animation = 0;
  let pointedSite = null;
  let rest = { x: -1, y: -1 };
  let isDragged = false;

  label.hidden = true;
  // Der Name steht auch in der Beschriftung des Zeichens.
  label.setAttribute("aria-hidden", "true");

  // Nennt den Ort unter dem Zeiger, sonst dauerhaft den gewählten.
  const showLabel = (site) => {
    pointedSite = site;
    placeLabel();
  };
  const parts = sites.map((site) => {
    const halo = createSvgElement("circle", { class: "map-halo", r: 0 });
    const line = createSvgElement("line");
    const dot = createSvgElement("circle", { r: 3 });
    const pointer = createSvgElement("g", { class: "map-pointer" }, line, dot);
    const { marker, icon } = createMarker(site, {
      onSelect: (chosen, isPointer) => {
        // Das Ende einer Verschiebung ist keine Auswahl.
        if (!isDragged) {
          onSelect(chosen, isPointer);
        }
      },
      onPoint: (pointed, isFocus, event) => {
        // Nach der Auswahl rücken Seite und Zeichen unter dem ruhenden
        // Mauszeiger weiter. Das zählt nicht als Zeigen.
        if (event && event.clientX === rest.x && event.clientY === rest.y) {
          return;
        }

        if (pointed && isFocus) {
          reveal(pointed);
        }

        showLabel(pointed);
      }
    });

    return {
      site,
      target: projectPosition(city, site),
      halo,
      line,
      dot,
      pointer,
      marker,
      icon,
      disc: marker.querySelector(".map-disc"),
      pulse: marker.querySelector(".map-pulse")
    };
  });

  // Erst alle Kreise und Linien, damit nichts über einem Zeichen liegt
  svg.append(
    createBaseMap(city, oldTown),
    ...parts.map(({ halo }) => halo),
    ...parts.map(({ pointer }) => pointer),
    ...parts.map(({ marker }) => marker)
  );

  const unit = () => MAP_WIDTH / view.zoom / (svg.clientWidth || MAP_WIDTH);

  function placeLabel() {
    const part = parts.find(({ site }) =>
      pointedSite
        ? site === pointedSite
        : entries.get(site.id)?.isSelected
    );
    const entry = part && entries.get(part.site.id);

    label.hidden = !entry;

    if (!entry) {
      return;
    }

    label.replaceChildren(
      createElement("strong", "", part.site.name),
      ` ${entry.text}`
    );

    const scale = unit();
    const x = (part.x - view.x) / scale;
    const y = (part.y - view.y) / scale;
    const half = label.offsetWidth / 2;
    const space = part.radius + 12;
    const above = y - label.offsetHeight - space;

    label.style.left =
      `${Math.min(Math.max(x, half + 4), frame.clientWidth - half - 4)}px`;
    label.style.top = `${above > 4 ? above : y + space}px`;
  }

  // Verteilt die Zeichen für den Ausschnitt, in dem sie gleich groß bleiben.
  function draw() {
    const scale = unit();
    const size =
      svg.clientWidth < 500 ? MARKER_SIZES.small : MARKER_SIZES.large;
    const shown = parts.filter(({ site }) => entries.has(site.id));
    const positions = shown.map(({ target }) => ({
      x: target.x / scale,
      y: target.y / scale,
      radius: size
    }));

    shown.forEach(({ site }, index) => {
      if (entries.get(site.id).isSelected) {
        positions[index].radius *= SELECTED_SCALE;
      }
    });

    svg.setAttribute(
      "viewBox",
      [view.x, view.y, MAP_WIDTH / view.zoom, city.height / view.zoom].join(" ")
    );
    spreadMarkers(positions, {
      width: MAP_WIDTH / scale,
      height: city.height / scale
    });
    shown.forEach((part, index) => {
      const x = positions[index].x * scale;
      const y = positions[index].y * scale;
      const { radius } = positions[index];
      const { target, halo, line, dot, marker, icon, disc, pulse } = part;

      Object.assign(part, { x, y, radius });
      pulse.setAttribute("r", radius);
      disc.setAttribute("r", radius);
      icon.setAttribute(
        "transform",
        `scale(${(radius * 1.25) / 24}) translate(-12 -12)`
      );
      marker.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
      halo.setAttribute(
        "transform",
        `translate(${target.x} ${target.y}) scale(${1 / view.zoom})`
      );
      dot.setAttribute(
        "transform",
        `translate(${target.x} ${target.y}) scale(${scale})`
      );

      for (const [name, value] of [
        ["x1", target.x],
        ["y1", target.y],
        ["x2", x],
        ["y2", y]
      ]) {
        line.setAttribute(name, value);
      }
    });
    placeLabel();
  }

  const clampView = ({ x, y, zoom }) => ({
    x: Math.min(Math.max(x, 0), MAP_WIDTH - MAP_WIDTH / zoom),
    y: Math.min(Math.max(y, 0), city.height - city.height / zoom),
    zoom
  });

  function moveTo(goal) {
    const from = { ...view };
    const to = clampView(goal);
    const start = performance.now();

    cancelAnimationFrame(animation);
    updateZoomButtons(to.zoom);
    svg.classList.toggle("is-zoomed", to.zoom > 1);

    const step = (now) => {
      const progress = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : Math.min(Math.max((now - start) / ZOOM_DURATION, 0), 1);
      const share = 1 - (1 - progress) ** 3;

      for (const key of ["x", "y", "zoom"]) {
        view[key] = from[key] + (to[key] - from[key]) * share;
      }

      draw();

      if (progress < 1) {
        animation = requestAnimationFrame(step);
      }
    };

    step(start);
  }

  const centerOn = ({ x, y }, zoom) =>
    moveTo({
      x: x - MAP_WIDTH / zoom / 2,
      y: y - city.height / zoom / 2,
      zoom
    });

  // Verschiebt den Ausschnitt nur, wenn der Ort darin nicht zu sehen ist.
  function reveal(site) {
    const part = parts.find((entry) => entry.site === site);

    if (!part || view.zoom === 1) {
      return;
    }

    const margin = 24 * unit();
    const isVisible =
      part.x > view.x + margin &&
      part.x < view.x + MAP_WIDTH / view.zoom - margin &&
      part.y > view.y + margin &&
      part.y < view.y + city.height / view.zoom - margin;

    if (!isVisible) {
      centerOn(part.target, view.zoom);
    }
  }

  const center = () => ({
    x: view.x + MAP_WIDTH / view.zoom / 2,
    y: view.y + city.height / view.zoom / 2
  });
  let level = 0;
  const zoomBy = (step) => () => {
    level = Math.min(Math.max(level + step, 0), ZOOM_LEVELS.length - 1);

    const selected = parts.find(
      ({ marker }) => marker.getAttribute("aria-pressed") === "true"
    );

    // Hinein zum gewählten Ort, sonst zuerst zur Altstadt: Dort ist es eng.
    const [south, west, north, east] = oldTown.bounds;
    const middle = projectPosition(city, {
      lat: (south + north) / 2,
      lon: (west + east) / 2
    });
    const goal = step > 0 && selected
      ? selected.target
      : step > 0 && view.zoom === 1 ? middle : center();

    centerOn(goal, ZOOM_LEVELS[level]);
  };
  /** @type {[string, string, number][]} */
  const steps = [
    ["+", "Karte vergrößern", 1],
    ["−", "Karte verkleinern", -1]
  ];
  const buttons = steps.map(([symbol, name, step]) => {
    const button = createElement("button", "map-zoom", symbol);

    button.type = "button";
    button.setAttribute("aria-label", name);
    button.addEventListener("click", zoomBy(step));

    return button;
  });

  // aria-disabled statt disabled, sonst ginge der Fokus verloren.
  function updateZoomButtons(zoom) {
    buttons[0].setAttribute("aria-disabled", String(zoom === ZOOM_LEVELS.at(-1)));
    buttons[1].setAttribute("aria-disabled", String(zoom === 1));
  }

  // Vergrößert lässt sich die Karte mit Maus oder Finger verschieben.
  svg.addEventListener("pointerdown", (event) => {
    rest = { x: event.clientX, y: event.clientY };
    isDragged = false;

    if (view.zoom === 1 || !event.isPrimary) {
      return;
    }

    const origin = { x: event.clientX, y: event.clientY, view: { ...view } };
    const move = (current) => {
      const x = current.clientX - origin.x;
      const y = current.clientY - origin.y;

      if (!isDragged && Math.hypot(x, y) < DRAG_DISTANCE) {
        return;
      }

      isDragged = true;
      cancelAnimationFrame(animation);
      Object.assign(
        view,
        clampView({
          x: origin.view.x - x * unit(),
          y: origin.view.y - y * unit(),
          zoom: view.zoom
        })
      );
      draw();
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  });

  frame.append(createElement("div", "map-zooms", ...buttons));
  container.append(frame);
  updateZoomButtons(1);
  new ResizeObserver(draw).observe(frame);

  return {
    update: (next, maximum) => {
      entries = next;

      for (const { site, halo, pointer, marker, icon } of parts) {
        const entry = next.get(site.id);

        for (const element of [halo, pointer, marker]) {
          element.classList.toggle("is-filtered", !entry);
        }

        if (!entry) {
          halo.setAttribute("r", 0);
          continue;
        }

        const { amount, category, description, isFound, isSelected } = entry;

        halo.setAttribute("r", HALO_RADIUS * Math.sqrt(amount / maximum));
        halo.dataset.place = site.id;
        icon.setAttribute("d", category.icon);
        marker.setAttribute(
          "class",
          [
            "map-marker",
            category.className,
            amount === 0 ? "is-empty" : "",
            isFound ? "is-found" : ""
          ].join(" ").trim()
        );
        marker.setAttribute("aria-pressed", String(isSelected));
        marker.setAttribute("aria-label", description);
      }

      draw();
    },
    focusSite: (site) => {
      reveal(site);
      showLabel(null);
    },
    hideLabel: () => showLabel(null)
  };
}
