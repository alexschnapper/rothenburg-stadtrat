/*
 * Gemeinsame Bausteine der Haushaltsseiten: Namen, Zahlenformate, Diagramme
 * und Tabellen. Zu jedem Diagramm gibt es eine Tabelle mit den Werten.
 */
const FINANCE_AREA = 9;

const AREAS = [
  ["Allgemeine Verwaltung", "zum Beispiel Rathaus, Stadtrat und Kämmerei"],
  ["Öffentliche Sicherheit und Ordnung", "zum Beispiel Brandschutz"],
  ["Schulen", "zum Beispiel die Grundschule"],
  ["Wissenschaft, Forschung, Kulturpflege", "zum Beispiel Museum, Musikschule und Stadtbücherei"],
  ["Soziale Sicherung", "zum Beispiel Kindertagesstätten und Jugendpflege"],
  ["Gesundheit, Sport, Erholung", "zum Beispiel Sportanlagen"],
  ["Bau- und Wohnungswesen, Verkehr", "zum Beispiel Straßen, Straßenreinigung und Parkplätze"],
  ["Öffentliche Einrichtungen, Wirtschaftsförderung", "zum Beispiel Abwasser, Friedhof, Märkte und Hallen"],
  ["Wirtschaftliche Unternehmen, Grund- und Sondervermögen", "zum Beispiel Forst und städtische Gebäude"],
  ["Allgemeine Finanzwirtschaft", "zum Beispiel Steuern, Umlagen und Kredite"]
];

const KIND_LABELS = {
  result: "Ergebnis",
  plan: "Plan",
  draft: "Entwurf",
  forecast: "Finanzplanung"
};

const KEY_FIGURES = {
  tradeTax: ["Gewerbesteuer", "Einnahme"],
  stateGrants: ["Schlüsselzuweisungen vom Freistaat", "Einnahme"],
  districtLevy: ["Kreisumlage an den Landkreis", "Ausgabe"],
  personnel: ["Personal", "Ausgabe"],
  reserves: ["Allgemeine Rücklage", "voraussichtlich am Jahresende"],
  debtPerResident: ["Schulden je Einwohner", "voraussichtlich am Jahresende"]
};

/* Hilfen */

// Verhindert "-0" und nutzt das typografische Minuszeichen.
function formatNumber(value, digits = 0) {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor || 0;

  return rounded
    .toLocaleString("de-DE", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })
    .replace("-", "\u2212");
}

const formatEuro = (value) => `${formatNumber(value)}\u00a0€`;
const formatMillions = (value, digits = 2) =>
  `${formatNumber(value / 1e6, digits)}\u00a0Mio.\u00a0€`;
const formatBudgetDate = (value) => value.split("-").reverse().join(".");

function formatChange(value) {
  return value > 0 ? `+${formatEuro(value)}` : formatEuro(value);
}

// Alle Angaben zu einem Jahr, die aussagekräftigste zuletzt.
function entriesOfYear({ entries }, year) {
  return ["forecast", "draft", "plan", "result"].flatMap((kind) =>
    entries.filter((entry) => entry.year === year && entry.kind === kind)
  );
}

// Je Jahr ein Wert: Ergebnis, sonst Plan, Entwurf oder Finanzplanung.
function createTimeline(data) {
  const years = [...new Set(data.entries.map(({ year }) => year))].sort();

  return years.map((year) => entriesOfYear(data, year).at(-1));
}

/* Diagramme und Tabellen */

// Kleinste gut lesbare Obergrenze für die Achse.
function niceMaximum(value) {
  const power = 10 ** Math.floor(Math.log10(value));

  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10]
    .map((step) => step * power)
    .find((step) => step >= value);
}

const MILLIONS = {
  unit: "Ausgaben in Mio. Euro",
  divisor: 1e6,
  format: (value) => formatMillions(value)
};

/*
 * Rahmen für Diagramme mit Jahren: Achse, Beschriftung und Wertezeile. Zeigen
 * oder Antippen nennt die Werte eines Jahres über dem Diagramm. "draw" füllt
 * die Zeichenfläche und bekommt eine Funktion, die Werte in Prozent umrechnet.
 */
function createYearChart(title, groups, initialYear, { values, scale, describe, draw }) {
  const maximum = niceMaximum(Math.max(...values, 1));
  const minimum = Math.min(0, ...values);
  const range = maximum - minimum;
  const position = (value) => ((value - minimum) / range) * 100;
  const readout = createElement("p", "chart-readout");
  const plot = createElement("div", "chart-plot");

  const select = (group, element) => {
    plot.querySelector(".is-active")?.classList.remove("is-active");
    element.classList.add("is-active");
    readout.textContent = describe(group);
  };

  const step = maximum / 2;
  const lines = [maximum, step, 0];

  // Auch unter der Nulllinie beschriften, zum Beispiel bei einem Defizit.
  for (let value = -step; value >= minimum; value -= step) {
    lines.push(value);
  }

  // Alle Stufen gleich genau, zum Beispiel 7,5 statt gerundet 8
  const digits =
    maximum < 10 * scale.divisor
      ? 2
      : Number.isInteger(step / scale.divisor) ? 0 : 1;

  for (const value of lines) {
    const line = createElement(
      "span",
      "chart-line",
      createElement("span", "", formatNumber(value / scale.divisor, value ? digits : 0))
    );
    line.style.bottom = `${position(value)}%`;
    plot.append(line);
  }

  const elements = groups.map((group) => {
    const element = createElement("div", "chart-group");
    const year = String(group.year);

    element.append(
      createElement(
        "span",
        "chart-year",
        createElement("span", "", year.slice(0, 2)),
        year.slice(2)
      )
    );
    element.addEventListener("pointerenter", () => select(group, element));
    element.addEventListener("click", () => select(group, element));

    if (group.year === initialYear) {
      select(group, element);
    }

    return element;
  });

  plot.append(createElement("div", "chart-groups", ...elements));
  draw({ plot, elements, position });

  // Die Tabelle darunter enthält dieselben Werte für Screenreader.
  const chart = createElement("div", "chart", readout, plot);
  chart.setAttribute("aria-hidden", "true");

  return createElement(
    "div",
    "chart-block",
    createElement("h3", "", title),
    createElement("p", "chart-unit", scale.unit),
    chart
  );
}

// Säulen je Jahr. "groups" enthält pro Jahr eine oder mehrere Säulen.
// Der Wert null steht für eine Zahl, die noch nicht eingepflegt ist.
function createColumnChart(title, groups, initialYear, scale = MILLIONS) {
  return createYearChart(title, groups, initialYear, {
    values: groups.flatMap(({ columns }) =>
      columns.map(({ value }) => value ?? 0)
    ),
    scale,
    describe: ({ year, columns }) =>
      `${year}: ` +
      columns
        .map(
          ({ kind, value }) =>
            `${KIND_LABELS[kind]} ` +
            (value === null ? "noch nicht eingepflegt" : scale.format(value))
        )
        .join(" · "),
    draw: ({ elements, position }) => {
      groups.forEach(({ columns }, index) => {
        elements[index].prepend(
          ...columns.map(({ kind, value }) => {
            const bar = createElement(
              "span",
              `chart-bar bar-${value === null ? "missing" : kind}`
            );

            if (value === null) {
              return createElement("span", "chart-slot", bar);
            }

            bar.style.height = `${Math.abs(position(value) - position(0))}%`;
            bar.style.bottom = `${position(Math.min(value, 0))}%`;

            return createElement("span", "chart-slot", bar);
          })
        );
      });
    }
  });
}

/*
 * Linien mehrerer Größen über die Jahre. Jede hat eine eigene Farbe und Form.
 * Was noch kein Ergebnis ist, erscheint gestrichelt und mit hohlem Zeichen.
 */
function createLineChart(title, points, series, initialYear, scale = MILLIONS) {
  return createYearChart(title, points, initialYear, {
    values: points.flatMap(({ values }) => values),
    scale,
    describe: ({ year, kind, values }) =>
      `${year} (${KIND_LABELS[kind]}): ` +
      series
        .map((label, index) => `${label} ${scale.format(values[index])}`)
        .join(" · "),
    draw: ({ plot, position }) => {
      const x = (index) => ((index + 0.5) / points.length) * 100;
      const svg = createSvgElement("svg", {
        class: "chart-lines",
        viewBox: "0 0 100 100",
        preserveAspectRatio: "none"
      });
      const markers = [];

      series.forEach((_, line) => {
        points.forEach(({ kind, values }, index) => {
          const y = position(values[line]);
          const isPlanned = kind !== "result";
          const marker = createElement(
            "span",
            `chart-marker line-${line}${isPlanned ? " is-planned" : ""}`
          );

          marker.style.left = `${x(index)}%`;
          marker.style.bottom = `${y}%`;
          markers.push(marker);

          if (index > 0) {
            svg.append(
              createSvgElement("line", {
                x1: x(index - 1),
                y1: 100 - position(points[index - 1].values[line]),
                x2: x(index),
                y2: 100 - y,
                class: `line-${line}${isPlanned ? " is-planned" : ""}`
              })
            );
          }
        });
      });
      plot.append(svg, ...markers);
    }
  });
}

function createLineLegend(series) {
  const legend = createElement(
    "ul",
    "budget-legend",
    ...series.map((label, line) => {
      const marker = createElement("span", `line-marker line-${line}`);
      marker.setAttribute("aria-hidden", "true");

      return createElement("li", "", marker, label);
    }),
    createElement("li", "", "gestrichelt: noch kein Ergebnis")
  );
  legend.setAttribute("role", "list");

  return legend;
}

function createKindLegend(kinds) {
  const labels = {
    ...KIND_LABELS,
    missing: "Noch nicht eingepflegt",
    plan: kinds.includes("draft") ? "Plan und Entwurf" : "Plan"
  };
  const legend = createElement(
    "ul",
    "budget-legend",
    ...[...new Set(kinds)]
      .filter((kind) => kind !== "draft")
      .map((kind) => {
        const swatch = createElement("span", `budget-swatch bar-${kind}`);
        swatch.setAttribute("aria-hidden", "true");

        return createElement("li", "", swatch, labels[kind]);
      })
  );
  legend.setAttribute("role", "list");

  return legend;
}

function createTable(caption, headings, rows) {
  const header = createElement("tr");
  const body = createElement("tbody");

  for (const heading of headings) {
    const cell = createElement("th", "", heading);
    cell.scope = "col";
    header.append(cell);
  }

  for (const [first, ...cells] of rows) {
    const heading = createElement("th", "", first);
    heading.scope = "row";
    body.append(
      createElement(
        "tr",
        "",
        heading,
        ...cells.map((cell) => createElement("td", "", cell))
      )
    );
  }

  const table = createElement(
    "table",
    "budget-table",
    createElement("caption", "", caption),
    createElement("thead", "", header),
    body
  );
  const wrap = createElement("div", "budget-table-wrap", table);
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", caption);
  wrap.tabIndex = 0;

  return wrap;
}

const createDisclosure = (label, content) =>
  createElement(
    "details",
    "budget-values",
    createElement("summary", "", label),
    content
  );

const createValueTable = (...content) =>
  createDisclosure("Werte als Tabelle", createTable(...content));

// Zeile einer Tabelle, die auf Smartphones untereinander steht. Die Rollen
// bleiben so erhalten, "columns" enthält Spaltenname und Wert.
function createStackedRow(label, note, columns) {
  const heading = createElement("th", "", label);
  const row = createElement("tr", "", heading);

  if (note) {
    heading.append(createElement("small", "", note));
  }

  heading.scope = "row";
  heading.setAttribute("role", "rowheader");
  row.setAttribute("role", "row");

  for (const [columnLabel, value] of columns) {
    const cell = createElement("td", "", value);
    cell.setAttribute("role", "cell");
    // Auf Smartphones steht die Spalte vor dem Wert.
    cell.dataset.label = columnLabel;
    row.append(cell);
  }

  return row;
}

function renderTotals(entry) {
  const { operating, capital } = entry;
  const totals = [
    ["Gesamthaushalt", operating.expenses.total + capital.expenses.total, "beide Teile zusammen"],
    ["Verwaltungshaushalt", operating.expenses.total, "laufender Betrieb"],
    ["Vermögenshaushalt", capital.expenses.total, "vor allem Investitionen"]
  ];

  document.getElementById("budgetTotals").append(
    ...totals.map(([label, value, note]) =>
      createElement(
        "div",
        "",
        createElement("dt", "", label),
        createElement("dd", "budget-total", formatMillions(value, 1)),
        createElement("dd", "", note)
      )
    )
  );
}

const formatShare = (value, total) =>
  `${formatNumber((value / total) * 100, 1)}\u00a0%`;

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
  ]
};

function createViewButton(name) {
  const icon = createSvgElement(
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
function createRingDrawing(slices, total) {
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

      main.textContent = slice
        ? formatShare(slice.value, total)
        : formatNumber(total / 1e6, 2);
      note.textContent = slice ? formatMillions(slice.value) : "Mio. €";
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
 */
function createRingChart(slices) {
  const total = slices.reduce((sum, { value }) => sum + value, 0);
  const { svg, paths, show } = createRingDrawing(slices, total);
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
          ` · ${formatMillions(value)}`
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

// Kleine Stücke zusammen. Die Details zeigen sie einzeln mit Balken.
function createRestSlice(name, note, value, createItems, ...after) {
  return {
    name,
    note,
    value,
    className: "slice-rest",
    createContent: () => {
      const list = createElement("ul", "budget-areas", ...createItems());
      list.setAttribute("role", "list");

      return [list, ...after];
    }
  };
}

/*
 * Bietet zu einer Balkenliste auch einen Ring an. Mit negativen Beträgen
 * gibt es kein Ganzes, dann steht dort nur der Grund. "note" erklärt, was
 * zusammen 100 Prozent ergibt, "barsOnly" gehört nur zur Balkenliste.
 */
function addRingView(list, title, { values, createSlices, note, barsOnly = [] }) {
  const previous = list.previousElementSibling;
  const legend = previous?.matches(".budget-legend") ? previous : null;
  const first = legend ?? list;

  if (values.some((value) => value < 0)) {
    first.before(
      createElement(
        "p",
        "ring-note",
        "Nur als Balken: Einzelne Beträge sind im Original negativ. Ein Ring kann das nicht zeigen."
      )
    );
    return;
  }

  const ring = createElement(
    "div",
    "ring-view",
    createRingChart(createSlices()),
    createElement("p", "ring-note", note)
  );
  const views = [
    [createViewButton("Balken"), [legend, list, ...barsOnly].filter(Boolean)],
    [createViewButton("Ring"), [ring]]
  ];
  const select = (selected) => {
    for (const [button, elements] of views) {
      button.setAttribute("aria-pressed", String(button === selected));

      for (const element of elements) {
        element.hidden = button !== selected;
      }
    }
  };
  const group = createElement(
    "div",
    "view-switch",
    createElement("span", "view-switch-label", "Darstellung"),
    ...views.map(([button]) => button)
  );

  for (const [button] of views) {
    button.addEventListener("click", () => select(button));
  }

  group.setAttribute("role", "group");
  group.setAttribute("aria-label", `Darstellung: ${title}`);
  first.before(group);
  list.after(ring);
  select(views[0][0]);
}

function createAreaBar(income, expenses, maximum) {
  const bar = createElement("span", "area-bar");
  const covered = Math.min(Math.max(income, 0), expenses);

  bar.setAttribute("aria-hidden", "true");
  bar.style.width = `${(expenses / maximum) * 100}%`;

  for (const [className, value] of [
    ["swatch-covered", covered],
    ["swatch-open", expenses - covered]
  ]) {
    if (value > 0) {
      const part = createElement("span", className);
      part.style.flexGrow = value / expenses;
      bar.append(part);
    }
  }

  return bar;
}

// Kopf eines Bereichs oder Vorhabens. Ohne "maximum" entfällt der Balken.
function createAreaHead({
  name,
  examples,
  income,
  expenses,
  maximum,
  mainText = `Ausgaben ${formatMillions(expenses)}`,
  incomeText = ` · Einnahmen ${formatMillions(income)}`
}) {
  return createElement(
    "span",
    "area-head",
    createElement("span", "area-name", name),
    " ",
    ...(examples ? [createElement("span", "area-examples", examples), " "] : []),
    createElement(
      "span",
      "area-amounts",
      createElement("strong", "", mainText),
      incomeText
    ),
    ...(maximum ? [createAreaBar(income, expenses, maximum)] : [])
  );
}

const createAreaSummary = (content) =>
  createElement("summary", "", createAreaHead(content));

// Nummern der Aufgabenbereiche nach Ausgaben, ohne die Finanzwirtschaft.
function sortedAreas(areas) {
  return areas
    .map((_, area) => area)
    .filter((area) => area !== FINANCE_AREA)
    .sort((first, second) => areas[second] - areas[first]);
}

/*
 * Was die neun Aufgabenbereiche nach Abzug ihrer Einnahmen kosten. Den Rest
 * decken allgemeine Mittel aus der Finanzwirtschaft, zum Beispiel Steuern.
 */
function netAreas({ operating: { income, expenses } }) {
  const areas = sortedAreas(expenses.areas)
    .map((area) => ({
      area,
      income: income.areas[area],
      expenses: expenses.areas[area],
      cost: expenses.areas[area] - income.areas[area]
    }))
    .sort((first, second) => second.cost - first.cost);

  return { areas, total: areas.reduce((sum, { cost }) => sum + cost, 0) };
}

// Betrag je Tag, auch für Schaltjahre
function perDay(value, year) {
  const isLeapYear = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;

  return value / (isLeapYear ? 366 : 365);
}

const formatPerDay = (value, year) =>
  `${formatNumber(perDay(value, year), 2)}\u00a0€`;

/* Einrichtungen */

/*
 * Verteilt Einrichtungen nach dem Saldo eines Jahres auf zwei Listen: was die
 * Stadt trägt und was einen Überschuss bringt, jeweils das Größte zuerst.
 */
function renderFacilityLists({ facilities }, entry, residents, createContent) {
  const rows = facilities
    .filter(({ id }) => entry.values[id])
    .map((facility) => {
      const [income, expenses] = entry.values[facility.id];

      return { ...facility, income, expenses, cost: expenses - income };
    })
    .filter(({ cost }) => Math.round(cost) !== 0)
    .sort((first, second) => Math.abs(second.cost) - Math.abs(first.cost));
  const maximum = Math.max(...rows.map(({ cost }) => Math.abs(cost)));

  for (const [elementId, hasSurplus] of [
    ["budgetFacilities", false],
    ["budgetSurplus", true]
  ]) {
    const list = document.getElementById(elementId);
    const matches = rows.filter(({ cost }) => cost < 0 === hasSurplus);

    list.append(
      ...matches.map((row) => {
        const { name, income, expenses, cost } = row;
        const amount = Math.abs(cost);
        const perResident = residents
          ? ` · ${formatNumber(amount / residents, 2)}\u00a0€ je Einwohner`
          : "";

        return createElement(
          "li",
          "",
          createElement(
            "details",
            "area",
            createAreaSummary({
              name,
              examples: `Ausgaben ${formatEuro(expenses)}, Einnahmen ${formatEuro(income)}`,
              // Ein einfarbiger Balken in Höhe des Saldos
              income: amount,
              expenses: amount,
              maximum,
              mainText: `${hasSurplus ? "Überschuss" : "Die Stadt trägt"} ${formatEuro(amount)}`,
              incomeText: perResident
            }),
            createElement("div", "area-content", ...createContent(row, hasSurplus))
          )
        );
      })
    );
    // Ohne Einträge entfällt auch die Überschrift.
    list.parentElement.hidden = matches.length === 0;
  }
}

/* Investitionen */

const INVESTMENT_COUNT = 10;

/*
 * Vorhaben mit Summen über die angegebenen Spalten, die teuersten zuerst.
 * Nummern gelten nur innerhalb eines Haushalts, weil die Stadt sie später
 * für andere Vorhaben wieder verwendet.
 */
function rankProjects(projects, columns) {
  const sum = (values) =>
    columns.reduce((result, column) => result + values[column], 0);

  return projects
    .map((project) => ({
      ...project,
      expenses: sum(project.spending),
      income: sum(project.grants)
    }))
    .filter(({ expenses }) => Math.round(expenses) !== 0)
    .sort((first, second) => second.expenses - first.expenses);
}

const DOCUMENT_OFFSETS = { draft: 0, plan: 1, result: 2 };

/*
 * Vorhaben eines Jahres. Entwurf, Plan und Ergebnis stehen in drei
 * aufeinanderfolgenden Haushalten jeweils in einer anderen Spalte, die
 * Finanzplanung im neuesten.
 */
function projectsOfEntry({ documents }, { year, kind }) {
  const { year: documentYear, projects } =
    kind === "forecast"
      ? documents.at(-1)
      : documents.find(
          (document) => document.year === year + DOCUMENT_OFFSETS[kind]
        );

  return rankProjects(projects, [year - documentYear + 2]);
}

const sumExpenses = (projects) =>
  projects.reduce((sum, { expenses }) => sum + expenses, 0);

const describeGrants = (income) =>
  Math.round(income) === 0
    ? " · keine Zuschüsse"
    : ` · Zuschüsse ${formatMillions(income)}`;

function describeRemaining(projects) {
  const remaining = projects.slice(INVESTMENT_COUNT);
  const hasNegative = remaining.some(({ expenses }) => expenses < 0);

  return (
    `Dazu kommen ${remaining.length} weitere Vorhaben mit zusammen ` +
    `${formatMillions(sumExpenses(remaining))}.` +
    (hasNegative
      ? " Einzelne Beträge sind im Original negativ und verringern die Summe."
      : "")
  );
}

// Alle Vorhaben, auch die kleinen, mit Fundstelle.
function createProjectTable(caption, projects, documentYear) {
  const table = createTable(
    caption,
    ["Vorhaben", "Ausgaben", "Zuschüsse", `Seite im PDF ${documentYear}`],
    projects.map(({ name, expenses, income, page }) => [
      name,
      formatNumber(expenses),
      formatNumber(income),
      String(page)
    ])
  );

  return createDisclosure("Alle Vorhaben als Tabelle", table);
}

// Lädt die Daten mit loadJson() aus site.js und zeigt die Seite an.
// "#vorhaben-2110" öffnet ein Vorhaben. Beim Laden war es noch ausgeblendet.
function showProjectTarget() {
  const target = location.hash.startsWith("#vorhaben-")
    ? document.getElementById(location.hash.slice(1))
    : null;
  const details = target?.querySelector("details");

  if (details) {
    details.open = true;
    details.querySelector("summary").focus({ preventScroll: true });
    target.scrollIntoView();
  }
}

async function loadBudget(render) {
  try {
    const [budget, investments, facilities] = await Promise.all(
      ["budget", "investments", "facilities"].map((name) =>
        loadJson(`data/${name}.json`)
      )
    );

    render(budget, investments, facilities);
    document.getElementById("budgetContent").hidden = false;
    // Beim Laden war der Abschnitt aus der Adresse noch ausgeblendet.
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
    showProjectTarget();
    window.addEventListener("hashchange", showProjectTarget);
  } catch (error) {
    console.error("Haushaltsdaten konnten nicht geladen werden:", error);
    document.getElementById("budgetError").hidden = false;
  }
}
