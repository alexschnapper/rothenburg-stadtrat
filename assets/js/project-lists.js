/*
 * Listen unter der Vorhabenkarte: dieselben Einträge als Balken, Ring oder
 * ausführliche Liste, nach Höhe der Ausgaben auf- oder absteigend.
 */
const RING_SLICES = 5;
const RING_MINIMUM = 0.03;

function createEntryBar({ name, value, note, createContent }, maximum) {
  return createElement(
    "li",
    "",
    createElement(
      "details",
      "area",
      createAreaSummary({
        name,
        examples: note,
        // Ein einfarbiger Balken in Höhe der Ausgaben
        income: value,
        expenses: value,
        maximum,
        mainText: formatEuro(value),
        incomeText: ""
      }),
      createElement("div", "area-content", ...createContent())
    )
  );
}

// Die größten Einträge einzeln, alle kleinen zusammen
function createEntryRing(entries, restName) {
  const total = entries.reduce((sum, { value }) => sum + value, 0);
  const large = entries
    .slice(0, RING_SLICES)
    .filter(({ value }) => value / total >= RING_MINIMUM);
  const small = entries.slice(large.length);
  const slices = large.map(({ name, value, note, createContent }, index) => ({
    name,
    note,
    value,
    className: `slice-${index}`,
    createContent
  }));

  if (small.length > 0) {
    slices.push(
      createRestSlice(
        `${small.length} ${restName}`,
        "",
        small.reduce((sum, { value }) => sum + value, 0),
        () => small.map((entry) => createEntryBar(entry, small[0].value))
      )
    );
  }

  return createRingChart(slices, {
    formatValue: (value) => formatMillions(value),
    formatTotal: (sum) => [formatNumber(sum / 1e6, 2), "Mio. €"]
  });
}

/*
 * Füllt "container". "entries" ist absteigend sortiert und enthält Name,
 * Betrag, Notiz und createContent(). "list" ist eine vorhandene Liste mit
 * denselben Einträgen in derselben Reihenfolge und darf fehlen.
 */
function setupEntryViews(container, { title, entries, restName, list = null }) {
  const bars = createElement(
    "ol",
    "budget-areas entry-bars",
    ...entries.map((entry) => createEntryBar(entry, entries[0].value))
  );
  const ring = createElement("div", "", createEntryRing(entries, restName));
  const { group, select } = createViewSwitch(title, [
    ["Balken", [bars]],
    ["Ring", [ring]],
    ...(list ? [["Liste", [list]]] : [])
  ]);
  // Ein Knopf, der die Reihenfolge nennt und beim Anklicken umdreht
  const sortButton = createElement("button", "archive-chip sort-button");
  const sorting = createElement(
    "div",
    "view-switch",
    createElement("span", "view-switch-label", "Sortierung"),
    sortButton
  );
  let isAscending = false;
  const showOrder = () => {
    sortButton.textContent = isAscending
      ? "Niedrigste zuerst"
      : "Höchste zuerst";
    sortButton.classList.toggle("is-ascending", isAscending);
  };

  sortButton.type = "button";
  sortButton.addEventListener("click", () => {
    isAscending = !isAscending;
    showOrder();

    for (const element of [bars, list].filter(Boolean)) {
      element.append(...[...element.children].reverse());
      // Die Nummer bleibt der Platz nach Höhe der Ausgaben.
      element.reversed = isAscending;
    }
  });
  sorting.setAttribute("role", "group");
  sorting.setAttribute("aria-label", `Sortierung: ${title}`);
  // Im Ring gibt es keine Reihenfolge zum Umdrehen.
  group.addEventListener("click", () => {
    sorting.hidden = !ring.hidden;
  });
  bars.setAttribute("role", "list");
  container.prepend(
    createElement("div", "entry-views", group, sorting),
    bars,
    ring
  );
  select("Balken");
  showOrder();
}
