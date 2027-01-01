/*
 * Nächste Sitzung je Ausschuss auf der Seite "Stadtrat". Alles andere steht
 * fertig im HTML. Nutzt site.js und meetings.js.
 */
function daysUntil(date, now) {
  const days = meetingDayNumber(date) - meetingDayNumber(now);

  return days <= 0 ? "heute" : days === 1 ? "morgen" : `in ${days} Tagen`;
}

function createNextMeeting({ start, committee }, agendaIds, now) {
  const date = new Date(start);
  // Tagesordnungen heißen nach dem Kalendertag in Rothenburg und dem Kürzel.
  const day = new Date(meetingDayNumber(date) * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const agendaId = `${day}-${committee}`;
  const content = [
    createElement("strong", "", "Nächste Sitzung"),
    ` am ${formatMeetingDate(date, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    })}, ${formatMeetingTime(date)}\u00a0Uhr (${daysUntil(date, now)})`
  ];

  if (agendaIds.includes(agendaId)) {
    const link = createElement("a", "", "Tagesordnung ansehen");

    link.href = `sitzungen.html?sitzung=${agendaId}#agenda`;
    content.push(". ", link);
  }

  return content;
}

function showCommitteeMeetings({ updatedAt, meetings }, agendaIds) {
  const now = new Date();
  let isShown = false;

  /** @type {NodeListOf<HTMLElement>} */
  const elements = document.querySelectorAll("[data-committee]");

  for (const element of elements) {
    const next = meetings.find(
      ({ committee, end }) =>
        committee === element.dataset.committee && new Date(end) > now
    );

    if (next) {
      element.replaceChildren(...createNextMeeting(next, agendaIds, now));
      // Kurzfassung in der Übersicht oben
      document.querySelector(
        `[data-committee-short="${next.committee}"]`
      ).textContent = `Sitzung ${daysUntil(new Date(next.start), now)}`;
      element.hidden = false;
      isShown = true;
    }
  }

  const note = document.getElementById("committeeDates");
  const updated = formatMeetingDate(new Date(updatedAt), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });

  note.textContent =
    `Termine laut Kalender der Stadt, Stand ${updated}. ` +
    staleMeetingsText(updatedAt, now);
  note.hidden = !isShown;
}

// Ohne Termine bleibt die Seite vollständig, nur diese Zeilen fehlen.
Promise.all([
  loadOptionalJson("data/meetings.json"),
  loadOptionalJson("data/agendas/index.json")
]).then(([calendar, agendaIds]) => {
  if (Array.isArray(calendar?.meetings)) {
    showCommitteeMeetings(calendar, agendaIds ?? []);
  }
});
