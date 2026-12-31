/*
 * Geplante und tatsächliche Investitionen: Summen je Jahr auf der Startseite
 * zum Haushalt, einzelne Vorhaben auf den Jahresseiten.
 */
const PLAN_RESULT_COUNT = 10;

/*
 * Vorhaben eines Jahres mit Plan und Ergebnis. Beide stehen in zwei direkt
 * aufeinanderfolgenden Haushalten. Nur dort gilt dieselbe Nummer als dasselbe
 * Vorhaben, über längere Zeit werden Nummern neu vergeben. Weicht der Name ab,
 * bleiben beide sichtbar. "null" heißt: dort nicht aufgeführt.
 */
function planResultProjects({ documents }, year) {
  const [planned, actual] = ["plan", "result"].map((kind) => {
    const documentYear = year + DOCUMENT_OFFSETS[kind];
    const document = documents.find((entry) => entry.year === documentYear);

    return new Map(
      (document?.projects ?? []).map((project) => [
        project.id,
        { name: project.name, value: project.spending[year - documentYear + 2] }
      ])
    );
  });

  return [...new Set([...planned.keys(), ...actual.keys()])]
    .map((id) => {
      const plan = planned.get(id);
      const result = actual.get(id);

      return {
        id,
        name: (result ?? plan).name,
        planName: plan && result && plan.name !== result.name ? plan.name : "",
        plan: plan?.value ?? null,
        result: result?.value ?? null
      };
    })
    .filter(({ plan, result }) => Math.round(plan) || Math.round(result))
    .sort(
      (first, second) =>
        Math.max(second.plan, second.result) - Math.max(first.plan, first.result)
    );
}

function planResultTotals(projects) {
  const sum = (kind) =>
    projects.reduce((total, project) => total + project[kind], 0);
  const plan = sum("plan");
  const result = sum("result");

  return { plan, result, share: (result / plan) * 100 };
}

const formatSigned = (value) =>
  (Math.round(value) > 0 ? "+" : "") + formatNumber(value);

// Startseite: Summen aller Jahre, zu denen beides vorliegt
function renderInvestmentComparison(investments, years) {
  const totals = years.map((year) => ({
    year,
    ...planResultTotals(planResultProjects(investments, year))
  }));
  const shares = totals.map(({ share }) => share);
  const block = createColumnChart(
    "Investitionen",
    totals.map(({ year, plan, result }) => ({
      year,
      columns: [
        { kind: "plan", value: plan },
        { kind: "result", value: result }
      ]
    })),
    years.at(-1)
  );

  block.append(
    createValueTable(
      "Investitionen: Ausgaben in Euro",
      ["Jahr", "Plan", "Ergebnis", "Unterschied", "Ergebnis in Prozent des Plans"],
      totals.map(({ year, plan, result, share }) => [
        String(year),
        formatNumber(plan),
        formatNumber(result),
        formatSigned(Math.round(result) - Math.round(plan)),
        `${formatNumber(share)}\u00a0%`
      ])
    )
  );
  document.getElementById("budgetPlanResultText").textContent =
    `Von ${years[0]} bis ${years.at(-1)} lag das Ergebnis je Jahr zwischen ` +
    `${formatNumber(Math.min(...shares))} und ` +
    `${formatNumber(Math.max(...shares))}\u00a0% der geplanten Summe.`;
  document
    .getElementById("budgetPlanResult")
    .append(createKindLegend(["plan", "result"]), block);
}

const planResultAmount = (value, format) =>
  value === null ? "nicht aufgeführt" : format(value);

function createPlanResultItem({ name, planName, plan, result }, maximum) {
  const bars = [
    ["plan", plan],
    ["result", result]
  ]
    .filter(([, value]) => value > 0)
    .map(([kind, value]) => {
      const bar = createElement("span", `plan-result-bar bar-${kind}`);

      bar.style.width = `${(value / maximum) * 100}%`;
      bar.setAttribute("aria-hidden", "true");

      return bar;
    });

  return createElement(
    "li",
    "area area-static",
    createElement("span", "area-name", name),
    ...(planName
      ? [createElement("span", "area-examples", ` (im Plan: ${planName})`)]
      : []),
    createElement(
      "span",
      "plan-result-values",
      `Plan ${planResultAmount(plan, formatEuro)} · ` +
      `Ergebnis ${planResultAmount(result, formatEuro)}`
    ),
    ...bars
  );
}

// Jahresseite: nur vorhanden, wenn das Ergebnis vorliegt
function renderYearPlanResult(investments, year) {
  const list = document.getElementById("budgetPlanResult");

  if (!list) {
    return;
  }

  const projects = planResultProjects(investments, year);
  const { plan, result, share } = planResultTotals(projects);
  const largest = projects.slice(0, PLAN_RESULT_COUNT);
  const maximum = Math.max(largest[0].plan, largest[0].result);
  const planned = projects.filter((project) => project.plan > 0);
  // Ein Hinweis auf Haushaltsreste, siehe Text auf der Seite
  const equal = planned.filter(
    (project) => Math.round(project.plan) === Math.round(project.result)
  );

  document.getElementById("budgetPlanResultText").textContent =
    `Geplant waren ${formatMillions(plan)}, in der Rechnung stehen ` +
    `${formatMillions(result)}. Das sind ${formatNumber(share)}\u00a0% der ` +
    "geplanten Summe.";
  document.getElementById("budgetPlanResultEqual").textContent =
    `Bei ${equal.length} von ${planned.length} geplanten Vorhaben entspricht ` +
    "das Ergebnis dem Plan auf den Euro.";
  addBarsOnlyNote(list, "Je Vorhaben stehen Plan und Ergebnis im Vergleich.");
  list.before(createKindLegend(["plan", "result"]));
  list.append(
    ...largest.map((project) => createPlanResultItem(project, maximum))
  );
  list.after(
    createDisclosure(
      `Alle ${projects.length} Vorhaben mit Plan und Ergebnis`,
      createTable(
        `Plan und Ergebnis ${year}: Ausgaben in Euro`,
        ["Vorhaben", "Plan", "Ergebnis", "Unterschied"],
        projects.map((project) => [
          project.name +
            (project.planName ? ` (im Plan: ${project.planName})` : ""),
          planResultAmount(project.plan, formatNumber),
          planResultAmount(project.result, formatNumber),
          formatSigned(Math.round(project.result) - Math.round(project.plan))
        ])
      )
    )
  );
}
