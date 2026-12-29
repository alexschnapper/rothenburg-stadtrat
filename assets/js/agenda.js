/*
 * Lesbare Tagesordnung. Nutzt uiText() aus site.js und
 * die Datumshelfer aus meetings.js.
 */

/*
 * "today", "last" und "next" gelten nur, wenn der Sitzungskalender es
 * bestätigt. Sonst nennen "past" und "future" nur das Datum. Verglichen
 * werden Kalendertage.
 */
function agendaState(agenda, calendar, now) {
  const [year, month, dayOfMonth] = agenda.meeting.date.split("-").map(Number);
  const day = Date.UTC(year, month - 1, dayOfMonth) / 86_400_000;
  const today = meetingDayNumber(now);

  // "Letzte" und "Nächste Sitzung" meint immer den Stadtrat.
  if (agenda.meeting.committee !== "council") {
    return day < today ? "past" : "future";
  }

  const meetings = Array.isArray(calendar?.meetings) ? calendar.meetings : [];
  const councilDays = [
    calendar?.previousCouncil,
    ...meetings
      .filter(({ type }) => type === "council")
      .map(({ start }) => start)
  ]
    .filter(Boolean)
    .map((start) => meetingDayNumber(new Date(start)));

  if (day === today) {
    // Ohne Kalender zählt das Datum. Fehlt der Termin, fällt er wohl aus.
    return councilDays.length === 0 || councilDays.includes(day)
      ? "today"
      : "future";
  }

  if (day < today) {
    return day === Math.max(...councilDays.filter((other) => other < today))
      ? "last"
      : "past";
  }

  return day === Math.min(...councilDays.filter((other) => other >= today))
    ? "next"
    : "future";
}

function agendaElement(name, className, text) {
  const element = document.createElement(name);

  if (className) {
    element.className = className;
  }

  if (text) {
    element.textContent = text;
  }

  return element;
}

function createAgendaPart(label, paragraphs, className = "") {
  const part = agendaElement("div", `agenda-part ${className}`.trim());

  part.append(
    agendaElement("p", "agenda-label", label),
    ...paragraphs.map((text) => agendaElement("p", "", text))
  );

  return part;
}

function createAgendaTitle(item) {
  const title = agendaElement("span", "agenda-title");
  const text = agendaElement("span");

  // Lange Wortpaare wie "Westmittelfranken/Nordschwaben" dürfen nach dem
  // Schrägstrich umbrechen.
  item.title.split(/(?<=\p{L}\/)(?=\p{L})/u).forEach((part, index) => {
    text.append(...(index > 0 ? [document.createElement("wbr")] : []), part);
  });

  title.append(
    agendaElement("span", "agenda-number", `${item.number}.`),
    " ",
    text
  );

  return title;
}

const agendaItemId = ({ number }) => `top-${number}`;

const tagLabel = (tag) => uiText(`tags.${tag}`, tag);

// Kurznamen der Fraktionen, gesetzt von setupAgenda().
let factionNames = {};

const motionLabel = (factionId) =>
  uiText("agenda.motionLabel", "Antrag: {faction}")
    .replace("{faction}", factionNames[factionId] ?? factionId);

// Jedes Schlagwort führt zu allen Punkten mit demselben Schlagwort, jeder
// Antrag zu allen Punkten mit Anträgen derselben Fraktion.
function createAgendaTags(tags, motions) {
  const list = agendaElement("ul", "agenda-tags");

  list.setAttribute("role", "list");
  list.setAttribute(
    "aria-label",
    motions.length > 0
      ? uiText("agenda.tagsAndMotionsLabel", "Schlagwörter und Anträge")
      : uiText("agenda.tagsLabel", "Schlagwörter")
  );
  list.append(
    ...[
      ...tags.map((tag) => [tagLabel(tag), `#schlagwort=${tag}`]),
      ...motions.map((id) => [motionLabel(id), `#antrag=${id}`])
    ].map(([label, href]) => {
      const entry = agendaElement("li");
      const link = agendaElement("a", "", label);

      link.href = href;
      link.setAttribute(
        "aria-label",
        uiText("agenda.tagLink", "{tag}: alle Punkte anzeigen")
          .replace("{tag}", label)
      );
      entry.append(link);

      return entry;
    })
  );

  return list;
}

function createAgendaItem(item, tags = [], motions = []) {
  const element = agendaElement("li", "agenda-item");

  element.id = agendaItemId(item);

  if (item.number.includes(".")) {
    element.classList.add("agenda-subitem");
  }

  const hasTags = tags.length + motions.length > 0;

  if (!item.proposal) {
    element.append(createAgendaTitle(item));

    if (hasTags) {
      element.append(createAgendaTags(tags, motions));
    }

    return element;
  }

  const { kind, department, background, costs, decision } = item.proposal;
  const details = agendaElement("details");
  const summary = agendaElement("summary");
  const parts = [
    [uiText("agenda.decisionLabel", "Beschlussvorschlag der Verwaltung"), decision, "agenda-decision"],
    [uiText("agenda.costsLabel", "Finanzielle Auswirkungen"), costs],
    [uiText("agenda.backgroundLabel", "Worum geht es?"), background]
  ];

  summary.append(createAgendaTitle(item));
  details.append(
    summary,
    ...parts
      .filter(([, paragraphs]) => paragraphs.length > 0)
      .map((part) => createAgendaPart(...part)),
    agendaElement(
      "p",
      "agenda-source",
      [`${kind} ${item.reference}`, department].filter(Boolean).join(" · ")
    )
  );
  element.append(details);

  if (hasTags) {
    element.append(createAgendaTags(tags, motions));
  }

  return element;
}

function agendaTexts(state, date, committee) {
  const withDate = (text) => text.replace("{date}", date);
  const isCommittee = committee !== "council";
  const isPast = state === "last" || state === "past";
  const titles = {
    today: uiText("agenda.todayTitle", "Heute im Stadtrat: Tagesordnung"),
    last: uiText("agenda.pastTitle", "Letzte Sitzung: Tagesordnung"),
    next: uiText("agenda.nextTitle", "Nächste Sitzung: Tagesordnung")
  };
  const links = {
    today: uiText("agenda.nextLink", "Tagesordnung hier lesen"),
    last: uiText("agenda.pastLink", "Tagesordnung der letzten Sitzung lesen"),
    next: uiText("agenda.nextLink", "Tagesordnung hier lesen")
  };

  return {
    title:
      titles[state] ??
      withDate(uiText("agenda.datedTitle", "Tagesordnung vom {date}")),
    link:
      links[state] ??
      withDate(uiText("agenda.datedLink", "Tagesordnung vom {date} lesen")),
    notice: isCommittee
      ? uiText(
          "agenda.committeeNotice",
          "Die Beschlussvorschläge stammen von der Verwaltung. Wie der Ausschuss entschieden hat oder entscheidet, steht hier nicht."
        )
      : isPast
      ? uiText(
          "agenda.pastNotice",
          "Die Beschlussvorschläge stammen von der Verwaltung. Wie der Stadtrat entschieden hat, steht hier nicht."
        )
      : uiText(
          "agenda.nextNotice",
          "Die Beschlussvorschläge stammen von der Verwaltung. Der Stadtrat kann anders entscheiden."
        )
  };
}

function updateAgendaState(agenda, calendar, now = new Date()) {
  const state = agendaState(agenda, calendar, now);
  const date = agenda.meeting.date.split("-").reverse().join(".");
  const { title, link, notice } = agendaTexts(
    state,
    date,
    agenda.meeting.committee
  );

  document
    .getElementById("agenda")
    .classList.toggle("agenda-today", state === "today");

  // setMeetingText() schreibt nur bei Änderungen.
  setMeetingText("agendaTitle", title);
  setMeetingText("agendaNotice", notice);
  setMeetingText("agendaLink", link);
}

// "#top-5.1" öffnet einen Punkt und springt hin.
function showAgendaTarget() {
  const item = location.hash.startsWith("#top-")
    ? document.getElementById(location.hash.slice(1))
    : null;

  if (!item) {
    return;
  }

  const details = item.querySelector("details");

  if (details) {
    details.open = true;
  } else {
    item.tabIndex = -1;
  }

  (details?.querySelector("summary") ?? item).focus({ preventScroll: true });
  item.scrollIntoView();
}

function setupAgenda(
  agenda,
  calendar,
  { tags = {}, motions = {}, factions = [] } = {}
) {
  factionNames = Object.fromEntries(
    factions.map(({ id, shortName }) => [id, shortName])
  );

  if (!agenda?.items?.length || !agenda.meeting?.date) {
    return;
  }

  // Mittags in UTC liegt in Rothenburg immer derselbe Kalendertag.
  const date = new Date(`${agenda.meeting.date}T12:00:00Z`);
  const exported = new Date(`${agenda.exportedAt}T12:00:00Z`);

  setMeetingText(
    "agendaMeeting",
    [
      uiText(`committees.${agenda.meeting.committee}`, ""),
      `${formatMeetingDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ` +
      `${agenda.meeting.time}\u00a0${uiText("meetings.hourLabel", "Uhr")}`,
      agenda.meeting.location
    ].filter(Boolean).join(" · ")
  );
  document
    .getElementById("agendaList")
    .replaceChildren(
      ...agenda.items.map((item) =>
        createAgendaItem(item, tags[item.number], motions[item.number])
      )
    );
  setMeetingText(
    "agendaUpdated",
    `${uiText("meetings.updatedLabel", "Stand")} ` +
    `${formatMeetingDate(exported, { day: "2-digit", month: "2-digit", year: "numeric" })}. ` +
    uiText(
      "agenda.sourceNotice",
      "Nur öffentlicher Teil, ohne Anlagen. Maßgeblich ist das Original."
    ) +
    (Object.keys(tags).length > 0
      ? ` ${uiText("agenda.tagsNotice", "Die Schlagwörter vergibt dieses Projekt, nicht die Stadt.")}`
      : "")
  );
  setMeetingLink("agendaSource", agenda.sourceUrl);

  const update = () => updateAgendaState(agenda, calendar);

  update();
  document.getElementById("agenda").hidden = false;
  setInterval(update, MEETING_REFRESH_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      update();
    }
  });
}
