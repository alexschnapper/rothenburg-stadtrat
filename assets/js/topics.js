/*
 * Wie viele Punkte der Stadtratssitzungen je Schlagwort und Jahr eingepflegt
 * sind. Ausschüsse zählen nicht mit, weil dort viele Tagesordnungen fehlen.
 * Ein Vergleich mit den Ausgaben fehlt bewusst: Schlagwörter und
 * Aufgabenbereiche des Haushalts lassen sich nicht eindeutig zuordnen.
 * Nutzt site.js und tagLabel() aus agenda.js, die Jahre und Sitzungen
 * aus archive.js, Jahresauswahl und Ring aus year-picker.js und ring-chart.js.
 */
// So viele Teile hat der Ring höchstens, danach folgt "Übrige".
const TOPIC_SLICES = 5;
function countTopics(ids, tags) {
  const counts = {};
  let items = 0;

  for (const id of ids) {
    for (const itemTags of Object.values(tags[id] ?? {})) {
      items += 1;

      for (const tag of itemTags) {
        counts[tag] = (counts[tag] ?? 0) + 1;
      }
    }
  }

  return { counts, items };
}

// Dieselbe Auswahl wie im Diagramm, die Trefferzahl stimmt also überein.
function topicSearchHash(tag, year) {
  const values = new URLSearchParams({ schlagwort: tag, gremium: "council" });

  if (year) {
    values.set("jahr", year);
  }

  return `#${values}`;
}

function createTopicItem(tag, count, maximum, year, label = tagLabel(tag)) {
  const item = createElement("li", "topic");
  const link = createElement("a", "", label);
  const track = createElement("div", "topic-track");
  const bar = createElement("div", "topic-bar");

  link.href = topicSearchHash(tag, year);
  // Der Balken wiederholt nur die Zahl daneben.
  bar.style.width = `${(count / maximum) * 100}%`;
  track.setAttribute("aria-hidden", "true");
  track.append(bar);
  item.append(link, createElement("span", "topic-count", String(count)), track);

  return item;
}

const topicPoints = (count) =>
  (count === 1
    ? uiText("topics.onePoint", "1 Punkt")
    : uiText("topics.points", "{count} Punkte")
  ).replace("{count}", String(count));

/*
 * Einzelheiten zu einem Teil des Rings: die Punkte dieses Themas in jedem
 * Jahr. Jedes Jahr führt zu seinen Punkten in der Suche.
 */
function createTopicDetail(tag, period, periods) {
  const maximum = Math.max(...periods.map(({ counts }) => counts[tag] ?? 0));
  const link = createElement(
    "a",
    "next-meeting-link",
    uiText("topics.showPoints", "Diese Punkte ansehen: {count}").replace(
      "{count}",
      String(period.counts[tag])
    )
  );
  const list = createElement(
    "ul",
    "archive-list",
    ...periods.map(({ year, counts }) =>
      createTopicItem(tag, counts[tag] ?? 0, maximum, year, year)
    )
  );

  link.href = topicSearchHash(tag, period.year);
  list.setAttribute("role", "list");

  return [
    link,
    createElement("h4", "", uiText("topics.byYear", "Punkte je Jahr")),
    list,
    createElement(
      "p",
      "",
      uiText(
        "topics.byYearNote",
        "Für manche Jahre sind weniger Sitzungen eingepflegt, dann sind es auch weniger Punkte."
      )
    )
  ];
}

/*
 * Viele Punkte haben zwei Schlagwörter. Ein Ganzes ergeben deshalb nur die
 * vergebenen Schlagwörter, nicht die Punkte.
 */
function createTopicRing(order, period, periods) {
  const slices = order.slice(0, TOPIC_SLICES).map((tag, index) => ({
    name: tagLabel(tag),
    value: period.counts[tag],
    className: `slice-${index}`,
    createContent: () => createTopicDetail(tag, period, periods)
  }));
  const rest = order.slice(TOPIC_SLICES);
  const total = order.reduce((sum, tag) => sum + period.counts[tag], 0);

  if (rest.length > 0) {
    slices.push({
      name: uiText("topics.rest", "Übrige Themen: {count}").replace(
        "{count}",
        String(rest.length)
      ),
      value: rest.reduce((sum, tag) => sum + period.counts[tag], 0),
      className: "slice-rest",
      createContent: () => {
        const list = createElement(
          "ul",
          "archive-list",
          ...rest.map((tag) =>
            createTopicItem(tag, period.counts[tag], period.counts[rest[0]], period.year)
          )
        );

        list.setAttribute("role", "list");

        return [list];
      }
    });
  }

  return [
    createRingChart(slices, {
      formatValue: topicPoints,
      formatTotal: (value) => [
        String(value),
        uiText("topics.ringTotal", "Schlagwörter")
      ]
    }),
    createElement(
      "p",
      "ring-note",
      uiText(
        "topics.ringNote",
        "100 Prozent sind alle vergebenen Schlagwörter: {total}. Das sind mehr als die {items} Punkte, weil viele zwei haben."
      )
        .replace("{total}", String(total))
        .replace("{items}", String(period.items))
    )
  ];
}

// Je mehr Punkte, desto größer. Die Zahl steht dabei, die Größe schätzt nur.
function createTopicCloud(order, { counts, year }) {
  const maximum = counts[order[0]];

  return [...order]
    .sort((first, second) => tagLabel(first).localeCompare(tagLabel(second), "de"))
    .map((tag) => {
      const link = createElement(
        "a",
        "",
        tagLabel(tag),
        " ",
        createElement("span", "topic-cloud-count", String(counts[tag]))
      );

      link.href = topicSearchHash(tag, year);
      link.style.setProperty(
        "--topic-weight",
        String(Math.sqrt(counts[tag] / maximum))
      );

      return createElement("li", "", link);
    });
}

/*
 * Nennt die Grundlage. Ab 2025 gibt es eine vollständige Terminliste, davor
 * nur die Sitzungen, die selbst eingepflegt wurden.
 */
function topicBasis({ year, ids, items, meetings }) {
  const isComplete = meetings.length > 0 && meetings.every(isListed);
  const text = isComplete
    ? uiText(
        "topics.basis",
        "Eingepflegte Stadtratssitzungen {year}: {count} von {total}. Punkte mit Schlagwort: {items}."
      )
    : uiText(
        "topics.basisIncomplete",
        "Eingepflegte Stadtratssitzungen {year}: {count}, weitere können fehlen. Punkte mit Schlagwort: {items}."
      );

  return fillCounts(text, ids.length, meetings.length)
    .replace("{items}", String(items))
    .replace("{year}", year || uiText("topics.allYearsText", "aller Jahre"));
}

function createTopicTable(tagIds, periods) {
  const table = createElement("table", "topic-table");
  const head = createElement("thead");
  const body = createElement("tbody");
  const createRow = (label, values, cellName, className) => {
    const row = createElement("tr", className);
    const heading = createElement("th", "", label);

    heading.scope = cellName === "th" ? "col" : "row";
    row.append(
      heading,
      ...values.map((value) => {
        const cell = createElement(cellName, "", String(value));

        if (cellName === "th") {
          cell.scope = "col";
        }

        return cell;
      })
    );

    return row;
  };

  head.append(
    createRow(
      uiText("topics.tableTopic", "Thema"),
      periods.map(({ year }) => year),
      "th"
    )
  );
  body.append(
    ...tagIds.map((tag) =>
      createRow(
        tagLabel(tag),
        periods.map(({ counts }) => counts[tag] ?? 0),
        "td"
      )
    ),
    createRow(
      uiText("topics.tableItems", "Punkte mit Schlagwort"),
      periods.map(({ items }) => items),
      "td",
      "topic-total"
    ),
    createRow(
      uiText("topics.tableMeetings", "Eingepflegte Sitzungen"),
      periods.map(({ ids }) => ids.length),
      "td"
    )
  );
  table.append(
    createElement(
      "caption",
      "",
      uiText("topics.tableCaption", "Punkte je Thema und Jahr")
    ),
    head,
    body
  );

  return table;
}

function setupTopics(ids, tags, history, calendar, now = new Date()) {
  // Bevorstehende Sitzungen zählen erst, wenn sie vorbei sind.
  const isPast = (date) =>
    meetingDayNumber(archiveDate(date)) < meetingDayNumber(now);
  const councilIds = ids.filter(
    (id) => isCouncilId(id) && isPast(id) && tags[id]
  );

  if (councilIds.length === 0) {
    return;
  }

  const meetings = archiveMeetings(history, calendar).filter(isCouncil);
  const createPeriod = (year) => {
    const periodIds = councilIds.filter((id) => id.startsWith(year));

    return {
      year,
      ids: periodIds,
      meetings: meetings.filter(({ date }) => date.startsWith(year)),
      ...countTopics(periodIds, tags)
    };
  };
  const years = [...new Set(councilIds.map((id) => id.slice(0, 4)))]
    .sort()
    .reverse();
  const periods = years.map(createPeriod);
  const total = createPeriod("");
  const byCount = (counts) =>
    Object.keys(counts).sort(
      (first, second) =>
        counts[second] - counts[first] ||
        tagLabel(first).localeCompare(tagLabel(second), "de")
    );
  const list = document.getElementById("topicsList");
  const ring = document.getElementById("topicsRing");
  const cloud = document.getElementById("topicsCloud");

  const show = (selected) => {
    const period = periods.find(({ year }) => year === selected) ?? total;
    const order = byCount(period.counts);

    list.replaceChildren(
      ...order.map((tag) =>
        createTopicItem(
          tag,
          period.counts[tag],
          period.counts[order[0]],
          period.year
        )
      )
    );
    ring.replaceChildren(...createTopicRing(order, period, periods));
    cloud.replaceChildren(...createTopicCloud(order, period));
    document.getElementById("topicsBasis").textContent = topicBasis(period);
  };

  const { group, select } = createViewSwitch(
    uiText("topics.title", "Themen im Stadtrat"),
    [
      ["Balken", [list]],
      ["Ring", [ring]],
      ["Wolke", [cloud]]
    ]
  );

  list.before(group);
  select("Balken");
  createYearPicker(document.getElementById("topicsYear"), {
    label: uiText("topics.yearLabel", "Zeitraum"),
    years: [...years].reverse(),
    allLabel: uiText("search.allYears", "Alle Jahre"),
    onChange: show
  }).set(years[0]);
  show(years[0]);
  document
    .getElementById("topicsTable")
    .replaceChildren(createTopicTable(byCount(total.counts), periods));
  document.getElementById("topics").hidden = false;
}
