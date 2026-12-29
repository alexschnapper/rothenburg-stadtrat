/*
 * Seite "Sitzungen": nächster Termin, Tagesordnung und vergangene Sitzungen.
 * Fehlt etwas, erscheint das andere trotzdem. "?sitzung=2026-11-26" zeigt
 * eine bestimmte Tagesordnung.
 */
async function initSessions() {
  const [texts, meetings, agendaIndex, history] = await Promise.all(
    [
      "data/ui-texts.json",
      "data/meetings.json",
      "data/agendas/index.json",
      "data/council-meetings.json"
    ].map(loadOptionalJson)
  );
  const dates = Array.isArray(agendaIndex)
    ? agendaIndex.filter((date) => DATE_PATTERN.test(date))
    : [];
  const requested = new URLSearchParams(location.search).get("sitzung");
  const agendaDate = selectAgendaDate(dates, requested);
  const agenda = agendaDate
    ? await loadOptionalJson(`data/agendas/${agendaDate}.json`)
    : null;

  if (texts) {
    applyUiTexts(texts);
  }

  setupMeetings(meetings);
  setupAgenda(agenda, meetings);
  setupArchive(history, meetings, dates, agenda ? agendaDate : null);

  for (const [contentId, emptyId] of [
    ["nextMeeting", "meetingsEmpty"],
    ["agenda", "agendaEmpty"]
  ]) {
    document.getElementById(emptyId).hidden =
      !document.getElementById(contentId).hidden;
  }

  // Beim Laden war das Ziel noch ausgeblendet.
  if (location.hash === "#agenda" && agenda) {
    const section = document.getElementById("agenda");

    section.focus({ preventScroll: true });
    section.scrollIntoView();
  }
}

initSessions();
