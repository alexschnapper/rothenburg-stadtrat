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

const comparableText = (paragraphs) =>
  paragraphs.join("").toLowerCase().replace(/[^\p{L}\d]/gu, "");

/*
 * Vergleicht nur den Wortlaut, ohne Satzzeichen und Leerraum. Fehlt der
 * Vorschlag oder der Beschlusstext, ist das Ergebnis leer.
 */
function resolutionChange(votes, decision) {
  const text = votes.flatMap((vote) => vote.text);

  if (text.length === 0 || decision.length === 0) {
    return "";
  }

  return comparableText(text) === comparableText(decision)
    ? "unchanged"
    : "changed";
}

/*
 * Gefasster Beschluss mit Ergebnis, im Wortlaut des Originals. Steht darin
 * dasselbe wie im Vorschlag, genügt ein Hinweis statt des doppelten Textes.
 */
function createResolution(votes, decision) {
  const part = createAgendaPart(
    uiText("agenda.resolutionLabel", "Beschluss und Abstimmung"),
    [],
    "agenda-resolution"
  );
  const change = resolutionChange(votes, decision);
  const isUnchanged = change === "unchanged";

  if (isUnchanged) {
    part.append(
      agendaElement(
        "p",
        "",
        uiText(
          "agenda.resolutionUnchanged",
          "Abgestimmt wurde über den unveränderten Vorschlag der Verwaltung."
        )
      )
    );
  } else if (change === "changed") {
    part.append(
      agendaElement(
        "p",
        "agenda-change",
        uiText(
          "agenda.resolutionChanged",
          "Der Wortlaut weicht vom Vorschlag der Verwaltung ab."
        )
      )
    );
  }

  for (const vote of votes) {
    part.append(
      ...(isUnchanged && votes.length === 1 ? [] : vote.text).map((paragraph) =>
        agendaElement("p", "", paragraph)
      ),
      agendaElement(
        "p",
        "agenda-vote",
        `${uiText("agenda.voteLabel", "Ergebnis:")} ` +
        (vote.result.join(" · ") ||
          uiText("agenda.voteMissing", "im Original nicht angegeben"))
      )
    );
  }

  return part;
}

// Kurzfassung für die Liste, solange der Punkt zugeklappt ist.
function voteSummary(votes) {
  return votes.length > 1
    ? uiText("agenda.votesMany", "{count} Abstimmungen")
        .replace("{count}", String(votes.length))
    : votes[0].result[0] ?? "";
}

/*
 * Vorhaben, deren Haushaltsstelle der Punkt nennt, zum Beispiel
 * "Im Haushalt 2026: Grundschule".
 */
function createProjectLinks(budgets, names) {
  return Object.entries(budgets).map(([year, projects]) => {
    const part = agendaElement("p", "agenda-projects");

    part.append(
      `${uiText("agenda.projectsLabel", "Im Haushalt {year}:").replace("{year}", year)} `,
      ...projects.flatMap((id, index) => {
        const link = agendaElement("a", "", names[year]?.[id] ?? id);
        link.href = `haushalt/${year}.html#vorhaben-${id}`;

        return index > 0 ? [", ", link] : [link];
      })
    );

    return part;
  });
}

function createAgendaItem(
  item,
  {
    tags = [],
    motions = [],
    votes = [],
    budgets = {},
    projectNames = {},
    isPast = false
  } = {}
) {
  const element = agendaElement("li", "agenda-item");

  element.id = agendaItemId(item);

  if (item.number.includes(".")) {
    element.classList.add("agenda-subitem");
  }

  const hasTags = tags.length + motions.length > 0;

  if (!item.proposal && votes.length === 0) {
    element.append(createAgendaTitle(item));

    if (hasTags) {
      element.append(createAgendaTags(tags, motions));
    }

    return element;
  }

  const {
    kind,
    department,
    background = [],
    costs = [],
    decision = []
  } = item.proposal ?? {};
  const details = agendaElement("details");
  const summary = agendaElement("summary");
  const parts = [
    [uiText("agenda.decisionLabel", "Beschlussvorschlag der Verwaltung"), decision, "agenda-decision"],
    [uiText("agenda.costsLabel", "Finanzielle Auswirkungen"), costs],
    [uiText("agenda.backgroundLabel", "Worum geht es?"), background]
  ];

  summary.append(createAgendaTitle(item));
  details.append(summary);

  if (votes.length > 0) {
    details.append(createResolution(votes, decision));
  } else if (isPast && decision.length > 0) {
    details.append(
      agendaElement(
        "p",
        "agenda-result-missing",
        uiText(
          "agenda.resolutionMissing",
          "Das Ergebnis der Abstimmung ist hier noch nicht eingepflegt."
        )
      )
    );
  }

  details.append(
    ...parts
      .filter(([, paragraphs]) => paragraphs.length > 0)
      .map((part) => createAgendaPart(...part)),
    ...createProjectLinks(budgets, projectNames)
  );

  if (item.proposal) {
    details.append(
      agendaElement(
        "p",
        "agenda-source",
        [`${kind} ${item.reference}`, department].filter(Boolean).join(" · ")
      )
    );
  }

  element.append(details);

  const result = votes.length > 0 ? voteSummary(votes) : "";

  if (result) {
    const short = agendaElement(
      "p",
      "agenda-result",
      `${uiText("agenda.voteLabel", "Ergebnis:")} ${result}`
    );

    // Aufgeklappt steht das Ergebnis schon beim Beschluss. Eine CSS-Regel mit
    // "details[open] ~" wertet Safari beim Aufklappen nicht neu aus.
    details.addEventListener("toggle", () => {
      short.hidden = details.open;
    });
    element.append(short);
  }

  if (hasTags) {
    element.append(createAgendaTags(tags, motions));
  }

  return element;
}

function agendaTexts(state, date, committee, hasResolutions) {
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
    notice: hasResolutions
      ? uiText(
          "agenda.resolutionNotice",
          "Die Beschlussvorschläge stammen von der Verwaltung. Beschluss und Ergebnis stehen dabei, soweit der Beschlusstext der Stadt eingepflegt ist."
        )
      : isCommittee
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

function updateAgendaState(
  agenda,
  calendar,
  hasResolutions = false,
  now = new Date()
) {
  const state = agendaState(agenda, calendar, now);
  const date = agenda.meeting.date.split("-").reverse().join(".");
  const { title, link, notice } = agendaTexts(
    state,
    date,
    agenda.meeting.committee,
    hasResolutions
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
  {
    tags = {},
    motions = {},
    factions = [],
    resolutions = {},
    budgets = {},
    projectNames = {}
  } = {}
) {
  factionNames = Object.fromEntries(
    factions.map(({ id, shortName }) => [id, shortName])
  );

  if (!agenda?.items?.length || !agenda.meeting?.date) {
    return;
  }

  // Mittags in UTC liegt in Rothenburg immer derselbe Kalendertag.
  const date = new Date(`${agenda.meeting.date}T12:00:00Z`);
  const isPast = meetingDayNumber(date) < meetingDayNumber(new Date());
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
        createAgendaItem(item, {
          tags: tags[item.number],
          motions: motions[item.number],
          votes: resolutions[item.number],
          budgets: budgets[item.number],
          projectNames,
          isPast
        })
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

  const update = () =>
    updateAgendaState(agenda, calendar, Object.keys(resolutions).length > 0);

  update();
  document.getElementById("agenda").hidden = false;
  setInterval(update, MEETING_REFRESH_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      update();
    }
  });
}
