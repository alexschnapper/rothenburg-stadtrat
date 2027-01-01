/*
 * Anträge der Fraktionen auf der Seite "Stadtrat": Zeitstrahl und Felder
 * filtern die Liste. Die Liste steht fertig im HTML und ist ohne JavaScript
 * vollständig. Ohne Auswahl sind zuerst nur die neuesten Einträge zu sehen.
 */
const MOTION_PREVIEW = 6;

function setupFactionMotions() {
  const select = (id) =>
    /** @type {HTMLSelectElement} */ (document.getElementById(id));
  const fields = {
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
  const buttons = document.querySelectorAll(".motion-chart button");
  let showAll = false;

  const hasFilter = () =>
    Object.values(fields).some(({ value }) => value !== "");

  function update() {
    const [faction, year, outcome] = Object.values(fields).map(
      ({ value }) => value
    );
    const found = entries.filter(
      ({ dataset }) =>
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
        Boolean(faction || year) &&
          (dataset.faction ?? "") === faction &&
          (dataset.year ?? "") === year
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
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const isSelected = button.classList.contains("is-selected");

      // Der Zeitstrahl kennt keinen Ausgang, deshalb beginnt er neu.
      fields.outcome.value = "";
      fields.faction.value = isSelected ? "" : (button.dataset.faction ?? "");
      fields.year.value = isSelected ? "" : (button.dataset.year ?? "");
      update();

      if (!isSelected) {
        status.scrollIntoView({ behavior: scrollBehavior(), block: "nearest" });
      }
    });
  }

  for (const field of Object.values(fields)) {
    field.addEventListener("change", update);
  }

  reset.addEventListener("click", () => {
    for (const field of Object.values(fields)) {
      field.value = "";
    }

    update();
    fields.faction.focus();
  });

  more.addEventListener("click", () => {
    showAll = true;
    update();
    // Der Knopf verschwindet, weiter geht es beim ersten neuen Eintrag.
    entries[MOTION_PREVIEW].querySelector("a").focus();
  });

  document.getElementById("motionPanel").hidden = false;
  update();
}

setupFactionMotions();
