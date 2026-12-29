/*
 * Wie viele Punkte der Stadtratssitzungen je Schlagwort und Jahr eingepflegt
 * sind. Ausschüsse zählen nicht mit, weil dort viele Tagesordnungen fehlen.
 * Ein Vergleich mit den Ausgaben fehlt bewusst: Schlagwörter und
 * Aufgabenbereiche des Haushalts lassen sich nicht eindeutig zuordnen.
 * Nutzt agendaElement() und tagLabel() aus agenda.js, die Jahre und Sitzungen
 * aus archive.js.
 */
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

function createTopicItem(tag, count, maximum, year) {
  const item = agendaElement("li", "topic");
  const link = agendaElement("a", "", tagLabel(tag));
  const track = agendaElement("div", "topic-track");
  const bar = agendaElement("div", "topic-bar");

  link.href = topicSearchHash(tag, year);
  // Der Balken wiederholt nur die Zahl daneben.
  bar.style.width = `${(count / maximum) * 100}%`;
  track.setAttribute("aria-hidden", "true");
  track.append(bar);
  item.append(link, agendaElement("span", "topic-count", String(count)), track);

  return item;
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
  const table = agendaElement("table", "topic-table");
  const head = agendaElement("thead");
  const body = agendaElement("tbody");
  const createRow = (label, values, cellName, className) => {
    const row = agendaElement("tr", className);
    const heading = agendaElement("th", "", label);

    heading.scope = cellName === "th" ? "col" : "row";
    row.append(
      heading,
      ...values.map((value) => {
        const cell = agendaElement(cellName, "", String(value));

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
    agendaElement(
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
  const select = document.getElementById("topicsYear");

  const show = () => {
    const period =
      periods.find(({ year }) => year === select.value) ?? total;
    const order = byCount(period.counts);

    document
      .getElementById("topicsList")
      .replaceChildren(
        ...order.map((tag) =>
          createTopicItem(
            tag,
            period.counts[tag],
            period.counts[order[0]],
            period.year
          )
        )
      );
    document.getElementById("topicsBasis").textContent = topicBasis(period);
  };

  select.replaceChildren(
    ...years.map((year) => new Option(year, year)),
    new Option(uiText("search.allYears", "Alle Jahre"), "")
  );
  select.addEventListener("change", show);
  // Firefox stellt beim Neuladen sonst eine alte Auswahl wieder her.
  select.value = years[0];
  show();
  document
    .getElementById("topicsTable")
    .replaceChildren(createTopicTable(byCount(total.counts), periods));
  document.getElementById("topics").hidden = false;
}
