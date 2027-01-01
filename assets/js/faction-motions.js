/*
 * Anträge der Fraktionen auf der Seite "Stadtrat": Zeitstrahl und Felder
 * filtern die Liste, "Wahlperiode" blättert. Die Liste steht fertig im HTML und ist ohne JavaScript
 * vollständig. Ohne Auswahl sind zuerst nur die neuesten Einträge zu sehen.
 */
const MOTION_PREVIEW = 6;

function setupFactionMotions() {
  const select = (id) =>
    /** @type {HTMLSelectElement} */ (document.getElementById(id));
  const fields = {
    term: select("motionTerm"),
    faction: select("motionFaction"),
    year: select("motionYear"),
    outcome: select("motionOutcome")
  };
  const status = document.getElementById("motionStatus");
  const reset = document.getElementById("motionReset");
  const more = document.getElementById("motionMore");
  /** @type {HTMLElement[]} */
  const entries = [...document.querySelectorAll(".motion-entry")].map(
    (entry) => /** @type {HTMLElement} */ (entry)
  );
  /** @type {NodeListOf<HTMLElement>} */
  const buttons = document.querySelectorAll(
    ".motion-chart button, .outcome-chart button"
  );
  /** @type {NodeListOf<HTMLElement>} */
  const charts = document.querySelectorAll(".motion-chart");
  /** @type {NodeListOf<HTMLElement>} */
  const rows = document.querySelectorAll(".outcome-row");
  /** @type {NodeListOf<HTMLButtonElement>} */
  const viewButtons = document.querySelectorAll(".motion-switch button");
  const earlier = /** @type {HTMLButtonElement} */ (
    document.getElementById("motionEarlier")
  );
  const later = /** @type {HTMLButtonElement} */ (
    document.getElementById("motionLater")
  );
  const yearOptions = [...fields.year.options];
  let showAll = false;

  /*
   * Merkt sich die Auswahl im Verlauf des Browsers. So ist sie noch da, wenn
   * man von einer Sitzung zurückkommt. Gespeichert wird sonst nichts.
   */
  function remember(position = null) {
    const view = [...viewButtons].find(
      (button) => button.getAttribute("aria-pressed") === "true"
    ).dataset.view;
    const values = Object.values(fields).map(({ value }) => value);

    history.replaceState(
      { ...history.state, motions: { view, values, showAll, position } },
      ""
    );
  }

  function restore() {
    const saved = history.state?.motions;

    if (!saved) {
      return;
    }

    Object.values(fields).forEach((field, index) => {
      field.value = saved.values[index];

      // Eine Auswahl, die es nicht mehr gibt, ließe das Feld sonst leer.
      if (field.selectedIndex < 0) {
        field.value = "";
      }
    });
    showAll = saved.showAll;
    showView(saved.view);
  }

  function showView(view) {
    for (const button of viewButtons) {
      const isActive = button.dataset.view === view;

      button.setAttribute("aria-pressed", String(isActive));
      document.getElementById(button.dataset.view).hidden = !isActive;
    }
  }

  const hasFilter = () =>
    Object.values(fields).some(({ value }) => value !== "");

  function update() {
    const [term, faction, year, outcome] = Object.values(fields).map(
      ({ value }) => value
    );
    const found = entries.filter(
      ({ dataset }) =>
        (!term || dataset.term === term) &&
        (!faction || dataset.factions.split(" ").includes(faction)) &&
        (!year || dataset.year === year) &&
        (!outcome || dataset.outcome === outcome)
    );
    const isShort = !hasFilter() && !showAll && found.length > MOTION_PREVIEW;
    const visible = isShort ? found.slice(0, MOTION_PREVIEW) : found;

    for (const entry of entries) {
      entry.hidden = !visible.includes(entry);
    }

    for (const { dataset, classList } of buttons) {
      classList.toggle(
        "is-selected",
        Boolean(faction || year || outcome) &&
          (dataset.faction ?? "") === faction &&
          (dataset.year ?? "") === year &&
          (dataset.outcome ?? "") === outcome
      );
    }

    const isGap =
      year !== "" && fields.year.selectedOptions[0].text.includes("fehlt");

    status.textContent = isShort
      ? `Die neuesten ${visible.length} von ${entries.length} Einträgen`
      : isGap
        ? `Die Unterlagen für ${year} sind noch nicht eingepflegt.`
        : found.length === 0
          ? "Keine Einträge zu dieser Auswahl"
          : `${found.length} von ${entries.length} Einträgen`;
    reset.hidden = !hasFilter();
    more.hidden = !isShort;
    remember();
  }

  /*
   * Zeigt den Zeitstrahl der Wahlperiode, lässt beim Ausgang nur ihre Schilder
   * stehen und bietet im Feld "Jahr" nur ihre Jahre an.
   */
  function showTerm() {
    const { value, selectedIndex, options } = fields.term;
    const year = fields.year.value;

    for (const chart of charts) {
      chart.hidden = chart.dataset.term !== value;
    }

    for (const row of rows) {
      /** @type {NodeListOf<HTMLElement>} */
      const tags = row.querySelectorAll(".faction-tag");

      for (const tag of tags) {
        tag.hidden = value !== "" && tag.dataset.term !== value;
      }

      row.hidden = [...tags].every(({ hidden }) => hidden);
    }

    const years = [...charts]
      .find(({ hidden }) => !hidden)
      .querySelectorAll(".motion-year");
    const values = [...years].map((button) => button.getAttribute("data-year"));

    fields.year.replaceChildren(
      ...yearOptions.filter(
        (option) => option.value === "" || values.includes(option.value)
      )
    );
    fields.year.value = values.includes(year) ? year : "";

    // Die neueste Wahlperiode steht gleich nach "Alle Jahre".
    earlier.disabled = selectedIndex === options.length - 1;
    later.disabled = selectedIndex <= 1;
  }

  function turn(step) {
    fields.term.selectedIndex += step;
    showTerm();
    update();

    // Am Ende wird der Knopf inaktiv und verlöre sonst den Fokus.
    if ((step > 0 ? earlier : later).disabled) {
      fields.term.focus();
    }
  }

  earlier.addEventListener("click", () => turn(1));
  later.addEventListener("click", () => turn(-1));

  for (const viewButton of viewButtons) {
    viewButton.addEventListener("click", () => {
      showView(viewButton.dataset.view);
      remember();
    });
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const isSelected = button.classList.contains("is-selected");

      // Was ein Knopf nicht nennt, beginnt neu. Die Wahlperiode bleibt.
      fields.outcome.value = isSelected ? "" : (button.dataset.outcome ?? "");
      fields.faction.value = isSelected ? "" : (button.dataset.faction ?? "");
      fields.year.value = isSelected ? "" : (button.dataset.year ?? "");
      update();

      if (!isSelected) {
        status.scrollIntoView({ behavior: scrollBehavior(), block: "nearest" });
      }
    });
  }

  fields.term.addEventListener("change", showTerm);

  for (const field of Object.values(fields)) {
    field.addEventListener("change", update);
  }

  reset.addEventListener("click", () => {
    for (const field of Object.values(fields)) {
      field.value = "";
    }

    showTerm();
    update();
    fields.faction.focus();
  });

  more.addEventListener("click", () => {
    showAll = true;
    update();
    // Der Knopf verschwindet, weiter geht es beim ersten neuen Eintrag.
    entries[MOTION_PREVIEW].querySelector("a").focus();
  });

  /*
   * Safari springt beim Zurückgehen zum Anker in der Adresse, wenn die Liste
   * erst danach ausgeklappt wird. Deshalb merkt sich ein Link, wo sein
   * Eintrag stand.
   */
  for (const entry of entries) {
    entry.addEventListener("click", ({ target }) => {
      if (target instanceof Element && target.closest("a")) {
        remember({ id: entry.id, top: entry.getBoundingClientRect().top });
      }
    });
  }

  const position = history.state?.motions?.position;

  window.addEventListener("pageshow", ({ persisted }) => {
    const entry = position && document.getElementById(position.id);

    // Aus dem Zwischenspeicher kommt die Seite schon an der alten Stelle.
    if (entry && !persisted) {
      // Direkt nach dem Laden springt Safari noch einmal zum Anker.
      requestAnimationFrame(() =>
        window.scrollBy({
          top: entry.getBoundingClientRect().top - position.top,
          behavior: "instant"
        })
      );
    }

    remember();
  });

  document.getElementById("motionPanel").hidden = false;
  restore();
  showTerm();
  update();
}

setupFactionMotions();
