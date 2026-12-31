/*
 * Seite "Sitzungen": nächster Termin, Tagesordnung, Suche und vergangene
 * Sitzungen. Fehlt etwas, erscheint das andere trotzdem.
 * "?sitzung=2026-11-26" zeigt eine bestimmte Tagesordnung, bei Ausschüssen mit Kürzel wie "-bau".
 */

/*
 * Nennt die Bereiche, in denen Angaben fehlen, weil Dateien nicht laden. Ohne
 * Hinweis sähe es aus, als gäbe es dazu nichts. Der Kalender hat einen eigenen.
 */
function showIncomplete(missing) {
  const names = {
    search: uiText("sessions.incompleteSearch", "Suche"),
    topics: uiText("topics.title", "Themen im Stadtrat"),
    archive: uiText("archive.title", "Vergangene Sitzungen"),
    resolutions: uiText("sessions.incompleteResolutions", "Beschlüsse"),
    tags: uiText("sessions.incompleteTags", "Schlagwörter"),
    motions: uiText("sessions.incompleteMotions", "Anträge der Fraktionen"),
    budget: uiText("sessions.incompleteBudget", "Links zum Haushalt"),
    counts: uiText("sessions.incompleteCounts", "Zahl der Punkte")
  };
  const parts = Object.keys(names).filter((part) => missing.has(part));
  const notice = document.getElementById("sessionsIncomplete");

  if (parts.length > 0) {
    notice.textContent = uiText(
      "sessions.incomplete",
      "Einige Daten konnten nicht geladen werden. Hier fehlen deshalb Angaben: {parts}. Versuche es später noch einmal."
    ).replace("{parts}", parts.map((part) => names[part]).join(", "));
    notice.hidden = false;
  }
}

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

  // Ohne Verzeichnis sähe jede vergangene Sitzung aus wie nicht eingepflegt.
  if (agendaIndex) {
    setupArchive(history, meetings, ids, agenda ? agendaId : null, counts ?? {});
  }

  setupTopics(ids, tags ?? {}, history, meetings);
  setupSearch(ids, {
    tags: tags ?? {},
    motions: motions ?? {},
    factions: factions ?? [],
    resolutionIds: Array.isArray(resolutionIndex) ? resolutionIndex : []
  });

  showIncomplete(
    new Set(
      [
        [agendaIndex, ["search", "topics", "archive"]],
        [tags, ["topics", "tags"]],
        [history, ["archive"]],
        [resolutionIndex, ["resolutions"]],
        [resolutions ?? !resolutionIndex?.includes(agendaId), ["resolutions"]],
        [motions, ["motions"]],
        [factions, ["motions"]],
        [projectLinks, ["budget"]],
        [counts, ["counts"]]
      ].flatMap(([data, parts]) => (data ? [] : parts))
    )
  );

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
