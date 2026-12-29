/*
 * Vergangene Stadtratssitzungen und ob ihre Tagesordnung eingepflegt ist.
 * Nutzt site.js, meetings.js und agendaElement() aus agenda.js.
 */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Mittags in UTC liegt in Rothenburg immer derselbe Kalendertag.
const archiveDate = (date) => new Date(`${date}T12:00:00Z`);

/*
 * Verbindet die gespeicherten Termine mit dem aktuellen Kalender. Bei
 * gleichem Datum gilt der Kalender.
 */
function archiveMeetings(history, calendar) {
  const meetings = new Map();

  for (const list of [history, calendar?.pastCouncil]) {
    for (const meeting of Array.isArray(list) ? list : []) {
      meetings.set(meeting.date, meeting);
    }
  }

  return [...meetings.values()].sort((first, second) =>
    second.date.localeCompare(first.date)
  );
}

// Ohne Auswahl erscheint die nächste Tagesordnung, sonst die neueste.
function selectAgendaDate(dates, requested, now = new Date()) {
  if (requested) {
    return dates.includes(requested) ? requested : null;
  }

  const sorted = [...dates].sort();

  return (
    sorted.find(
      (date) => meetingDayNumber(archiveDate(date)) >= meetingDayNumber(now)
    ) ??
    sorted.at(-1) ??
    null
  );
}

function createArchiveItem({ date, title, agendaUrl }, isAvailable, isShown) {
  const item = agendaElement("li", "archive-item");
  const longDate = formatMeetingDate(archiveDate(date), {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  const subject = title.replace(/^Stadtrat\s*–?\s*/, "");
  const name = agendaElement("p", "archive-date");
  const status = agendaElement(
    "p",
    isAvailable ? "archive-available" : "archive-missing",
    isAvailable
      ? uiText("archive.available", "Tagesordnung eingepflegt")
      : uiText("archive.missing", "Noch nicht eingepflegt")
  );

  if (isAvailable) {
    const link = agendaElement("a", "", longDate);

    link.href = `?sitzung=${date}#agenda`;

    if (isShown) {
      link.setAttribute("aria-current", "true");
    }

    name.append(link);
  } else {
    name.append(longDate);
  }

  if (subject) {
    name.append(agendaElement("span", "archive-subject", ` ${subject}`));
  }

  if (!isAvailable && agendaUrl) {
    const original = agendaElement(
      "a",
      "",
      uiText("archive.original", "Original ansehen")
    );

    original.href = agendaUrl;
    original.target = "_blank";
    original.rel = "noopener";
    original.setAttribute(
      "aria-label",
      `${original.textContent}: ${longDate}`
    );
    status.append(" · ", original);
  }

  item.append(name, status);

  return item;
}

function createArchiveYear(year, meetings, dates, shownDate, isOpen) {
  const details = agendaElement("details", "archive-year");
  const list = agendaElement("ul", "archive-list");
  const count = meetings.filter(({ date }) => dates.includes(date)).length;

  details.open = isOpen;
  list.setAttribute("role", "list");
  list.append(
    ...meetings.map((meeting) =>
      createArchiveItem(
        meeting,
        dates.includes(meeting.date),
        meeting.date === shownDate
      )
    )
  );
  details.append(
    agendaElement(
      "summary",
      "",
      uiText("archive.year", "{year}: {count} von {total} eingepflegt")
        .replace("{year}", year)
        .replace("{count}", String(count))
        .replace("{total}", String(meetings.length))
    ),
    list
  );

  return details;
}

function setupArchive(history, calendar, dates, shownDate) {
  const meetings = archiveMeetings(history, calendar);

  if (meetings.length === 0) {
    return;
  }

  const years = [...new Set(meetings.map(({ date }) => date.slice(0, 4)))];
  const openYear = shownDate?.slice(0, 4);
  const count = meetings.filter(({ date }) => dates.includes(date)).length;

  setMeetingText(
    "archiveSummary",
    uiText(
      "archive.summary",
      "{count} von {total} Stadtratssitzungen seit {since} sind eingepflegt."
    )
      .replace("{count}", String(count))
      .replace("{total}", String(meetings.length))
      .replace(
        "{since}",
        formatMeetingDate(archiveDate(meetings.at(-1).date), {
          month: "long",
          year: "numeric"
        })
      )
  );
  document.getElementById("archiveYears").replaceChildren(
    ...years.map((year, index) =>
      createArchiveYear(
        year,
        meetings.filter(({ date }) => date.startsWith(year)),
        dates,
        shownDate,
        index === 0 || year === openYear
      )
    )
  );
  document.getElementById("archive").hidden = false;
}
