/*
 * Seite "Sitzungen": nächster Termin, Tagesordnung, Suche und vergangene
 * Sitzungen. Fehlt etwas, erscheint das andere trotzdem.
 * "?sitzung=2026-11-26" zeigt eine bestimmte Tagesordnung, bei Ausschüssen mit Kürzel wie "-bau".
 */
async function initSessions() {
  const [
    texts,
    meetings,
    agendaIndex,
    history,
    tags,
    motions,
    factions
  ] = await Promise.all(
    [
      "data/ui-texts.json",
      "data/meetings.json",
      "data/agendas/index.json",
      "data/past-meetings.json",
      "data/agenda-tags.json",
      "data/faction-motions.json",
      "data/factions.json"
    ].map(loadOptionalJson)
  );
  const ids = Array.isArray(agendaIndex)
    ? agendaIndex.filter((id) => AGENDA_ID_PATTERN.test(id))
    : [];
  const requested = new URLSearchParams(location.search).get("sitzung");
  const agendaId = selectAgendaId(ids, requested);
  const agenda = agendaId
    ? await loadOptionalJson(`data/agendas/${agendaId}.json`)
    : null;

  if (texts) {
    applyUiTexts(texts);
  }

  setupMeetings(meetings);
  setupAgenda(agenda, meetings, {
    tags: tags?.[agendaId],
    motions: motions?.[agendaId],
    factions: factions ?? []
  });
  setupArchive(history, meetings, ids, agenda ? agendaId : null);
  setupSearch(ids, {
    tags: tags ?? {},
    motions: motions ?? {},
    factions: factions ?? []
  });

  document.getElementById("meetingsEmpty").hidden =
    !document.getElementById("nextMeeting").hidden;
  // Ohne gewählte oder bevorstehende Sitzung fehlt hier nichts.
  document.getElementById("agendaEmpty").hidden =
    Boolean(agenda) || !(requested || agendaId);

  // Beim Laden war das Ziel noch ausgeblendet.
  if (location.hash === "#agenda" && agenda) {
    const section = document.getElementById("agenda");

    section.focus({ preventScroll: true });
    section.scrollIntoView();
  }

  showAgendaTarget();
  window.addEventListener("hashchange", showAgendaTarget);
}

initSessions();
