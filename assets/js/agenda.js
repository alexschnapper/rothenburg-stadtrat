/*
 * Lesbare Tagesordnung unter dem Plan. Nutzt uiText() aus seatmap.js und
 * die Datumshelfer aus meetings.js.
 */

// Vergleicht nur Kalendertage: 0 = heute, negativ = vergangen.
function daysUntilAgenda(agenda, now) {
  const [year, month, day] = agenda.meeting.date.split("-").map(Number);

  return Date.UTC(year, month - 1, day) / 86_400_000 - meetingDayNumber(now);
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

function createAgendaItem(item) {
  const element = agendaElement("li", "agenda-item");

  if (item.number.includes(".")) {
    element.classList.add("agenda-subitem");
  }

  if (!item.proposal) {
    element.append(createAgendaTitle(item));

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

  return element;
}

function agendaTexts(days) {
  if (days < 0) {
    return {
      title: uiText("agenda.pastTitle", "Letzte Sitzung: Tagesordnung"),
      link: uiText("agenda.pastLink", "Tagesordnung der letzten Sitzung lesen"),
      notice: uiText(
        "agenda.pastNotice",
        "Die Beschlussvorschläge stammen aus der Zeit vor der Sitzung. Wie der Stadtrat entschieden hat, steht hier nicht."
      )
    };
  }

  return {
    title:
      days === 0
        ? uiText("agenda.todayTitle", "Heute im Stadtrat: Tagesordnung")
        : uiText("agenda.nextTitle", "Nächste Sitzung: Tagesordnung"),
    link: uiText("agenda.nextLink", "Tagesordnung hier lesen"),
    notice: uiText(
      "agenda.nextNotice",
      "Die Beschlussvorschläge stammen von der Verwaltung. Der Stadtrat kann anders entscheiden."
    )
  };
}

function updateAgendaState(agenda, now = new Date()) {
  const days = daysUntilAgenda(agenda, now);
  const { title, link, notice } = agendaTexts(days);

  document
    .getElementById("agenda")
    .classList.toggle("agenda-today", days === 0);

  // setMeetingText() schreibt nur bei Änderungen.
  setMeetingText("agendaTitle", title);
  setMeetingText("agendaNotice", notice);
  setMeetingText("agendaLink", link);
}

function setupAgenda(agenda) {
  if (!agenda?.items?.length || !agenda.meeting?.date) {
    return;
  }

  // Mittags in UTC liegt in Rothenburg immer derselbe Kalendertag.
  const date = new Date(`${agenda.meeting.date}T12:00:00Z`);
  const exported = new Date(`${agenda.exportedAt}T12:00:00Z`);

  setMeetingText(
    "agendaMeeting",
    [
      `${formatMeetingDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ` +
      `${agenda.meeting.time}\u00a0${uiText("meetings.hourLabel", "Uhr")}`,
      agenda.meeting.location
    ].filter(Boolean).join(" · ")
  );
  document
    .getElementById("agendaList")
    .replaceChildren(...agenda.items.map(createAgendaItem));
  setMeetingText(
    "agendaUpdated",
    `${uiText("meetings.updatedLabel", "Stand")} ` +
    `${formatMeetingDate(exported, { day: "2-digit", month: "2-digit", year: "numeric" })}. ` +
    uiText(
      "agenda.sourceNotice",
      "Nur öffentlicher Teil, ohne Anlagen. Maßgeblich ist das Original."
    )
  );
  setMeetingLink("agendaSource", agenda.sourceUrl);

  const update = () => updateAgendaState(agenda);

  update();
  document.getElementById("agenda").hidden = false;
  setInterval(update, MEETING_REFRESH_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      update();
    }
  });
}
