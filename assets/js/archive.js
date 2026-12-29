/*
 * Vergangene Sitzungen von Stadtrat und Ausschüssen und ob ihre Tagesordnung eingepflegt ist.
 * Nutzt site.js, meetings.js und agendaElement() aus agenda.js.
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
  agendaElement(
    "span",
    `committee-tag${committee === "council" ? " committee-council" : ""}`,
    committeeLabel(committee)
  );

// "12 Punkte · 10 mit Beschlusstext"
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

function createArchiveItem(meeting, isAvailable, isShown, counts) {
  const { date, committee, title, agendaUrl } = meeting;
  const item = agendaElement("li", "archive-item");
  const longDate = formatMeetingDate(archiveDate(date), {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  const label = committeeLabel(committee);
  // Beim Stadtrat nennt der Kalender den Anlass, etwa "2. Lesung Haushalt".
  const subject =
    committee === "council" ? title.replace(/^Stadtrat\s*–?\s*/, "") : "";
  const name = agendaElement("p", "archive-date");
  const status = agendaElement(
    "p",
    isAvailable ? "archive-available" : "archive-missing",
    isAvailable
      ? describeCounts(counts[meetingId(meeting)])
      : uiText("archive.missing", "Noch nicht eingepflegt")
  );

  if (isAvailable) {
    const link = agendaElement("a", "", longDate);

    link.href = `?sitzung=${meetingId(meeting)}#agenda`;
    link.setAttribute("aria-label", `${longDate}, ${label}`);

    if (isShown) {
      link.setAttribute("aria-current", "true");
    }

    name.append(link);
  } else {
    name.append(longDate);
  }

  name.append(" ", createCommitteeTag(committee));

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
      `${original.textContent}: ${longDate}, ${label}`
    );
    status.append(" · ", original);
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

// Ein Reiter mit Jahr und Stand und der zugehörige Bereich mit der Liste.
function createArchiveYear(year, isComplete, ids, shownId, counts) {
  const tab = agendaElement("button", "archive-tab");
  const count = agendaElement("span", "archive-tab-count");
  const panel = agendaElement("div", "archive-panel");
  const notice = agendaElement("p", "archive-incomplete");
  const empty = agendaElement(
    "p",
    "archive-incomplete",
    uiText("archive.empty", "Für diese Auswahl sind keine Sitzungen bekannt.")
  );
  const list = agendaElement("ul", "archive-list");

  tab.type = "button";
  tab.id = `archiveTab${year}`;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", `archivePanel${year}`);
  tab.append(agendaElement("span", "archive-tab-year", year), " ", count);

  panel.id = `archivePanel${year}`;
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  panel.tabIndex = 0;
  notice.textContent = uiText(
    "archive.incomplete",
    "Für {year} liegt keine vollständige Terminliste vor. Weitere Sitzungen können fehlen."
  ).replace("{year}", year);
  list.setAttribute("role", "list");
  panel.append(notice, empty, list);

  const update = (meetings) => {
    count.textContent = fillCounts(
      isComplete
        ? uiText("archive.year", "{count} von {total}")
        : uiText("archive.yearIncomplete", "{count} eingepflegt"),
      countAvailable(meetings, ids),
      meetings.length
    );
    notice.hidden = isComplete;
    empty.hidden = meetings.length > 0;
    list.replaceChildren(
      ...meetings.map((meeting) =>
        createArchiveItem(
          meeting,
          ids.includes(meetingId(meeting)),
          meetingId(meeting) === shownId,
          counts
        )
      )
    );
  };

  return { tab, panel, update };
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

  return select;
}

// Angeboten wird nur, was in der Liste vorkommt, der Stadtrat zuerst.
function usedCommittees(meetings) {
  const committees = [...new Set(meetings.map(({ committee }) => committee))];

  return committees
    .map((committee) => [committee, committeeLabel(committee)])
    .sort(
      ([first, firstLabel], [second, secondLabel]) =>
        (second === "council") - (first === "council") ||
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
    const chip = agendaElement("button", "archive-chip", label);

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
  const item = agendaElement("li", "archive-progress-item");
  const track = agendaElement("div", "archive-track");
  const bar = agendaElement("div", "archive-bar");

  bar.style.width = `${(count / meetings.length) * 100}%`;
  track.setAttribute("aria-hidden", "true");
  track.append(bar);
  item.append(
    agendaElement(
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

function setupArchive(history, calendar, ids, shownId, counts) {
  const meetings = archiveMeetings(history, calendar);

  if (meetings.length === 0) {
    return;
  }

  const names = [...new Set(meetings.map(({ date }) => date.slice(0, 4)))];
  const years = names.map((year) =>
    createArchiveYear(
      year,
      meetings.filter(({ date }) => date.startsWith(year)).every(isListed),
      ids,
      shownId,
      counts
    )
  );
  const show = (committees) => {
    const matches = meetings.filter(
      ({ committee }) => committees.size === 0 || committees.has(committee)
    );
    const inYear = names.map((year) =>
      matches.filter(({ date }) => date.startsWith(year))
    );
    const shown = years.findIndex(({ panel }) => !panel.hidden);

    years.forEach(({ update }, index) => update(inYear[index]));

    // Manche Gremien gab es nur in einzelnen Jahren.
    if (inYear[shown].length === 0) {
      selectYear(inYear.findIndex((list) => list.length > 0));
    }

    document.getElementById("archiveStatus").textContent =
      committees.size === 0
        ? ""
        : (matches.length === 1
            ? uiText("archive.filterOne", "1 Sitzung in dieser Auswahl.")
            : uiText("archive.filterMany", "{count} Sitzungen in dieser Auswahl.")
          ).replace("{count}", String(matches.length));
  };

  document
    .getElementById("archiveTabs")
    .replaceChildren(...years.map(({ tab }) => tab));
  document
    .getElementById("archivePanels")
    .replaceChildren(...years.map(({ panel }) => panel));

  const selectYear = setupArchiveTabs(
    years,
    Math.max(0, names.indexOf(shownId?.slice(0, 4)))
  );

  setupArchiveFilter(meetings, show);
  show(new Set());
  renderArchiveProgress(meetings, ids);
  document.getElementById("archive").hidden = false;
}
