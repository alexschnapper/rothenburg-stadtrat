/*
 * Jahresauswahl wie in einem Kalender: Der Knopf nennt das gewählte Jahr und
 * öffnet ein Feld mit allen Jahren, die Pfeile daneben blättern.
 * Nutzt site.js.
 */
function moveInYearGrid(event, buttons) {
  const index = buttons.indexOf(event.target);
  // So viele Knöpfe, wie in der ersten Zeile stehen.
  const columns = buttons.filter(
    ({ offsetTop }) => offsetTop === buttons[0].offsetTop
  ).length;
  const target = {
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    ArrowUp: index - columns,
    ArrowDown: index + columns,
    Home: 0,
    End: buttons.length - 1
  }[event.key];

  if (index >= 0 && target !== undefined) {
    event.preventDefault();
    buttons[target]?.focus();
  }
}

/** @type {(year: string) => void} */
const noChange = () => {};

/*
 * Füllt "container". "years" ist aufsteigend sortiert, "allLabel" bietet
 * zusätzlich den Wert "" für alle Jahre an. Das neueste Jahr steht vorn, mit
 * "isUpcoming" das früheste, zum Beispiel bei einer Planung. "onChange" läuft nur nach einer
 * Auswahl von Hand, nicht nach set().
 */
function createYearPicker(
  container,
  { label, years, allLabel = "", hasArrows = true, isUpcoming = false, onChange = noChange }
) {
  const values = isUpcoming ? [...years] : [...years].reverse();
  const current = createElement("span", "year-picker-value");
  const toggle = createElement(
    "button",
    "year-picker-toggle",
    createElement("span", "visually-hidden", `${label}: `),
    current
  );
  const panel = createElement("div", "year-picker-panel");
  let value = values[0];

  if (allLabel) {
    values.unshift("");
  }

  const choices = values.map((year) => {
    const button = createElement(
      "button",
      year ? "year-picker-year" : "year-picker-year year-picker-all",
      year || allLabel
    );

    button.type = "button";
    button.addEventListener("click", () => {
      close();
      toggle.focus();
      choose(year);
    });

    return button;
  });
  const createArrow = (step, symbol, text) => {
    const button = createElement("button", "calendar-arrow", symbol);

    button.type = "button";
    button.setAttribute("aria-label", text);
    button.addEventListener("click", () => choose(neighbor(step)));

    return button;
  };
  const arrows = hasArrows
    ? [
        createArrow(-1, "‹", uiText("yearPicker.previous", "Vorheriges Jahr")),
        createArrow(1, "›", uiText("yearPicker.next", "Nächstes Jahr"))
      ]
    : [];
  // Von "Alle Jahre" führt der linke Pfeil zum neuesten Jahr, bei kommenden
  // Jahren der rechte zum frühesten.
  const neighbor = (step) => {
    if (value) {
      return years[years.indexOf(value) + step];
    }

    return step === (isUpcoming ? 1 : -1) ? values[1] : undefined;
  };

  const set = (year) => {
    const focused = arrows.find((button) => button === document.activeElement);

    value = values.includes(year) ? year : values[0];
    current.textContent = value || allLabel;
    choices.forEach((button, index) =>
      button.setAttribute("aria-pressed", String(values[index] === value))
    );
    arrows.forEach((button, index) => {
      button.disabled = neighbor(index === 0 ? -1 : 1) === undefined;
    });

    // Ein gesperrter Pfeil verliert den Fokus. Er geht zum gewählten Jahr.
    if (focused?.disabled) {
      toggle.focus();
    }
  };
  const choose = (year) => {
    set(year);
    onChange(value);
  };
  const close = () => {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  };
  const open = () => {
    panel.hidden = false;
    panel.style.left = "0";
    toggle.setAttribute("aria-expanded", "true");

    // Am rechten Rand rückt das Feld nach links, damit es ganz zu sehen ist.
    const overlap =
      panel.getBoundingClientRect().right -
      (document.documentElement.clientWidth - 12);

    if (overlap > 0) {
      panel.style.left = `${-overlap}px`;
    }

    choices[values.indexOf(value)].focus();
  };

  toggle.type = "button";
  panel.id = `${container.id}Panel`;
  toggle.setAttribute("aria-controls", panel.id);
  toggle.addEventListener("click", () => (panel.hidden ? open() : close()));
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", uiText("yearPicker.choose", "Jahr wählen"));
  panel.append(...choices);
  panel.addEventListener("keydown", (event) => moveInYearGrid(event, choices));
  container.classList.add("year-picker");
  container.setAttribute("role", "group");
  container.setAttribute("aria-label", label);
  container.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.stopPropagation();
      close();
      toggle.focus();
    }
  });
  // Safari gibt Knöpfen beim Klicken keinen Fokus. Er ginge sonst nach außen
  // und das Feld wäre vor dem Klick zu.
  container.addEventListener("mousedown", (event) => event.preventDefault());
  // Ein Klick oder Tab nach außen schließt das Feld.
  container.addEventListener("focusout", ({ relatedTarget }) => {
    if (relatedTarget && !container.contains(relatedTarget)) {
      close();
    }
  });
  document.addEventListener("pointerdown", ({ target }) => {
    if (!container.contains(target)) {
      close();
    }
  });
  container.replaceChildren(
    ...arrows.slice(0, 1),
    toggle,
    ...arrows.slice(1),
    panel
  );
  close();
  set(value);

  return { set, getValue: () => value };
}
