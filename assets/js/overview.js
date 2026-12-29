/*
 * Aktuelle Angaben auf der Übersicht. Jede Karte lädt für sich: Fehlen
 * Daten, bleibt nur ihre Beschreibung stehen. Nutzt site.js und meetings.js.
 */
function overviewElement(name, className, ...content) {
  const element = document.createElement(name);

  element.className = className;
  element.append(...content);

  return element;
}

function showOverview(id, ...content) {
  const element = document.getElementById(id);

  element.replaceChildren(...content);
  element.hidden = content.length === 0;
}

const overviewMain = (text) => overviewElement("p", "overview-main", text);
const overviewNote = (text) => overviewElement("p", "overview-note", text);

function showSeatmapOverview([factions, councilMembers]) {
  // Größte Fraktion zuerst, bei gleich vielen Sitzen nach dem Alphabet
  const sorted = factions
    .map((faction) => ({
      ...faction,
      seats: councilMembers.filter(({ factionId }) => factionId === faction.id)
        .length
    }))
    .sort(
      (first, second) =>
        second.seats - first.seats ||
        first.shortName.localeCompare(second.shortName, "de")
    );
  const list = overviewElement(
    "ul",
    "overview-factions",
    ...sorted.map(({ shortName, color, textColor, seats }) => {
      const item = overviewElement("li", "", `${shortName} ${seats}`);

      item.style.backgroundColor = color;
      item.style.color = textColor;

      return item;
    })
  );
  list.setAttribute("role", "list");

  showOverview(
    "overviewSeatmap",
    overviewMain(`${councilMembers.length} Mitglieder`),
    overviewNote(`in ${factions.length} Fraktionen, mit Zahl der Sitze:`),
    list
  );
}

function showMeetingOverview({ meetings }, now = new Date()) {
  const { main } = selectMeetings(meetings, now);

  if (!main) {
    showOverview("overviewMeeting");
    return;
  }

  const start = new Date(main.start);
  const date = formatMeetingDate(start, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  showOverview(
    "overviewMeeting",
    overviewMain(meetingCountdown(start, now)),
    overviewNote(
      `${main.type === "council" ? "bis zur nächsten Stadtratssitzung" : main.title}: ` +
      `${date}, ${formatMeetingTime(start)}\u00a0Uhr`
    )
  );
}

function showBudgetOverview({ year, status, entries, yearEnds }) {
  const { operating, capital } = entries.find(
    (entry) => entry.year === year && entry.kind === status
  );
  const { debt } = yearEnds.find((yearEnd) => yearEnd.year === year);
  const millions = (value) =>
    `${(value / 1e6).toLocaleString("de-DE", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })}\u00a0Mio.\u00a0€`;

  showOverview(
    "overviewBudget",
    overviewMain(millions(operating.expenses.total + capital.expenses.total)),
    overviewNote(
      `Gesamthaushalt ${year}${status === "draft" ? ", Entwurf" : ""}`
    ),
    overviewNote(`Schulden Ende ${year}: voraussichtlich ${millions(debt)}`)
  );
}

async function loadOverview(files, show) {
  try {
    const data = await Promise.all(files.map(loadJson));

    show(data);
  } catch (error) {
    console.warn(error);
  }
}

loadOverview(
  ["data/factions.json", "data/council-members.json"],
  showSeatmapOverview
);
loadOverview(["data/budget.json"], ([budget]) => showBudgetOverview(budget));
loadOverview(["data/meetings.json"], ([calendar]) => {
  const update = () => showMeetingOverview(calendar);

  update();
  setInterval(update, MEETING_REFRESH_MS);

  // Zeitgeber ruhen in Hintergrund-Tabs und gesperrten Smartphones.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      update();
    }
  });
});
