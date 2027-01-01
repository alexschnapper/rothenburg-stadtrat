/*
 * Vergangene Sitzungen von Stadtrat und Ausschüssen als Monatskalender und ob
 * ihre Tagesordnung eingepflegt ist.
 * Nutzt site.js, meetings.js, agenda.js und year-picker.js.
 */
// Stadtrat: "2026-11-26", Ausschüsse mit Kürzel: "2026-09-28-bau".
const AGENDA_ID_PATTERN = /^\d{4}-\d{2}-\d{2}(-[a-z]+)?$/;
const isCouncilId = (id) => id.length === 10;

const meetingId = ({ date, committee }) =>
  committee === "council" ? date : `${date}-${committee}`;

// Mittags in UTC liegt in Rothenburg immer derselbe Kalendertag.
const archiveDate = (date) => new Date(`${date}T12:00:00Z`);

/*
 * Verbindet die gespeicherten Termine mit dem aktuellen Kalender. Bei
 * gleicher Sitzung gilt der Kalender.
 */
function archiveMeetings(history, calendar) {
  const meetings = new Map();

  for (const list of [history, calendar?.pastMeetings]) {
    for (const meeting of Array.isArray(list) ? list : []) {
      meetings.set(meetingId(meeting), meeting);
    }
  }

  return [...meetings.values()].sort((first, second) =>
    meetingId(second).localeCompare(meetingId(first))
  );
}

/*
 * Ohne Auswahl erscheint nur die Tagesordnung einer bevorstehenden
 * Stadtratssitzung. Vergangene Sitzungen und Ausschüsse erscheinen auf Wunsch.
 */
function selectAgendaId(ids, requested, now = new Date()) {
  if (requested) {
    return ids.includes(requested) ? requested : null;
  }

  return (
    ids
      .filter(isCouncilId)
      .sort()
      .find(
        (date) => meetingDayNumber(archiveDate(date)) >= meetingDayNumber(now)
      ) ?? null
  );
}

const committeeLabel = (committee) =>
  uiText(`committees.${committee}`, "Ausschuss");

const createCommitteeTag = (committee) =>
  createElement(
    "span",
    `committee-tag${committee === "council" ? " committee-council" : ""}`,
    committeeLabel(committee)
  );

// "12 Punkte · 10 mit Beschlusstext"
/** @param {{ items?: number, resolutions?: number }} [counts] */
function describeCounts({ items, resolutions } = {}) {
  if (!items) {
    return uiText("archive.available", "Tagesordnung eingepflegt");
  }

  const text =
    items === 1
      ? uiText("archive.oneItem", "1 Punkt")
      : uiText("archive.items", "{count} Punkte");
  const parts = [text.replace("{count}", String(items))];

  if (resolutions > 0) {
    parts.push(
      uiText("archive.withResolution", "{count} mit Beschlusstext").replace(
        "{count}",
        String(resolutions)
      )
    );
  }

  return parts.join(" · ");
}

/*
 * Füllt die Textfelder des Formulars aus. Auswahlfelder kann GitHub so nicht
 * sicher setzen, deshalb steht das Gremium im Titel. Die Adresse kommt aus dem
 * Link im Footer; ohne ihn gibt es auch hier keinen.
 */
function contributeUrl({ date, agendaUrl }, label) {
  const link = /** @type {HTMLAnchorElement | null} */ (
    document.getElementById("contributeLink")
  );
  const form = link?.href;

  if (!form) {
    return null;
  }

  const url = new URL(form);
  const day = date.split("-").reverse().join(".");

  url.searchParams.set("title", `[Unterlagen]: ${label} ${day}`);
  url.searchParams.set("datum", day);

  if (agendaUrl) {
    url.searchParams.set("link", agendaUrl);
  }

  // GitHub soll Leerzeichen als %20 bekommen, nicht als "+".
  return url.href.replaceAll("+", "%20");
}

function createArchiveItem(meeting, isAvailable, isShown, counts) {
  const { date, committee, title, agendaUrl } = meeting;
  const item = createElement("li", "archive-item");
  const longDate = formatMeetingDate(archiveDate(date), {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  // Das Jahr steht schon in der Überschrift.
  const shortDate = longDate.replace(/ \d{4}$/, "");
  const label = committeeLabel(committee);
  // Beim Stadtrat nennt der Kalender den Anlass, etwa "2. Lesung Haushalt".
  const subject =
    committee === "council" ? title.replace(/^Stadtrat\s*–?\s*/, "") : "";
  const name = createElement("p", "archive-date");
  const status = createElement(
    "p",
    isAvailable ? "archive-available" : "archive-missing",
    isAvailable
      ? describeCounts(counts[meetingId(meeting)])
      : uiText("archive.missing", "Noch nicht eingepflegt")
  );

  if (isAvailable) {
    const link = createElement("a", "", shortDate);

    link.href = `?sitzung=${meetingId(meeting)}#agenda`;
    link.setAttribute("aria-label", `${longDate}, ${label}`);

    if (isShown) {
      link.setAttribute("aria-current", "true");
    }

    name.append(link);
  } else {
    name.append(shortDate);
  }

  name.append(" ", createCommitteeTag(committee));

  if (subject) {
    name.append(createElement("span", "archive-subject", ` ${subject}`));
  }

  if (!isAvailable) {
    const links = [
      [uiText("archive.original", "Original bei der Stadt ansehen"), agendaUrl],
      [
        uiText("archive.contribute", "Unterlagen beitragen"),
        contributeUrl(meeting, label)
      ]
    ];

    for (const [text, href] of links.filter(([, target]) => target)) {
      const link = createElement("a", "", text);

      link.href = href;
      link.target = "_blank";
      link.rel = "noopener";
      link.setAttribute(
        "aria-label",
        `${text} (externer Link): ${longDate}, ${label}`
      );
      status.append(" · ", link);
    }
  }

  item.append(name, status);

  return item;
}

/*
 * "manual" steht bei Sitzungen, die nur durch einen Import bekannt sind. Für
 * diese Jahre fehlt eine Terminliste, also auch eine Gesamtzahl.
 */
const isListed = ({ manual }) => !manual;
const isCouncil = ({ committee }) => committee === "council";

const countAvailable = (meetings, ids) =>
  meetings.filter((meeting) => ids.includes(meetingId(meeting))).length;

const fillCounts = (text, count, total) =>
  text.replace("{count}", String(count)).replace("{total}", String(total));

const ARCHIVE_WEEKDAYS = [
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
  "Sonntag"
];

const monthOf = ({ date }) => date.slice(0, 7);
const formatMonth = (month, options = { month: "long", year: "numeric" }) =>
  formatMeetingDate(archiveDate(`${month}-01`), options);

const meetingTotal = (count) =>
  (count === 1
    ? uiText("archive.oneMeeting", "1 Sitzung")
    : uiText("archive.meetings", "{count} Sitzungen")
  ).replace("{count}", String(count));

// Zahl der Leerfelder vor dem Ersten (Woche ab Montag) und der Tage.
function monthLayout(month) {
  const [year, number] = month.split("-").map(Number);

  return {
    offset: (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7,
    days: new Date(Date.UTC(year, number, 0)).getUTCDate()
  };
}

/*
 * Tag mit Sitzungen. Die Punkte darunter sind nur Bild, der Name des Knopfs
 * nennt die Gremien und ob eine Tagesordnung fehlt.
 */
function createCalendarDay(day, meetings, ids, isSelected, onSelect) {
  const { date } = meetings[0];
  const isMissing = meetings.some(
    (meeting) => !ids.includes(meetingId(meeting))
  );
  const marks = createElement(
    "span",
    "calendar-marks",
    ...meetings.map((meeting) =>
      createElement(
        "span",
        `calendar-mark${isCouncil(meeting) ? " calendar-mark-council" : ""}`
      )
    )
  );
  const button = createElement(
    "button",
    `calendar-day${isMissing ? " calendar-day-missing" : ""}`,
    String(day),
    marks
  );

  marks.setAttribute("aria-hidden", "true");
  button.type = "button";
  button.dataset.date = date;
  button.setAttribute("aria-pressed", String(isSelected));
  button.setAttribute(
    "aria-label",
    [
      `${formatMeetingDate(archiveDate(date), { day: "numeric", month: "long" })}: ${meetings
        .map(({ committee }) => committeeLabel(committee))
        .join(", ")}`,
      isMissing ? uiText("archive.missing", "Noch nicht eingepflegt") : ""
    ]
      .filter(Boolean)
      .join(", ")
  );
  button.addEventListener("click", () => onSelect(date));

  return button;
}

function createCalendarTable(month, meetings, ids, selectedDate, onSelect) {
  const { offset, days } = monthLayout(month);
  const head = createElement("tr");
  const body = createElement("tbody");
  const cells = [
    ...Array.from({ length: offset }, () => createElement("td")),
    ...Array.from({ length: days }, (_, index) => {
      const date = `${month}-${String(index + 1).padStart(2, "0")}`;
      const onDay = meetings.filter((meeting) => meeting.date === date);

      return createElement(
        "td",
        "",
        onDay.length > 0
          ? createCalendarDay(
              index + 1,
              onDay,
              ids,
              date === selectedDate,
              onSelect
            )
          : createElement("span", "calendar-empty-day", String(index + 1))
      );
    })
  ];

  // Immer sechs Wochen, damit beim Blättern nichts springt.
  while (cells.length < 42) {
    cells.push(createElement("td"));
  }

  for (const weekday of ARCHIVE_WEEKDAYS) {
    const cell = createElement("th", "", weekday.slice(0, 2));

    cell.scope = "col";
    cell.abbr = weekday;
    head.append(cell);
  }

  for (let start = 0; start < cells.length; start += 7) {
    body.append(createElement("tr", "", ...cells.slice(start, start + 7)));
  }

  return createElement(
    "table",
    "calendar-table",
    createElement("caption", "visually-hidden", formatMonth(month)),
    createElement("thead", "", head),
    body
  );
}

// Angeboten wird nur, was in der Liste vorkommt, der Stadtrat zuerst.
function usedCommittees(meetings) {
  const committees = [...new Set(meetings.map(({ committee }) => committee))];

  return committees
    .map((committee) => [committee, committeeLabel(committee)])
    .sort(
      ([first, firstLabel], [second, secondLabel]) =>
        Number(second === "council") - Number(first === "council") ||
        firstLabel.localeCompare(secondLabel, "de")
    );
}

const committeeOptions = (meetings) => [
  new Option(uiText("archive.filterAll", "Alle Gremien"), ""),
  ...usedCommittees(meetings).map(
    ([committee, label]) => new Option(label, committee)
  )
];

/*
 * Ein Knopf je Gremium, mehrere lassen sich verbinden. "Alle Gremien" setzt
 * die Auswahl zurück, ein zweiter Klick auf ein Gremium nimmt es heraus.
 */
function setupArchiveFilter(meetings, onChange) {
  const selected = new Set();
  const chips = [
    ["", uiText("archive.filterAll", "Alle Gremien")],
    ...usedCommittees(meetings)
  ].map(([committee, label]) => {
    const chip = createElement("button", "archive-chip", label);

    chip.type = "button";
    chip.addEventListener("click", () => {
      if (!committee) {
        selected.clear();
      } else if (!selected.delete(committee)) {
        selected.add(committee);
      }

      update();
      onChange(selected);
    });

    return [committee, chip];
  });
  const update = () =>
    chips.forEach(([committee, chip]) =>
      chip.setAttribute(
        "aria-pressed",
        String(committee ? selected.has(committee) : selected.size === 0)
      )
    );

  document
    .getElementById("archiveFilter")
    .replaceChildren(...chips.map(([, chip]) => chip));
  update();
}

// Der Balken ist nur Bild, der Satz darüber nennt dieselben Zahlen.
function createProgress(text, meetings, ids) {
  const count = countAvailable(meetings, ids);
  const item = createElement("li", "archive-progress-item");
  const track = createElement("div", "archive-track");
  const bar = createElement("div", "archive-bar");

  bar.style.width = `${(count / meetings.length) * 100}%`;
  track.setAttribute("aria-hidden", "true");
  track.append(bar);
  item.append(
    createElement(
      "p",
      "",
      fillCounts(text, count, meetings.length).replace(
        "{since}",
        formatMeetingDate(archiveDate(meetings.at(-1).date), {
          month: "long",
          year: "numeric"
        })
      )
    ),
    track
  );

  return item;
}

function renderArchiveProgress(meetings, ids) {
  const listed = meetings.filter(isListed);
  const older = countAvailable(
    meetings.filter((meeting) => !isListed(meeting)),
    ids
  );
  const groups = [
    [
      uiText(
        "archive.summary",
        "{count} von {total} Stadtratssitzungen seit {since} sind eingepflegt."
      ),
      listed.filter(isCouncil)
    ],
    [
      uiText(
        "archive.summaryCommittees",
        "{count} von {total} Ausschusssitzungen seit {since} sind eingepflegt."
      ),
      listed.filter((meeting) => !isCouncil(meeting))
    ]
  ].filter(([, group]) => group.length > 0);

  document
    .getElementById("archiveSummary")
    .replaceChildren(
      ...groups.map(([text, group]) => createProgress(text, group, ids))
    );
  setMeetingText(
    "archiveOlder",
    older > 0
      ? uiText(
          "archive.older",
          "Dazu kommen ältere Sitzungen ohne vollständige Terminliste, eingepflegt: {count}."
        ).replace("{count}", String(older))
      : ""
  );
  document.getElementById("archiveProgress").hidden = groups.length === 0;
}

function describeArchiveYear(year, meetings, ids) {
  const isComplete = meetings.every(isListed);

  return fillCounts(
    isComplete
      ? uiText("archive.year", "{year}: {count} von {total} Tagesordnungen eingepflegt.")
      : uiText(
          "archive.yearIncomplete",
          "{year}: {count} Tagesordnungen eingepflegt, weitere Sitzungen können fehlen."
        ),
    countAvailable(meetings, ids),
    meetings.length
  ).replace("{year}", year);
}

function setupArchive(history, calendar, ids, shownId, counts) {
  const meetings = archiveMeetings(history, calendar);

  if (meetings.length === 0) {
    return;
  }

  const element = (id) => document.getElementById(id);
  const years = [...new Set(meetings.map(({ date }) => date.slice(0, 4)))].reverse();
  const shown = meetings.find((meeting) => meetingId(meeting) === shownId);
  // Neueste zuerst, wie "meetings"
  let matches = meetings;
  let month = monthOf(shown ?? meetings[0]);
  let selectedDate = null;

  const picker = createYearPicker(element("archiveYear"), {
    label: uiText("archive.yearLabel", "Jahr"),
    years,
    onChange: (year) => showMonth(latestMonth(year) ?? `${year}-12`)
  });
  const latestMonth = (year) => {
    const meeting = matches.find(({ date }) => date.startsWith(year));

    return meeting && monthOf(meeting);
  };
  // Nächster Monat mit Sitzungen in dieser Richtung, auch in anderen Jahren
  const neighborMonth = (step) =>
    step < 0
      ? matches.map(monthOf).find((value) => value < month)
      : matches.map(monthOf).findLast((value) => value > month);

  // Nach dem Neuzeichnen soll der Fokus nicht verloren gehen.
  const focusDay = (date) =>
    /** @type {HTMLElement} */ (
      element("archiveCalendar").querySelector(`[data-date="${date}"]`)
    ).focus();

  const render = () => {
    const year = month.slice(0, 4);
    const inYear = matches.filter(({ date }) => date.startsWith(year));
    const inMonth = inYear.filter((meeting) => monthOf(meeting) === month);
    const listed = selectedDate
      ? inMonth.filter(({ date }) => date === selectedDate)
      : inMonth;

    picker.set(year);
    element("archiveYearStatus").textContent =
      inYear.length > 0
        ? describeArchiveYear(year, inYear, ids)
        : uiText("archive.empty", "Für diese Auswahl sind keine Sitzungen bekannt.");
    element("archiveMonth").textContent = formatMonth(month);

    const arrows = /** @type {HTMLButtonElement[]} */ ([
      element("archivePrevious"),
      element("archiveNext")
    ]);
    const focused = arrows.find((button) => button === document.activeElement);

    arrows[0].disabled = !neighborMonth(-1);
    arrows[1].disabled = !neighborMonth(1);

    // Ein gesperrter Pfeil verliert den Fokus. Er geht zum Namen des Monats.
    if (focused?.disabled) {
      element("archiveMonth").focus();
    }

    element("archiveCalendar").replaceChildren(
      createCalendarTable(month, inMonth, ids, selectedDate, (date) => {
        // Ein zweiter Klick zeigt wieder den ganzen Monat.
        selectedDate = date === selectedDate ? null : date;
        render();
        focusDay(date);
      })
    );
    element("archivePeriod").textContent = `${
      selectedDate
        ? formatMeetingDate(archiveDate(selectedDate), {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
          })
        : formatMonth(month)
    }: ${meetingTotal(listed.length)}`;
    element("archiveAll").hidden = !selectedDate;
    // Im Monat steht der früheste Termin oben, wie im Kalender.
    element("archiveList").replaceChildren(
      ...[...listed]
        .reverse()
        .map((meeting) =>
          createArchiveItem(
            meeting,
            ids.includes(meetingId(meeting)),
            meetingId(meeting) === shownId,
            counts
          )
        )
    );
  };
  const showMonth = (value) => {
    month = value;
    selectedDate = null;
    render();
  };

  for (const [id, step] of [["archivePrevious", -1], ["archiveNext", 1]]) {
    element(id).addEventListener("click", () => showMonth(neighborMonth(step)));
  }

  element("archiveAll").addEventListener("click", () => {
    const date = selectedDate;

    selectedDate = null;
    render();
    // Der Knopf verschwindet, der Fokus geht zum Tag.
    focusDay(date);
  });
  setupArchiveFilter(meetings, (committees) => {
    matches = meetings.filter(
      ({ committee }) => committees.size === 0 || committees.has(committee)
    );
    element("archiveStatus").textContent =
      committees.size === 0
        ? ""
        : (matches.length === 1
            ? uiText("archive.filterOne", "1 Sitzung in dieser Auswahl.")
            : uiText("archive.filterMany", "{count} Sitzungen in dieser Auswahl.")
          ).replace("{count}", String(matches.length));

    // Manche Gremien tagen selten: Dann geht der neueste passende Monat auf.
    showMonth(
      matches.some((meeting) => monthOf(meeting) === month)
        ? month
        : latestMonth(month.slice(0, 4)) ?? monthOf(matches[0])
    );
  });
  render();
  renderArchiveProgress(meetings, ids);
  element("archive").hidden = false;
}
