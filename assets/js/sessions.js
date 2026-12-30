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
    resolutionIndex,
    history,
    tags,
    motions,
    factions,
    projectLinks,
    counts
  ] = await Promise.all(
    [
      "data/ui-texts.json",
      "data/meetings.json",
      "data/agendas/index.json",
      "data/resolutions/index.json",
      "data/past-meetings.json",
      "data/agenda-tags.json",
      "data/faction-motions.json",
      "data/factions.json",
      "data/project-links.json",
      "data/meeting-counts.json"
    ].map(loadOptionalJson)
  );
  const ids = Array.isArray(agendaIndex)
    ? agendaIndex.filter((id) => AGENDA_ID_PATTERN.test(id))
    : [];
  const requested = new URLSearchParams(location.search).get("sitzung");
  const agendaId = selectAgendaId(ids, requested);
  const [agenda, resolutions] = await Promise.all([
    agendaId ? loadOptionalJson(`data/agendas/${agendaId}.json`) : null,
    // Beschlusstexte gibt es nicht zu jeder Sitzung.
    agendaId && resolutionIndex?.includes(agendaId)
      ? loadOptionalJson(`data/resolutions/${agendaId}.json`)
      : null
  ]);

  if (texts) {
    applyUiTexts(texts);
  }

  setupMeetings(meetings);
  setupAgenda(agenda, meetings, {
    tags: tags?.[agendaId],
    motions: motions?.[agendaId],
    factions: factions ?? [],
    resolutions: resolutions ?? {},
    budgets: projectLinks?.items?.[agendaId],
    projectNames: projectLinks?.projects
  });
  setupArchive(history, meetings, ids, agenda ? agendaId : null, counts ?? {});
  setupTopics(ids, tags ?? {}, history, meetings);
  setupSearch(ids, {
    tags: tags ?? {},
    motions: motions ?? {},
    factions: factions ?? [],
    resolutionIds: Array.isArray(resolutionIndex) ? resolutionIndex : []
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

  if (["#search", "#archive", "#topics"].includes(location.hash)) {
    document.getElementById(location.hash.slice(1)).scrollIntoView();
  }

  showAgendaTarget();
  window.addEventListener("hashchange", showAgendaTarget);
}

initSessions();
