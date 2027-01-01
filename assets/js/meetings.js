/*
 * Nächste Sitzung mit Countdown. Nutzt uiText() aus site.js und wird in
 * sessions.js nach dem Laden der Daten aufgerufen.
 */
const MEETING_TIME_ZONE = "Europe/Berlin";
const MEETING_REFRESH_MS = 60 * 1000;

// Der Kalender wird montags und freitags abgerufen. Nach zehn Tagen sind
// mindestens zwei Abrufe ausgefallen.
const MEETING_STALE_DAYS = 10;

function formatMeetingDate(date, options) {
  return new Intl.DateTimeFormat("de-DE", {
    ...options,
    timeZone: MEETING_TIME_ZONE
  }).format(date);
}

function formatMeetingTime(date) {
  return formatMeetingDate(date, {
    hour: "2-digit",
    minute: "2-digit"
  });
}

// Fortlaufende Nummer des Kalendertags in Rothenburg, unabhängig von
// Uhrzeit, Zeitumstellung und Zeitzone des Geräts.
function meetingDayNumber(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      timeZone: MEETING_TIME_ZONE
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, Number(value)])
  );

  return Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000;
}

function meetingCountdown(start, now) {
  const days = meetingDayNumber(start) - meetingDayNumber(now);

  if (days <= 0) {
    return uiText("meetings.today", "Heute um {time} Uhr").replace(
      "{time}",
      formatMeetingTime(start)
    );
  }

  if (days === 1) {
    return uiText("meetings.tomorrow", "Morgen");
  }

  return uiText("meetings.inDays", "Noch {days} Tage").replace(
    "{days}",
    String(days)
  );
}

// Hinweis bei altem Stand, sonst leer
function staleMeetingsText(updatedAt, now) {
  const days = meetingDayNumber(now) - meetingDayNumber(new Date(updatedAt));

  return days < MEETING_STALE_DAYS
    ? ""
    : uiText(
        "meetings.staleNotice",
        "Seit {days} Tagen nicht aktualisiert. Bitte prüfe den Termin im Ratsinformationssystem."
      ).replace("{days}", String(days));
}

/*
 * Der Plan zeigt den Stadtrat, deshalb steht dessen nächste Sitzung im
 * Vordergrund. Eine frühere Sitzung eines anderen Gremiums ist "earlier".
 */
function selectMeetings(meetings, now) {
  const upcoming = meetings
    .filter(({ end }) => new Date(end) > now)
    .sort((first, second) => Date.parse(first.start) - Date.parse(second.start));
  const main =
    upcoming.find(({ type }) => type === "council") ?? upcoming[0] ?? null;
  const earlier = upcoming[0] === main ? null : upcoming[0];

  return { main, earlier };
}

function setMeetingText(id, text) {
  const element = document.getElementById(id);

  // Nur bei Änderungen schreiben, damit Hilfsmittel nicht neu einlesen.
  if (element.textContent !== text) {
    element.textContent = text;
  }

  element.hidden = !text;
}

function setMeetingLink(id, url) {
  const link = /** @type {HTMLAnchorElement} */ (document.getElementById(id));

  link.hidden = !url;

  if (url) {
    link.href = url;
  } else {
    link.removeAttribute("href");
  }
}

function renderMeetings({ updatedAt, meetings }, now = new Date()) {
  const section = document.getElementById("nextMeeting");
  const { main, earlier } = selectMeetings(meetings, now);

  section.hidden = !main;
  document.getElementById("meetingsEmpty").hidden = Boolean(main);

  if (!main) {
    return;
  }

  const start = new Date(main.start);
  const isCouncil = main.type === "council";
  const longDate = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
  const shortDate = { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" };
  const hour = uiText("meetings.hourLabel", "Uhr");

  setMeetingText(
    "nextMeetingTitle",
    isCouncil
      ? uiText("meetings.councilTitle", "Nächste Stadtratssitzung")
      : uiText("meetings.otherTitle", "Nächste Sitzung")
  );
  setMeetingText("nextMeetingCountdown", meetingCountdown(start, now));
  setMeetingText(
    "nextMeetingDate",
    `${formatMeetingDate(start, longDate)}, ${formatMeetingTime(start)}\u00a0${hour}`
  );
  /** @type {HTMLTimeElement} */ (
    document.getElementById("nextMeetingDate")
  ).dateTime = main.start;
  setMeetingText(
    "nextMeetingSubject",
    isCouncil ? main.title.replace(/^Stadtrat\s*–?\s*/, "") : main.title
  );
  setMeetingText("nextMeetingLocation", main.location);
  setMeetingLink("nextMeetingAgenda", main.agendaUrl);

  let earlierText = "";

  if (earlier) {
    const earlierStart = new Date(earlier.start);

    earlierText =
      `${uiText("meetings.earlierLabel", "Davor:")} ${earlier.title}, ` +
      `${formatMeetingDate(earlierStart, shortDate)}, ` +
      `${formatMeetingTime(earlierStart)}\u00a0${hour}`;
  }

  setMeetingText("earlierMeeting", earlierText);
  setMeetingText("meetingsStale", staleMeetingsText(updatedAt, now));

  const updated = formatMeetingDate(new Date(updatedAt), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });

  setMeetingText(
    "nextMeetingUpdated",
    `${uiText("meetings.updatedLabel", "Stand")} ${updated}. ` +
    uiText(
      "meetings.sourceNotice",
      "Maßgeblich sind die Angaben im Ratsinformationssystem."
    )
  );
}

// Führt "update" sofort und danach jede Minute aus.
function keepUpdated(update) {
  update();
  setInterval(update, MEETING_REFRESH_MS);

  // Zeitgeber ruhen in Hintergrund-Tabs und gesperrten Smartphones.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      update();
    }
  });
}

function setupMeetings(data) {
  if (
    !Array.isArray(data?.meetings) ||
    Number.isNaN(Date.parse(data.updatedAt))
  ) {
    return;
  }

  keepUpdated(() => renderMeetings(data));
}
