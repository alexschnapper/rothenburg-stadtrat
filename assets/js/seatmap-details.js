/*
 * Zeigt Angaben zur Auswahl im Sitzplan: im Detailbereich, auf dem zentralen
 * Bildschirm und auf Smartphones kurz in der Planmitte.
 */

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
    const tspan = createSvgElement("tspan", {
      x: String(startX),
      y: String(startY + index * lineHeight)
    });

    tspan.textContent = line;
    element.appendChild(tspan);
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

// Führt zu den Tagesordnungspunkten mit Anträgen der Fraktion.
function setMotionsLink(factionId) {
  const link = document.getElementById("detailMotions");

  if (factionId) {
    link.href = `sitzungen.html#antrag=${encodeURIComponent(factionId)}`;
  } else {
    link.removeAttribute("href");
  }

  link.hidden = !factionId;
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
  motionsOf = "",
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
  setMotionsLink(motionsOf);
  setDetailLink(profileUrl);
}

/*
 * Zentraler Informationsbildschirm
 */

function toggleMonitor(hasSelection) {
  for (const [id, isShown] of [
    ["monitorDefault", !hasSelection],
    ["monitorPersonDetails", hasSelection]
  ]) {
    const element = document.getElementById(id);

    element.toggleAttribute("hidden", !isShown);
    element.setAttribute("aria-hidden", String(!isShown));
  }
}

function showInMonitor({
  detailType = "person",
  label,
  name,
  office = "",
  roles = [],
  color
}) {
  // Auf Smartphones ist der Bildschirm ausgeblendet.
  if (window.matchMedia("(max-width: 600px)").matches) {
    return;
  }

  document.getElementById("monitorPersonDetails").dataset.detailType =
    detailType;
  document.getElementById("monitorFaction").textContent = label;
  setSvgTextLines(
    document.getElementById("monitorPersonName"),
    splitText(name, 27),
    346,
    298,
    30
  );

  for (const [id, text, maxLength] of [
    ["monitorPersonOffice", office, 38],
    ["monitorPersonRoles", roles.join(" · "), 46]
  ]) {
    const element = document.getElementById(id);

    element.textContent = truncateText(text, maxLength);
    element.style.display = text ? "inline" : "none";
  }

  document.getElementById("monitorFactionAccent").style.fill = color;
  toggleMonitor(true);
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
