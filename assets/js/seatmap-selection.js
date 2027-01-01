/*
 * Bedienung des Sitzplans: Knöpfe unter dem Plan, Auswahl, Zurücksetzen und
 * Scrollen zu den Details.
 */

/*
 * Legende
 */

// Teilt "Christoph Rösch" in Vornamen (mit Leerzeichen) und Nachnamen.
function splitFullName(name) {
  const index = name.lastIndexOf(" ") + 1;

  return [name.slice(0, index), name.slice(index)];
}

function createTextSpan(className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;

  return span;
}

function createLegendButton({
  color,
  textColor,
  name,
  detail,
  onSelect
}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "legend-button";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-controls", "personDetails");

  // Das Häkchen erscheint per CSS nur im ausgewählten Zustand.
  const marker = document.createElement("span");
  marker.className = "legend-marker";
  marker.style.background = color;
  marker.style.color = textColor;
  marker.setAttribute("aria-hidden", "true");
  marker.textContent = "✓";

  const nameElement = document.createElement("strong");
  nameElement.textContent = name;

  const detailElement = document.createElement("span");
  detailElement.className = "legend-detail";
  detailElement.textContent = detail;

  const label = document.createElement("span");
  label.className = "legend-label";
  label.append(nameElement, " ", detailElement);

  button.append(marker, label);
  button.addEventListener("click", (event) => {
    onSelect();
    revealDetails(event);
  });

  return button;
}

function renderLegend(factions) {
  const seatsLabel = uiText(
    "legend.seatsLabel",
    "Sitze"
  );

  const buttons = factions.map((faction) => {
    const button = createLegendButton({
      color: faction.color,
      textColor: faction.textColor,
      name: faction.shortName,
      detail: `${faction.seats} ${seatsLabel}`,
      onSelect: () => showFaction(faction)
    });

    button.dataset.factionId = faction.id;

    return button;
  });

  document
    .getElementById("legend")
    .replaceChildren(...buttons);
}

/*
 * Knöpfe für die namentlich bekannte Stadtspitze: zuerst der
 * Oberbürgermeister, danach nach Kürzel (2. BM, BM).
 */
function renderLeadershipLegend(officials, people) {
  const isLordMayor = (official) => official.type === "lord-mayor";

  const buttons = officials
    .filter(({ type }) => ["lord-mayor", "mayor"].includes(type))
    .map((official) =>
      buildOfficialDisplayData(
        official,
        personFor(official.personId, people)
      )
    )
    .filter((official) => official.name)
    .sort(
      (first, second) =>
        Number(isLordMayor(second)) - Number(isLordMayor(first)) ||
        first.shortLabel.localeCompare(second.shortLabel, "de")
    )
    .map((official) => {
      const button = createLegendButton({
        color: officialColor(official.type),
        textColor: officialTextColor(official.type),
        name: official.name,
        detail: official.office,
        onSelect: () => showOfficial(official)
      });

      // Auf Smartphones sind nur Nachname und Kürzel sichtbar. Vorname
      // und Amt bleiben für Screenreader Teil der Beschriftung.
      const [givenNames, surname] = splitFullName(official.name);
      const shortLabel = createTextSpan(
        "legend-short",
        official.shortLabel
      );
      shortLabel.setAttribute("aria-hidden", "true");

      button
        .querySelector("strong")
        .replaceChildren(
          createTextSpan("legend-full", givenNames),
          surname
        );
      button
        .querySelector(".legend-detail")
        .replaceChildren(
          createTextSpan("legend-full", official.office),
          shortLabel
        );

      button.dataset.officialId = official.id;

      return button;
    });

  const group = document.getElementById("leadershipLegend");

  group.replaceChildren(...buttons);
  group.hidden = buttons.length === 0;
}

/*
 * Allgemeine Auswahl
 */

// Element im Plan und Knopf darunter zeigen denselben Zustand.
function markSelected(dataKey, id) {
  /** @type {NodeListOf<HTMLElement | SVGElement>} */
  const elements = document.querySelectorAll(
    ".faction-area, .legend-button, .official"
  );

  elements.forEach((element) => {
    if (element.dataset[dataKey] === id) {
      element.setAttribute("aria-pressed", "true");
    }
  });
}

function clearSelectedElements() {
  document
    .querySelectorAll(".faction-area, .legend-button, .official")
    .forEach((element) => {
      element.setAttribute("aria-pressed", "false");
    });
}

/*
 * Auswahl von Fraktionen und Officials
 */

function showFaction(faction) {
  clearSelectedElements();
  markSelected("factionId", faction.id);

  showDetailsPanel({
    detailType: "faction",
    badgeText: faction.shortName,
    badgeColor: faction.color,
    badgeTextColor: faction.textColor,
    name: faction.name,
    detailText: uiText(
      "details.factionAreaText",
      "Fraktionsbereich im Sitzungssaal"
    ),
    seatLabel: uiText("details.membersLabel", "Mitglieder"),
    seat: String(faction.seats),
    categoryLabel: uiText("details.factionLabel", "Fraktion"),
    categoryValue: faction.shortName,
    members: faction.members,
    motionsOf: faction.hasMotions ? faction.id : "",
    profileUrl: faction.informationUrl
  });

  showInMonitor({
    detailType: "faction",
    label: faction.shortName,
    name: faction.name,
    office: `${faction.seats} ${uiText("details.membersLabel", "Mitglieder")}`,
    color: faction.color
  });
  updateMobileSummary({
    title: faction.shortName,
    subtitle: `${faction.seats} ${uiText("details.membersLabel", "Mitglieder")}`,
    color: faction.color
  });
}

function showOfficial(official) {
  clearSelectedElements();
  markSelected("officialId", official.id);

  const detailParts = [];

  if (
    official.name &&
    official.office
  ) {
    detailParts.push(official.office);
  }

  if (
    Array.isArray(official.roles) &&
    official.roles.length > 0
  ) {
    detailParts.push(...official.roles);
  }

  showDetailsPanel({
    badgeText: official.shortLabel,
    badgeColor:
      officialColor(official.type),
    badgeTextColor:
      officialTextColor(official.type),
    name:
      official.name || official.office,
    detailText:
      detailParts.join(" · "),
    seat: official.seat,
    categoryLabel: uiText(
      "details.areaLabel",
      "Bereich"
    ),
    categoryValue:
      officialCategory(official.type),
    profileUrl: official.profileUrl
  });

  showInMonitor({
    label: officialCategory(official.type),
    name: official.name || official.office,
    office: official.name ? official.office : "",
    roles: Array.isArray(official.roles) ? official.roles : [],
    color: officialColor(official.type)
  });
  updateMobileSummary({
    title: official.name || official.office,
    subtitle: official.name ? official.office : "",
    color: officialColor(official.type)
  });
}

/*
 * Zurücksetzen und Scrollen
 */

function resetSelection() {
  clearSelectedElements();
  document.getElementById("emptyState").hidden = false;
  document.getElementById("personDetails").hidden = true;
  toggleMonitor(false);
  updateMobileSummary();
}

/*
 * Holt die Details ins Bild, wenn sie unter dem Plan liegen und die
 * Auswahl per Maus oder Touch erfolgte. Bei Tastaturbedienung bleibt die
 * Ansicht stehen, damit das fokussierte Element sichtbar bleibt.
 */
function revealDetails(event) {
  const isPointer = event.detail > 0;
  const isStacked =
    window.matchMedia("(max-width: 900px)").matches;

  if (!isPointer || !isStacked) {
    return;
  }

  // "nearest" scrollt nur so weit wie nötig und gar nicht, wenn die
  // Details bereits vollständig sichtbar sind.
  document.querySelector(".info-panel").scrollIntoView({
    behavior: scrollBehavior(),
    block: "nearest"
  });
}

/*
 * Führt von den Details zurück zum ausgewählten Knopf oder, wenn es
 * dafür keinen gibt, zum ausgewählten Platz im Plan.
 */
function returnToSelection() {
  /** @type {HTMLElement | null} */
  const button = document.querySelector(
    '.legend-button[aria-pressed="true"]'
  );
  /** @type {HTMLElement | SVGElement | null} */
  const target =
    button ??
    document.querySelector(
      '#seatmap [role="button"][aria-pressed="true"]'
    );

  target?.focus({ preventScroll: true });

  document
    .querySelector(button ? ".legend-area" : ".map-wrap")
    .scrollIntoView({
      behavior: scrollBehavior(),
      block: "nearest"
    });
}
