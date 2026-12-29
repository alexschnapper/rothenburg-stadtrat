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

function countAvailable(meetings, dates) {
  return meetings.filter(({ date }) => dates.includes(date)).length;
}

const fillCounts = (text, count, total) =>
  text.replace("{count}", String(count)).replace("{total}", String(total));

/*
 * "manual" steht bei Sitzungen, die nur durch einen Import bekannt sind. Für
 * diese Jahre fehlt eine Terminliste, also auch eine Gesamtzahl.
 */
const isListed = ({ manual }) => !manual;

// Ein Reiter mit Jahr und Stand und der zugehörige Bereich mit der Liste.
function createArchiveYear(year, meetings, dates, shownDate) {
  const tab = agendaElement("button", "archive-tab");
  const panel = agendaElement("div", "archive-panel");
  const list = agendaElement("ul", "archive-list");
  const isComplete = meetings.every(isListed);

  tab.type = "button";
  tab.id = `archiveTab${year}`;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", `archivePanel${year}`);
  tab.append(
    agendaElement("span", "archive-tab-year", year),
    " ",
    agendaElement(
      "span",
      "archive-tab-count",
      fillCounts(
        isComplete
          ? uiText("archive.year", "{count} von {total}")
          : uiText("archive.yearIncomplete", "{count} eingepflegt"),
        countAvailable(meetings, dates),
        meetings.length
      )
    )
  );

  panel.id = `archivePanel${year}`;
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  panel.tabIndex = 0;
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

  if (!isComplete) {
    panel.append(
      agendaElement(
        "p",
        "archive-incomplete",
        uiText(
          "archive.incomplete",
          "Für {year} liegt keine vollständige Terminliste vor. Weitere Sitzungen können fehlen."
        ).replace("{year}", year)
      )
    );
  }

  panel.append(list);

  return { tab, panel };
}

// Nur der gewählte Reiter liegt in der Tab-Reihenfolge, Pfeiltasten wechseln.
function setupArchiveTabs(years, selectedIndex) {
  const select = (index) =>
    years.forEach(({ tab, panel }, other) => {
      tab.setAttribute("aria-selected", String(other === index));
      tab.tabIndex = other === index ? 0 : -1;
      panel.hidden = other !== index;
    });

  years.forEach(({ tab }, index) => {
    tab.addEventListener("click", () => select(index));
    tab.addEventListener("keydown", (event) => {
      const target = {
        ArrowLeft: (index - 1 + years.length) % years.length,
        ArrowRight: (index + 1) % years.length,
        Home: 0,
        End: years.length - 1
      }[event.key];

      if (target !== undefined) {
        event.preventDefault();
        select(target);
        years[target].tab.focus();
      }
    });
  });

  select(selectedIndex);
}

// Der Balken ist nur Bild, der Satz darüber nennt dieselben Zahlen.
function renderArchiveProgress(allMeetings, dates) {
  const meetings = allMeetings.filter(isListed);
  const count = countAvailable(meetings, dates);
  const older = countAvailable(
    allMeetings.filter((meeting) => !isListed(meeting)),
    dates
  );

  if (meetings.length === 0) {
    return;
  }

  setMeetingText(
    "archiveOlder",
    older > 0
      ? uiText(
          "archive.older",
          "Dazu kommen ältere Sitzungen ohne vollständige Terminliste, eingepflegt: {count}."
        ).replace("{count}", String(older))
      : ""
  );

  setMeetingText(
    "archiveSummary",
    fillCounts(
      uiText(
        "archive.summary",
        "{count} von {total} Stadtratssitzungen seit {since} sind eingepflegt."
      ),
      count,
      meetings.length
    ).replace(
      "{since}",
      formatMeetingDate(archiveDate(meetings.at(-1).date), {
        month: "long",
        year: "numeric"
      })
    )
  );
  document.getElementById("archiveBar").style.width =
    `${(count / meetings.length) * 100}%`;
  document.getElementById("archiveProgress").hidden = false;
}

function setupArchive(history, calendar, dates, shownDate) {
  const meetings = archiveMeetings(history, calendar);

  if (meetings.length === 0) {
    return;
  }

  const names = [...new Set(meetings.map(({ date }) => date.slice(0, 4)))];
  const years = names.map((year) =>
    createArchiveYear(
      year,
      meetings.filter(({ date }) => date.startsWith(year)),
      dates,
      shownDate
    )
  );

  document
    .getElementById("archiveTabs")
    .replaceChildren(...years.map(({ tab }) => tab));
  document
    .getElementById("archivePanels")
    .replaceChildren(...years.map(({ panel }) => panel));
  setupArchiveTabs(
    years,
    Math.max(0, names.indexOf(shownDate?.slice(0, 4)))
  );
  renderArchiveProgress(meetings, dates);
  document.getElementById("archive").hidden = false;
}
