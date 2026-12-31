/*
 * Sitzplan: verbindet die Daten, zeichnet den Plan und startet die Bedienung.
 * Nutzt site.js, seatmap-plan.js, seatmap-details.js und
 * seatmap-selection.js.
 */

/*
 * Daten-Lookups
 */

function factionFor(id, factions) {
  return (
    factions.find((faction) => faction.id === id) ??
    null
  );
}

/*
 * Ergänzt jede Fraktion um ihre sortierten Mitglieder. Die Mitgliederzahl
 * wird daraus abgeleitet und nicht zusätzlich gespeichert.
 */
function withMembers(factions, councilMembers, people) {
  return factions.map((faction) => {
    const members = councilMembers
      .filter((member) => member.factionId === faction.id)
      .sort((first, second) => first.sortOrder - second.sortOrder)
      .map((member) => ({
        name: personFor(member.personId, people)?.name ?? "",
        office: member.office
      }))
      .filter((member) => member.name);

    return {
      ...faction,
      members,
      seats: members.length
    };
  });
}

function personFor(personId, people) {
  if (!personId) {
    return null;
  }

  return (
    people.find((person) => person.id === personId) ??
    null
  );
}

/*
 * Anzeigeobjekte
 *
 * people.json enthält die Stammdaten.
 * officials.json enthält Platz und Funktion.
 */

function buildOfficialDisplayData(official, person) {
  return {
    ...official,
    name: person?.name || "",
    profileUrl: person?.profileUrl || "",
    photo: person?.photo || ""
  };
}

/*
 * Initialisierung
 */

async function init() {
  try {
    const [
      factionData,
      people,
      councilMembers,
      officials,
      room,
      loadedUiTexts,
      motions
    ] = await Promise.all([
      loadJson("data/factions.json"),
      loadJson("data/people.json"),
      loadJson("data/council-members.json"),
      loadJson("data/officials.json"),
      loadJson("data/room.json"),
      loadJson("data/ui-texts.json"),
      loadOptionalJson("data/faction-motions.json")
    ]);

    applyUiTexts(loadedUiTexts);

    const factions = withMembers(
      factionData,
      councilMembers,
      people
    );
    const withMotions = Object.values(motions ?? {}).flatMap((items) =>
      Object.values(items).flat()
    );

    for (const faction of factions) {
      faction.hasMotions = withMotions.includes(faction.id);
    }

    renderLegend(factions);
    renderLeadershipLegend(officials, people);

    renderOfficials(
      officials,
      people
    );

    renderFactionAreas(factions, room.factionAreas);
    setupResponsiveViewBox(room.viewBox);
    updateMobileSummary();

    document
      .getElementById("backToSelection")
      .addEventListener("click", returnToSelection);

    document
      .getElementById(
        "resetSelection"
      )
      .addEventListener(
        "click",
        resetSelection
      );

    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") {
          resetSelection();
        }
      }
    );
  } catch (error) {
    console.error(error);

    // Beim direkten Öffnen der Datei blockiert der Browser alle Abrufe.
    if (location.protocol === "file:") {
      console.info("Bitte über einen Server öffnen: npm run serve");
    }

    showLoadError();
  }
}

function showLoadError() {
  const message = document.createElement("p");
  const title = document.createElement("strong");

  title.textContent = uiText(
    "errors.dataLoadTitle",
    "Der Sitzplan ist gerade nicht verfügbar."
  );
  message.className = "load-error";
  message.setAttribute("role", "alert");
  message.append(
    title,
    " ",
    uiText(
      "errors.dataLoadText",
      "Bitte lade die Seite neu oder versuche es später noch einmal."
    )
  );
  document.querySelector(".map-wrap").prepend(message);
}

init();
