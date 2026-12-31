/*
 * Ring mit Legende und Umschalter zwischen Darstellungen, für den Haushalt und
 * die Themen im Stadtrat. Nutzt site.js.
 */
const formatShare = (value, total) =>
  `${((value / total) * 100).toLocaleString("de-DE", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })}\u00a0%`;

// Kleine Bilder in den Knöpfen, nur Schmuck neben dem Wort.
const VIEW_ICONS = {
  Balken: () => [
    ["rect", { x: 1, y: 2, width: 14, height: 3, rx: 1 }],
    ["rect", { x: 1, y: 6.5, width: 9, height: 3, rx: 1 }],
    ["rect", { x: 1, y: 11, width: 5, height: 3, rx: 1 }]
  ],
  Ring: () => [
    ["path", { d: "M9 .9a7 7 0 0 1 6.1 6.1h-3.6A3.6 3.6 0 0 0 9 4.5z" }],
    ["path", { d: "M7 .9v3.6a3.6 3.6 0 1 0 4.5 4.5h3.6A7.1 7.1 0 1 1 7 .9z" }]
  ],
  Tabelle: () => [
    ["rect", { x: 1, y: 2, width: 14, height: 3, rx: 0.8 }],
    ["rect", { x: 1, y: 6.5, width: 6.2, height: 3, rx: 0.8 }],
    ["rect", { x: 8.8, y: 6.5, width: 6.2, height: 3, rx: 0.8 }],
    ["rect", { x: 1, y: 11, width: 6.2, height: 3, rx: 0.8 }],
    ["rect", { x: 8.8, y: 11, width: 6.2, height: 3, rx: 0.8 }]
  ],
  Liste: () => [
    ["rect", { x: 1, y: 2.5, width: 2.5, height: 2.5, rx: 0.6 }],
    ["rect", { x: 5.5, y: 3, width: 9.5, height: 1.6, rx: 0.8 }],
    ["rect", { x: 1, y: 6.8, width: 2.5, height: 2.5, rx: 0.6 }],
    ["rect", { x: 5.5, y: 7.3, width: 9.5, height: 1.6, rx: 0.8 }],
    ["rect", { x: 1, y: 11, width: 2.5, height: 2.5, rx: 0.6 }],
    ["rect", { x: 5.5, y: 11.5, width: 9.5, height: 1.6, rx: 0.8 }]
  ],
  Wolke: () => [
    ["path", { d: "M4.5 13a3.5 3.5 0 0 1-.4-6.98 4.2 4.2 0 0 1 8.1-.9A3.95 3.95 0 0 1 11.9 13z" }]
  ]
};

function createViewButton(name) {
  // Zeiträume haben kein Bild.
  const icon = VIEW_ICONS[name] && createSvgElement(
    "svg",
    { class: "view-icon", viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false" },
    ...VIEW_ICONS[name]().map(([shape, attributes]) =>
      createSvgElement(shape, attributes)
    )
  );
  const button = createElement("button", "archive-chip view-button", icon, name);

  button.type = "button";

  return button;
}

const RING_CENTER = 100;
const RING_RADIUS = 76;

function ringPoint(share, distance = RING_RADIUS) {
  const angle = (share - 0.25) * 2 * Math.PI;

  return [
    RING_CENTER + distance * Math.cos(angle),
    RING_CENTER + distance * Math.sin(angle)
  ];
}

function ringText(className, x, y, text = "") {
  const element = createSvgElement("text", { class: className, x, y });

  element.textContent = text;

  return element;
}

/*
 * Zeichnung des Rings. Sie ist nur Bild: Alles, was sich hier antippen lässt,
 * gibt es auch als Knopf in der Legende. "show" setzt den Text in der Mitte.
 */
function createRingDrawing(slices, total, { formatValue, formatTotal }) {
  const svg = createSvgElement("svg", {
    class: "ring",
    viewBox: "0 0 200 200",
    "aria-hidden": "true",
    focusable: "false"
  });
  const main = ringText("ring-main", RING_CENTER, 98);
  const note = ringText("ring-sub", RING_CENTER, 117);
  const gaps = [];
  const numbers = [];
  let start = 0;
  const paths = slices.map(({ value, className }, index) => {
    const share = value / total;
    const [x1, y1] = ringPoint(start, RING_RADIUS - 21);
    const [x2, y2] = ringPoint(start, RING_RADIUS + 21);
    const path = createSvgElement("path", {
      class: `ring-slice ${className}`,
      d: [
        `M ${ringPoint(start).join(" ")}`,
        `A ${RING_RADIUS} ${RING_RADIUS} 0 ${share > 0.5 ? 1 : 0} 1`,
        ringPoint(start + share).join(" ")
      ].join(" ")
    });

    gaps.push(createSvgElement("line", { class: "ring-gap", x1, y1, x2, y2 }));
    numbers.push(
      ringText("ring-number", ...ringPoint(start + share / 2), String(index + 1))
    );
    start += share;

    return path;
  });

  svg.append(...paths, ...gaps, ...numbers, main, note);

  return {
    svg,
    paths,
    show: (index) => {
      const slice = slices[index];

      [main.textContent, note.textContent] = slice
        ? [formatShare(slice.value, total), formatValue(slice.value)]
        : formatTotal(total);
      paths.forEach((path, position) =>
        path.classList.toggle("is-active", position === index)
      );
    }
  };
}

let ringCount = 0;

/*
 * Ring mit Legende. "slices" enthält Name, Betrag, CSS-Klasse und
 * createContent() für die Details. Die Nummer steht im Ring und in der
 * Legende, damit die Farbe nicht allein zählt. Nach der Auswahl wird der Ring
 * kleiner, die Details stehen daneben oder auf schmalen Seiten darunter.
 * "format" enthält formatValue(value) und formatTotal(total), das die zwei
 * Zeilen in der Mitte liefert.
 */
function createRingChart(slices, format) {
  const total = slices.reduce((sum, { value }) => sum + value, 0);
  const { svg, paths, show } = createRingDrawing(slices, total, format);
  const detail = createElement("section", "ring-detail");
  let selected = -1;

  ringCount += 1;
  detail.id = `ringDetail${ringCount}`;
  detail.hidden = true;

  const buttons = slices.map(({ name, note, value, className }, index) => {
    const marker = createElement(
      "span",
      `ring-marker ${className}`,
      String(index + 1)
    );
    const button = createElement(
      "button",
      "ring-button",
      marker,
      createElement(
        "span",
        "",
        createElement("span", "area-name", name),
        " ",
        createElement(
          "span",
          "ring-amount",
          createElement("strong", "", formatShare(value, total)),
          ` · ${format.formatValue(value)}`
        ),
        ...(note ? [" ", createElement("span", "area-examples", note)] : [])
      )
    );

    marker.setAttribute("aria-hidden", "true");
    button.type = "button";
    button.setAttribute("aria-controls", detail.id);

    return button;
  });
  const legend = createElement(
    "ol",
    "ring-legend",
    ...buttons.map((button) => createElement("li", "", button))
  );
  const chart = createElement(
    "div",
    "ring-chart",
    createElement("div", "ring-overview", svg, legend),
    detail
  );

  legend.setAttribute("role", "list");

  const select = (index) => {
    selected = index;
    chart.classList.toggle("has-detail", index >= 0);
    detail.hidden = index < 0;
    buttons.forEach((button, position) =>
      button.setAttribute("aria-expanded", String(position === index))
    );
    show(index);
    detail.replaceChildren();

    if (index < 0) {
      return;
    }

    const { name, createContent } = slices[index];
    const close = createElement("button", "archive-chip", "Details schließen");

    close.type = "button";
    close.addEventListener("click", () => closeDetail());
    detail.setAttribute("aria-label", `Details: ${name}`);
    detail.append(
      createElement(
        "div",
        "ring-detail-head",
        createElement("h3", "", name),
        close
      ),
      ...createContent()
    );
  };
  const closeDetail = () => {
    const button = buttons[selected];

    select(-1);
    button?.focus();
  };
  // Nach Maus oder Finger zu den Details, wenn sie außerhalb liegen.
  const toggle = (index, isPointer) => {
    if (index === selected) {
      closeDetail();
      return;
    }

    select(index);

    if (isPointer && detail.getBoundingClientRect().top > innerHeight * 0.7) {
      detail.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth"
      });
    }
  };

  slices.forEach((_, index) => {
    buttons[index].addEventListener("click", (event) =>
      // Mit der Tastatur ausgelöste Klicks haben detail 0.
      toggle(index, event.detail > 0)
    );
    paths[index].addEventListener("click", () => toggle(index, true));

    for (const element of [buttons[index], paths[index]]) {
      element.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") {
          show(index);
        }
      });
      element.addEventListener("pointerleave", () => show(selected));
    }

    buttons[index].addEventListener("focus", () => show(index));
    buttons[index].addEventListener("blur", () => show(selected));
  });
  chart.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && selected >= 0) {
      closeDetail();
    }
  });
  select(-1);

  return chart;
}

/*
 * Umschalter wie "Balken | Ring". "views" enthält je Darstellung den Namen und
 * die Elemente, die nur dort zu sehen sind.
 */
function createViewSwitch(title, views, label = "Darstellung") {
  const buttons = views.map(([name]) => createViewButton(name));
  const select = (selected) =>
    views.forEach(([name, elements], index) => {
      buttons[index].setAttribute("aria-pressed", String(name === selected));

      for (const element of elements) {
        element.hidden = name !== selected;
      }
    });
  const group = createElement(
    "div",
    "view-switch",
    createElement("span", "view-switch-label", label),
    ...buttons
  );

  views.forEach(([name], index) =>
    buttons[index].addEventListener("click", () => select(name))
  );
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", `${label}: ${title}`);

  return { group, select };
}
