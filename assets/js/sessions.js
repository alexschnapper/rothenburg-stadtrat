/*
 * Seite "Sitzungen": nächster Termin und Tagesordnung. Fehlt eines davon,
 * steht dort ein Hinweis, das andere erscheint trotzdem.
 */
async function initSessions() {
  const [texts, meetings, agenda] = await Promise.all(
    ["data/ui-texts.json", "data/meetings.json", "data/agenda.json"].map(
      loadOptionalJson
    )
  );

  if (texts) {
    applyUiTexts(texts);
  }

  setupMeetings(meetings);
  setupAgenda(agenda, meetings);

  for (const [contentId, emptyId] of [
    ["nextMeeting", "meetingsEmpty"],
    ["agenda", "agendaEmpty"]
  ]) {
    document.getElementById(emptyId).hidden =
      !document.getElementById(contentId).hidden;
  }
}

initSessions();
