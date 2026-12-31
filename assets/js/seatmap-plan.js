/*
 * Zeichnet Fraktionsbereiche und Plätze in den Sitzplan. Bei Auswahl ruft er
 * seatmap-selection.js auf.
 */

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
  const ring = createSvgElement("g", {
    class: "focus-ring",
    "aria-hidden": "true"
  });

  ring.append(
    createSvgElement(shape, {
      ...attributes,
      class: "focus-ring-base"
    }),
    createSvgElement(shape, {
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

    const group = createSvgElement("g", {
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
    const hitArea = createSvgElement("rect", {
      class: "official-hit-area",
      x: "-37",
      y: "-52",
      width: "74",
      height: "108"
    });

    const visibleCircle = createSvgElement("circle", {
      class: "official-marker",
      r: String(displayOfficial.radius)
    });

    const text = createSvgElement("text", {
      y: "4"
    });

    text.textContent =
      displayOfficial.shortLabel;

    const title = createSvgElement("title");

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

      const group = createSvgElement("g", {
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

        group.appendChild(createSvgElement("rect", {
          class: "faction-area-hit",
          x: String(segment.x - padX),
          y: String(segment.y - padY),
          width: String(segment.width + 2 * padX),
          height: String(segment.height + 2 * padY)
        }));
      });

      area.segments.forEach((segment) => {
        group.appendChild(createSvgElement("rect", {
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
      const label = createSvgElement("text", {
        class: "faction-area-label",
        x: String(centerX),
        y: String(centerY - 7),
        fill: faction.textColor
      });
      const shortName = createSvgElement("tspan", {
        x: String(centerX),
        dy: "0"
      });
      shortName.textContent = faction.shortName.toUpperCase();
      const count = createSvgElement("tspan", {
        class: "faction-area-count",
        x: String(centerX),
        dy: "22"
      });
      count.textContent = `${faction.seats} Sitze`;
      // Ohne Leerzeichen läse sich der Text für Hilfsmittel als „CSU6 Sitze“.
      label.append(shortName, " ", count);

      const selectionX = segment.x + segment.width - 10;
      const selectionY = segment.y + 15;
      const selection = createSvgElement("g", {
        class: "faction-area-selection",
        "aria-hidden": "true"
      });
      const selectionCircle = createSvgElement("circle", {
        cx: String(selectionX),
        cy: String(selectionY),
        r: "13"
      });
      const selectionCheck = createSvgElement("path", {
        d:
          `M ${selectionX - 6} ${selectionY} ` +
          `L ${selectionX - 1} ${selectionY + 5} ` +
          `L ${selectionX + 7} ${selectionY - 5}`
      });
      selection.append(selectionCircle, selectionCheck);

      const title = createSvgElement("title");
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
        ? "79 10 840 900"
        : `0 0 ${width} ${height}`
    );
  };

  applyViewBox();
  smallScreen.addEventListener("change", applyViewBox);
}
