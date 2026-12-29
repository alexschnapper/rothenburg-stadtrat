let uiTexts = null;
async function loadJson(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`${path} konnte nicht geladen werden.`);
  }

  return response.json();
}

async function loadOptionalJson(path) {
  const response = await fetch(path);

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${path} konnte nicht geladen werden.`);
  }

  return response.json();
}

function valueAtPath(source, path) {
  return path
    .split(".")
    .reduce(
      (current, segment) => current?.[segment],
      source
    );
}

function uiText(path, fallback = "") {
  const value = valueAtPath(uiTexts, path);

  return typeof value === "string" && value.trim()
    ? value
    : fallback;
}

function applyUiTexts(texts) {
  document.title = uiText(
    "page.documentTitle",
    document.title
  );

  const description =
    document.getElementById("pageDescription");

  if (description) {
    description.content = uiText(
      "page.description",
      description.content
    );
  }

  document
    .querySelectorAll("[data-ui-text]")
    .forEach((element) => {
      const path =
        element.dataset.uiText;

      const value =
        valueAtPath(texts, path);

      if (
        typeof value === "string" &&
        value.trim()
      ) {
        element.textContent = value;
      }
    });

  document
    .querySelectorAll("[data-ui-aria-label]")
    .forEach((element) => {
      const path =
        element.dataset.uiAriaLabel;

      const value =
        valueAtPath(texts, path);

      if (
        typeof value === "string" &&
        value.trim()
      ) {
        element.setAttribute(
          "aria-label",
          value
        );
      }
    });
}

function applyProjectMetadata(metadata, buildInfo) {
  const version = document.getElementById("appVersion");

  const projectVersion =
    typeof metadata.version === "string"
      ? metadata.version.trim()
      : "";

  if (
    version &&
    projectVersion
  ) {
    version.textContent = `v${projectVersion}`;
  }

  const hasValidBuildInfo = Boolean(
    buildInfo &&
    buildInfo.version === projectVersion &&
    /^\d+$/.test(buildInfo.buildNumber) &&
    /^\d{2}\.\d{2}\.\d{4}$/.test(buildInfo.buildDate)
  );

  if (!hasValidBuildInfo) {
    return;
  }

  document.getElementById(
    "appBuildNumber"
  ).textContent = buildInfo.buildNumber;

  document.getElementById(
    "appBuildDate"
  ).textContent = buildInfo.buildDate;

  document.getElementById(
    "buildDetails"
  ).hidden = false;

  document.getElementById(
    "localBuildHint"
  ).hidden = true;
}

function svgEl(name, attrs = {}) {
  const element = document.createElementNS(
    "http://www.w3.org/2000/svg",
    name
  );

  Object.entries(attrs).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });

  return element;
}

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
 * Oberbürgermeister, danach nach Kürzel (2. BM, 3. BM).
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
        isLordMayor(second) - isLordMayor(first) ||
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
 * Text-Hilfsfunktionen
 */

function truncateText(value, maxLength = 32) {
  if (!value) {
    return "";
  }

  return value.length > maxLength
    ? `${value.slice(0, maxLength - 1)}…`
    : value;
}

function splitText(value, maxLength = 23) {
  if (!value) {
    return [];
  }

  const words = value.split(/\s+/);
  const lines = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine
      ? `${currentLine} ${word}`
      : word;

    if (candidate.length <= maxLength) {
      currentLine = candidate;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    currentLine = word;
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines.slice(0, 2);
}

function setSvgTextLines(
  element,
  lines,
  startX,
  startY,
  lineHeight
) {
  element.replaceChildren();

  lines.forEach((line, index) => {
    const tspan = svgEl("tspan", {
      x: String(startX),
      y: String(startY + index * lineHeight)
    });

    tspan.textContent = line;
    element.appendChild(tspan);
  });
}

/*
 * Allgemeine Auswahl
 */

// Element im Plan und Knopf darunter zeigen denselben Zustand.
function markSelected(dataKey, id) {
  document
    .querySelectorAll(".faction-area, .legend-button, .official")
    .forEach((element) => {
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
 * Officials
 */

function officialCategory(type) {
  const labels = {
    administration: uiText(
      "categories.administration",
      "Stadtverwaltung"
    ),
    mayor: uiText(
      "categories.leadership",
      "Stadtspitze"
    ),
    "lord-mayor": uiText(
      "categories.leadership",
      "Stadtspitze"
    ),
    guest: uiText(
      "categories.invitedGuests",
      "Geladene Gäste"
    )
  };

  return labels[type] || uiText(
    "categories.officialsFallback",
    "Stadtspitze und Verwaltung"
  );
}

function officialColor(type) {
  const colors = {
    administration: "#6f767c",
    mayor: "#8b6f52",
    "lord-mayor": "#34302c",
    guest: "#b78b2e"
  };

  return colors[type] || "#6f767c";
}

function officialTextColor(type) {
  return type === "guest"
    ? "#241b08"
    : "#ffffff";
}

function buildOfficialAriaLabel(official) {
  // Beginnt mit dem sichtbaren Kürzel, damit Sprachsteuerung es findet.
  const parts = [official.shortLabel].filter(Boolean);

  if (official.name) {
    parts.push(official.name);
  }

  if (official.office) {
    parts.push(official.office);
  }

  parts.push(
    `${uiText("details.placeLabel", "Platz")} ` +
    `${official.seat}`
  );

  return parts.join(", ");
}

/*
 * Zweifarbiger Fokusrahmen: dunkle Linie auf weißem Grund, damit er
 * unabhängig von Fraktions- und Tischfarbe erkennbar bleibt.
 */
function createFocusRing(shape, attributes) {
  const ring = svgEl("g", {
    class: "focus-ring",
    "aria-hidden": "true"
  });

  ring.append(
    svgEl(shape, {
      ...attributes,
      class: "focus-ring-base"
    }),
    svgEl(shape, {
      ...attributes,
      class: "focus-ring-line"
    })
  );

  return ring;
}

function renderOfficials(officials, people) {
  const layer = document.getElementById(
    "officialsLayer"
  );

  if (!layer) {
    throw new Error(
      "Das SVG-Element #officialsLayer wurde nicht gefunden."
    );
  }

  layer.replaceChildren();

  officials.forEach((official) => {
    const person = personFor(
      official.personId,
      people
    );

    const displayOfficial =
      buildOfficialDisplayData(
        official,
        person
      );

    const group = svgEl("g", {
      class: `official ${displayOfficial.type}`,
      "data-official-id": displayOfficial.id,
      transform:
        `translate(${displayOfficial.x} ${displayOfficial.y})`,
      tabindex: "0",
      role: "button",
      "aria-label":
        buildOfficialAriaLabel(displayOfficial),
      "aria-pressed": "false",
      "aria-controls": "personDetails"
    });

    // Füllt die Tischbreite aus, ohne Nachbarplätze zu überdecken.
    const hitArea = svgEl("rect", {
      class: "official-hit-area",
      x: "-37",
      y: "-52",
      width: "74",
      height: "108"
    });

    const visibleCircle = svgEl("circle", {
      class: "official-marker",
      r: String(displayOfficial.radius)
    });

    const text = svgEl("text", {
      y: "4"
    });

    text.textContent =
      displayOfficial.shortLabel;

    const title = svgEl("title");

    title.textContent = displayOfficial.name
      ? `${displayOfficial.name} – ${displayOfficial.office}`
      : displayOfficial.office;

    group.append(
      hitArea,
      visibleCircle,
      createFocusRing("circle", {
        r: String(displayOfficial.radius + 9)
      }),
      text,
      title
    );

    group.addEventListener("click", (event) => {
      showOfficial(displayOfficial);
      revealDetails(event);
    });

    group.addEventListener(
      "keydown",
      (event) => {
        if (
          event.key === "Enter" ||
          event.key === " "
        ) {
          event.preventDefault();

          showOfficial(displayOfficial);
        }
      }
    );

    layer.appendChild(group);
  });
}

/*
 * Detailbereich
 */

function setDetailLink(profileUrl) {
  const detailLink =
    document.getElementById("detailLink");

  let validUrl = "";

  try {
    const candidate = new URL(profileUrl);

    if (
      candidate.protocol === "https:" ||
      candidate.protocol === "http:"
    ) {
      validUrl = candidate.href;
    }
  } catch {
    validUrl = "";
  }

  if (validUrl) {
    detailLink.href = validUrl;
    detailLink.hidden = false;
    return;
  }

  detailLink.removeAttribute("href");
  detailLink.hidden = true;
}

function setCommittees(committees) {
  const committeesRow =
    document.getElementById(
      "detailCommitteesRow"
    );

  const committeesValue =
    document.getElementById(
      "detailCommittees"
    );

  if (
    Array.isArray(committees) &&
    committees.length > 0
  ) {
    committeesValue.textContent =
      committees.join(", ");

    committeesRow.hidden = false;
    return;
  }

  committeesValue.textContent = "";
  committeesRow.hidden = true;
}

function setMembers(members) {
  const section =
    document.getElementById("detailMembers");

  document.getElementById("detailMembersTitle").textContent =
    `${members.length} ${uiText("details.membersLabel", "Mitglieder")}`;

  const entries = members.map((member) => {
    const entry = document.createElement("li");
    const name = document.createElement("span");

    name.className = "member-name";
    name.textContent = member.name;
    entry.append(name);

    if (member.office) {
      const office = document.createElement("span");

      office.className = "member-office";
      office.textContent = member.office;
      entry.append(" ", office);
    }

    return entry;
  });

  document
    .getElementById("detailMembersList")
    .replaceChildren(...entries);

  section.hidden = members.length === 0;
}

function showDetailsPanel({
  detailType = "person",
  badgeText,
  badgeColor,
  badgeTextColor,
  name,
  detailText,
  seatLabel = uiText("details.seatLabel", "Sitz"),
  seat,
  categoryLabel,
  categoryValue,
  committees = [],
  members = [],
  profileUrl = ""
}) {
  document.getElementById(
    "emptyState"
  ).hidden = true;

  const details =
    document.getElementById(
      "personDetails"
    );

  // Steuert per CSS, welche Angaben der Monitor bereits übernimmt.
  details.dataset.detailType = detailType;
  details.hidden = false;

  const badge =
    document.getElementById(
      "detailFactionBadge"
    );

  badge.textContent = badgeText;
  badge.style.background = badgeColor;
  badge.style.color = badgeTextColor;

  document.getElementById(
    "detailName"
  ).textContent = name;

  document.getElementById(
    "detailRole"
  ).textContent = detailText;

  document.getElementById(
    "detailSeatLabel"
  ).textContent = seatLabel;

  document.getElementById(
    "detailSeat"
  ).textContent = seat;

  document.getElementById(
    "detailCategoryLabel"
  ).textContent = categoryLabel;

  document.getElementById(
    "detailFaction"
  ).textContent = categoryValue;

  setCommittees(committees);
  setMembers(members);
  setDetailLink(profileUrl);
}

/*
 * Zentraler Informationsbildschirm
 */

function showPersonInMonitor(
  person,
  faction,
  detailType = "person"
) {
  if (
    window.matchMedia(
      "(max-width: 600px)"
    ).matches
  ) {
    return;
  }

  const monitorDefault =
    document.getElementById(
      "monitorDefault"
    );

  const monitorDetails =
    document.getElementById(
      "monitorPersonDetails"
    );

  const factionLabel =
    document.getElementById(
      "monitorFaction"
    );

  const personName =
    document.getElementById(
      "monitorPersonName"
    );

  const personOffice =
    document.getElementById(
      "monitorPersonOffice"
    );

  const personRoles =
    document.getElementById(
      "monitorPersonRoles"
    );

  const factionAccent =
    document.getElementById(
      "monitorFactionAccent"
    );

  monitorDetails.dataset.detailType =
    detailType;

  factionLabel.textContent =
    faction.shortName;

  setSvgTextLines(
    personName,
    splitText(person.name, 27),
    346,
    298,
    30
  );

  personOffice.textContent =
    truncateText(person.office, 38);

  const roleText =
    Array.isArray(person.roles)
      ? person.roles.join(" · ")
      : "";

  personRoles.textContent =
    truncateText(roleText, 46);

  personOffice.style.display =
    person.office ? "inline" : "none";

  personRoles.style.display =
    roleText ? "inline" : "none";

  factionAccent.style.fill =
    faction.color;

  monitorDefault.setAttribute(
    "hidden",
    ""
  );

  monitorDefault.setAttribute(
    "aria-hidden",
    "true"
  );

  monitorDetails.removeAttribute(
    "hidden"
  );

  monitorDetails.setAttribute(
    "aria-hidden",
    "false"
  );
}

function showFactionInMonitor(faction) {
  showPersonInMonitor(
    {
      name: faction.name,
      office: `${faction.seats} ${uiText("details.membersLabel", "Mitglieder")}`,
      roles: []
    },
    faction,
    "faction"
  );
}

function showOfficialInMonitor(official) {
  if (
    window.matchMedia(
      "(max-width: 600px)"
    ).matches
  ) {
    return;
  }

  const monitorDefault =
    document.getElementById(
      "monitorDefault"
    );

  const monitorDetails =
    document.getElementById(
      "monitorPersonDetails"
    );

  const categoryLabel =
    document.getElementById(
      "monitorFaction"
    );

  const personName =
    document.getElementById(
      "monitorPersonName"
    );

  const personOffice =
    document.getElementById(
      "monitorPersonOffice"
    );

  const personRoles =
    document.getElementById(
      "monitorPersonRoles"
    );

  const factionAccent =
    document.getElementById(
      "monitorFactionAccent"
    );

  monitorDetails.dataset.detailType =
    "person";

  categoryLabel.textContent =
    officialCategory(official.type);

  setSvgTextLines(
    personName,
    splitText(
      official.name || official.office,
      27
    ),
    346,
    298,
    30
  );

  personOffice.textContent =
    official.name
      ? truncateText(official.office, 38)
      : "";

  const roleText =
    Array.isArray(official.roles)
      ? official.roles.join(" · ")
      : "";

  personRoles.textContent =
    truncateText(roleText, 46);

  personOffice.style.display =
    official.name && official.office
      ? "inline"
      : "none";

  personRoles.style.display =
    roleText ? "inline" : "none";

  factionAccent.style.fill =
    officialColor(official.type);

  monitorDefault.setAttribute(
    "hidden",
    ""
  );

  monitorDefault.setAttribute(
    "aria-hidden",
    "true"
  );

  monitorDetails.removeAttribute(
    "hidden"
  );

  monitorDetails.setAttribute(
    "aria-hidden",
    "false"
  );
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
    profileUrl: faction.informationUrl
  });

  showFactionInMonitor(faction);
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
    committees: [],
    profileUrl: official.profileUrl
  });

  showOfficialInMonitor(official);
  updateMobileSummary({
    title: official.name || official.office,
    subtitle: official.name ? official.office : "",
    color: officialColor(official.type)
  });
}

/*
 * Reset und mobile Hinweise
 */

function resetSelection() {
  clearSelectedElements();

  document.getElementById(
    "emptyState"
  ).hidden = false;

  document.getElementById(
    "personDetails"
  ).hidden = true;

  const monitorDefault =
    document.getElementById(
      "monitorDefault"
    );

  const monitorDetails =
    document.getElementById(
      "monitorPersonDetails"
    );

  monitorDefault.removeAttribute(
    "hidden"
  );

  monitorDefault.setAttribute(
    "aria-hidden",
    "false"
  );

  monitorDetails.setAttribute(
    "hidden",
    ""
  );

  monitorDetails.setAttribute(
    "aria-hidden",
    "true"
  );

  updateMobileSummary();
}

function scrollBehavior() {
  return window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches
    ? "auto"
    : "smooth";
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
 * Auf Smartphones ersetzt eine große Kurzanzeige den Monitor in der
 * Planmitte. Ohne Auswahl fordert sie zum Antippen auf.
 */
function updateMobileSummary(selection = null) {
  const title = selection
    ? selection.title
    : uiText(
        "display.mobileDefaultHint",
        "Fraktion oder Platz antippen"
      );
  const isShort = title.length <= 6;
  const lines = splitText(title, 15);
  const lineHeight = 54;

  const titleElement = document.getElementById("mobileSummaryTitle");
  titleElement.classList.toggle("mobile-summary-title-short", isShort);
  setSvgTextLines(
    titleElement,
    lines,
    520,
    390 - (lines.length - 1) * lineHeight / 2,
    lineHeight
  );

  document.getElementById("mobileSummarySubtitle").textContent =
    selection?.subtitle ?? "";

  document.getElementById("mobileSummaryHint").textContent = selection
    ? uiText("display.mobileSelectionHint", "Details unten ↓")
    : "";

  document.getElementById("mobileSummaryAccent").style.fill =
    selection?.color ?? "transparent";
}

/*
 * Schneidet auf Smartphones den leeren Rand um den Tisch ab, damit
 * Plätze und Fraktionen größer erscheinen.
 */
function setupResponsiveViewBox({ width, height }) {
  const seatmap = document.getElementById("seatmap");
  const smallScreen = window.matchMedia("(max-width: 600px)");

  const applyViewBox = () => {
    seatmap.setAttribute(
      "viewBox",
      smallScreen.matches
        ? "112 10 816 880"
        : `0 0 ${width} ${height}`
    );
  };

  applyViewBox();
  smallScreen.addEventListener("change", applyViewBox);
}

/*
 * Führt von den Details zurück zum ausgewählten Knopf oder, wenn es
 * dafür keinen gibt, zum ausgewählten Platz im Plan.
 */
function returnToSelection() {
  const button = document.querySelector(
    '.legend-button[aria-pressed="true"]'
  );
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

/*
 * Fraktionsbereiche
 */

function renderFactionAreas(factions, factionAreas) {
  const layer = document.getElementById("seatsLayer");

  if (!layer) {
    throw new Error(
      "Das SVG-Element #seatsLayer wurde nicht gefunden."
    );
  }

  if (!Array.isArray(factionAreas)) {
    throw new Error("room.factionAreas muss ein Array sein.");
  }

  layer.replaceChildren();

  [...factionAreas]
    .sort((first, second) => first.order - second.order)
    .forEach((area) => {
      const faction = factionFor(area.factionId, factions);

      if (!faction || !Array.isArray(area.segments)) {
        console.warn(`Ungültiger Fraktionsbereich ${area.id}.`);
        return;
      }

      const group = svgEl("g", {
        class: "faction-area",
        "data-faction-id": faction.id,
        tabindex: "0",
        role: "button",
        // Beginnt mit dem sichtbaren Text, damit Sprachsteuerung ihn findet.
        "aria-label":
          `${faction.shortName} ${faction.seats} Sitze, ${faction.name}`,
        "aria-pressed": "false",
        "aria-controls": "personDetails"
      });

      // Größere Tippfläche: quer bis zur Tischkante, längs nur bis zur
      // Mitte der Lücke zum Nachbarbereich.
      area.segments.forEach((segment) => {
        const isUpright = segment.height > segment.width;
        const padX = isUpright ? 24 : 8;
        const padY = isUpright ? 8 : 24;

        group.appendChild(svgEl("rect", {
          class: "faction-area-hit",
          x: String(segment.x - padX),
          y: String(segment.y - padY),
          width: String(segment.width + 2 * padX),
          height: String(segment.height + 2 * padY)
        }));
      });

      area.segments.forEach((segment) => {
        group.appendChild(svgEl("rect", {
          class: "faction-area-segment",
          x: String(segment.x),
          y: String(segment.y),
          width: String(segment.width),
          height: String(segment.height),
          rx: String(segment.radius),
          fill: faction.color
        }));
      });

      const focusOffset = 8;

      area.segments.forEach((segment) => {
        group.appendChild(createFocusRing("rect", {
          x: String(segment.x - focusOffset),
          y: String(segment.y - focusOffset),
          width: String(segment.width + 2 * focusOffset),
          height: String(segment.height + 2 * focusOffset),
          rx: String(segment.radius + focusOffset)
        }));
      });

      const segment = area.segments[0];
      const centerX = segment.x + segment.width / 2;
      const centerY = segment.y + segment.height / 2;
      const label = svgEl("text", {
        class: "faction-area-label",
        x: String(centerX),
        y: String(centerY - 7),
        fill: faction.textColor
      });
      const shortName = svgEl("tspan", {
        x: String(centerX),
        dy: "0"
      });
      shortName.textContent = faction.shortName.toUpperCase();
      const count = svgEl("tspan", {
        class: "faction-area-count",
        x: String(centerX),
        dy: "22"
      });
      count.textContent = `${faction.seats} Sitze`;
      // Ohne Leerzeichen läse sich der Text für Hilfsmittel als „CSU6 Sitze“.
      label.append(shortName, " ", count);

      const selectionX = segment.x + segment.width - 10;
      const selectionY = segment.y + 15;
      const selection = svgEl("g", {
        class: "faction-area-selection",
        "aria-hidden": "true"
      });
      const selectionCircle = svgEl("circle", {
        cx: String(selectionX),
        cy: String(selectionY),
        r: "13"
      });
      const selectionCheck = svgEl("path", {
        d:
          `M ${selectionX - 6} ${selectionY} ` +
          `L ${selectionX - 1} ${selectionY + 5} ` +
          `L ${selectionX + 7} ${selectionY - 5}`
      });
      selection.append(selectionCircle, selectionCheck);

      const title = svgEl("title");
      title.textContent = `${faction.name} – ${faction.seats} Mitglieder`;
      group.append(label, selection, title);

      const selectArea = () => showFaction(faction);
      group.addEventListener("click", (event) => {
        selectArea();
        revealDetails(event);
      });
      group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectArea();
        }
      });

      layer.appendChild(group);
    });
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
      projectMetadata,
      buildInfo,
      meetings,
      agenda
    ] = await Promise.all([
      loadJson("data/factions.json"),
      loadJson("data/people.json"),
      loadJson("data/council-members.json"),
      loadJson("data/officials.json"),
      loadJson("data/room.json"),
      loadJson("data/ui-texts.json"),
      loadJson("package.json"),
      loadOptionalJson("data/build-info.json"),
      // Fehlende Termine oder Tagesordnungen dürfen den Plan nicht verhindern.
      ...["data/meetings.json", "data/agenda.json"].map((path) =>
        loadOptionalJson(path).catch((error) => {
          console.warn(error);
          return null;
        })
      )
    ]);

    uiTexts = loadedUiTexts;
    applyUiTexts(uiTexts);
    applyProjectMetadata(projectMetadata, buildInfo);
    setupMeetings(meetings);
    setupAgenda(agenda, meetings);

    const factions = withMembers(
      factionData,
      councilMembers,
      people
    );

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
      "Bitte die Seite neu laden oder es später noch einmal versuchen."
    )
  );
  document.querySelector(".map-wrap").prepend(message);
}

init();
