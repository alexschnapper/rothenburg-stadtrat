/*
 * Geplante Vorhaben nach Orten, für die Karte der Vorhaben und das Quiz.
 */
// Entwurf und drei Jahre Finanzplanung
const PLANNED_COLUMNS = [2, 3, 4, 5];

const sumColumn = (projects, field, column) =>
  projects.reduce((sum, project) => sum + project[field][column], 0);

// Vorhaben mit geplanten Ausgaben im neuesten Haushalt, nach Orten
function groupProjects({ documents }, { places, projects }) {
  const { year, projects: all } = documents.at(-1);
  const assigned = projects[year] ?? {};
  const planned = rankProjects(all, PLANNED_COLUMNS);
  const sites = places
    .filter(({ lat }) => lat !== null)
    .map((place) => {
      const matches = planned.filter(({ id }) =>
        assigned[id]?.includes(place.id)
      );

      return {
        ...place,
        projects: matches,
        total: sumExpenses(matches),
        yearly: PLANNED_COLUMNS.map((column) =>
          sumColumn(matches, "spending", column)
        )
      };
    })
    .filter(({ projects: matches }) => matches.length > 0)
    .sort((first, second) => second.total - first.total)
    .map((place, index) => ({ ...place, number: index + 1 }));
  const shown = new Set(
    sites.flatMap(({ projects: matches }) => matches.map(({ id }) => id))
  );

  return {
    year,
    years: PLANNED_COLUMNS.map((column) => year + column - 2),
    planned,
    sites,
    located: planned.filter(({ id }) => shown.has(id)),
    unlocated: planned.filter(({ id }) => !shown.has(id))
  };
}
