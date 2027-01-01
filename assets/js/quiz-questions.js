/*
 * Fragen und Punkte des Quiz, ohne Darstellung (quiz.js). Alle Antworten
 * stehen auch an anderer Stelle dieser Website.
 */
const QUIZ_LENGTH = 6;
const QUIZ_POINTS = 3;
// Fragen je Team, zugleich die Zahl der Durchgänge
const TEAM_LENGTH = 3;
const TEAM_MAXIMUM = 6;
const TIMELINE_LENGTH = 4;
// Kleinere Beträge wären reines Raten.
const ESTIMATE_MINIMUM = 10000;
// Abstand zwischen zwei Beträgen zur Auswahl, als Faktor
const CHOICE_RATIO = { minimum: 1.6, maximum: 2.2 };
// Höchster Abstand in Metern für drei, zwei und einen Punkt
const LOCATION_LIMITS = [200, 500, 1000];
// So weit liegen falsche Antworten mindestens vom gesuchten Ort entfernt.
const LOCATION_SPACING = 600;
// Falsche Antworten untereinander, sonst überdecken sich ihre Zeichen.
const LOCATION_MARK_SPACING = 250;
// Der Haushaltsplan nennt keinen der beiden Friedhöfe, die Lage ist unklar.
const LOCATION_EXCLUDED = ["friedhof"];
// OpenStreetMap, way/1341760975
const MARKET_SQUARE = { lat: 49.37721, lon: 10.17901 };
const DIRECTIONS = [
  "nördlich",
  "nordöstlich",
  "östlich",
  "südöstlich",
  "südlich",
  "südwestlich",
  "westlich",
  "nordwestlich"
];

const shuffle = (values) =>
  values
    .map((value) => [Math.random(), value])
    .sort(([first], [second]) => first - second)
    .map(([, value]) => value);

const byDate = (first, second) => first.meeting.localeCompare(second.meeting);
const yearOf = ({ meeting }) => meeting.slice(0, 4);

/* Zeitstrahl */

/*
 * Punkte aus verschiedenen Jahren, nie schon in der richtigen Reihenfolge. Bei
 * vielen Fragen können am Ende nur gleiche Jahre übrig sein, dann neu mischen.
 */
function createTimelineQuestions(items, count, attempts = 20) {
  let rest = shuffle(items);

  const questions = Array.from({ length: count }, () => {
    const chosen = [];

    for (const item of rest) {
      if (
        chosen.length < TIMELINE_LENGTH &&
        chosen.every((entry) => yearOf(entry) !== yearOf(item))
      ) {
        chosen.push(item);
      }
    }

    rest = rest.filter((item) => !chosen.includes(item));

    const answer = [...chosen].sort(byDate);

    return {
      type: "timeline",
      answer,
      items: chosen.every((item, index) => item === answer[index])
        ? [...chosen].reverse()
        : chosen
    };
  });
  const isComplete = questions.every(
    ({ answer }) => answer.length === TIMELINE_LENGTH
  );

  return isComplete || attempts === 0
    ? questions
    : createTimelineQuestions(items, count, attempts - 1);
}

// Zählt, wie viele der sechs Paare in der richtigen Reihenfolge stehen.
function scoreTimeline(order) {
  const pairs = order.flatMap((first, index) =>
    order.slice(index + 1).map((second) => byDate(first, second) < 0)
  );
  const correct = pairs.filter(Boolean).length;

  if (correct === pairs.length) {
    return 3;
  }

  return correct >= 5 ? 2 : Number(correct >= 3);
}

/* Schätzrunde */

// Einrichtungen mit Ergebnis und Orte mit geplanten Vorhaben
function createEstimates({ facilities, entries }, sites, years) {
  const { year, values } = entries.findLast(({ kind }) => kind === "result");
  const period = `${years[0]} bis ${years.at(-1)}`;

  return [
    facilities.map(({ id, name }) => ({
      name,
      amount: Math.round(values[id]?.[1] ?? 0),
      text: `Wie hoch waren ${year} die laufenden Ausgaben?`,
      source: `Haushalt ${year}`,
      href: `haushalt/${year}.html#facilitiesTitle`
    })),
    sites.map(({ id, name, total }) => ({
      name,
      amount: total,
      text: `Wie viel ist von ${period} für Vorhaben eingeplant?`,
      source: "Karte der Vorhaben",
      href: `vorhabenkarte.html#ort=${encodeURIComponent(id)}`
    }))
  ].map((group) => group.filter(({ amount }) => amount >= ESTIMATE_MINIMUM));
}

// Abwechselnd Einrichtung und Vorhaben, je mit einem Vergleichswert
function createEstimateQuestions(groups, count) {
  const shuffled = groups.map(shuffle);

  return Array.from({ length: count }, (_, index) => {
    const group = shuffled[index % shuffled.length];
    const entry = group[Math.floor(index / shuffled.length)];

    return {
      type: "estimate",
      ...entry,
      ...createChoices(entry.amount),
      // Aus dem Rest, damit kein Vergleich eine andere Frage verrät.
      comparison: group[group.length - 1 - Math.floor(index / shuffled.length)]
    };
  });
}

// Auf zwei Stellen, damit genaue Beträge die Lösung nicht verraten.
function roundAmount(value) {
  const step = 10 ** (Math.floor(Math.log10(value)) - 1);

  return Math.round(value / step) * step;
}

// Drei Beträge der Größe nach, der richtige steht an zufälliger Stelle.
function createChoices(amount) {
  const { minimum, maximum } = CHOICE_RATIO;
  const ratio = minimum + Math.random() * (maximum - minimum);
  const correct = Math.floor(Math.random() * 3);

  return {
    correct,
    choices: [0, 1, 2].map((index) =>
      roundAmount(amount * ratio ** (index - correct))
    )
  };
}

// Direkt neben dem richtigen Betrag gibt es noch einen Punkt.
function scoreChoice(chosen, correct) {
  return [QUIZ_POINTS, 1, 0][Math.abs(chosen - correct)];
}

/* Wo liegt das? */

// Meter nach Osten und Norden, für die kurzen Strecken im Stadtgebiet genau
function offsetBetween(from, to) {
  const degree = 111320;

  return {
    east:
      (to.lon - from.lon) * degree * Math.cos((from.lat * Math.PI) / 180),
    north: (to.lat - from.lat) * degree
  };
}

function distanceBetween(from, to) {
  const { east, north } = offsetBetween(from, to);

  return Math.hypot(east, north);
}

function formatDistance(meters) {
  const rounded = Math.max(Math.round(meters / 50) * 50, 50);

  return rounded < 1000
    ? `${rounded} m`
    : `${(rounded / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} km`;
}

// Beschreibt die Lage auch ohne Karte.
function describeLocation(place) {
  const { east, north } = offsetBetween(MARKET_SQUARE, place);
  const distance = Math.hypot(east, north);
  const angle = (Math.atan2(east, north) * 180) / Math.PI;
  const direction = DIRECTIONS[(Math.round(angle / 45) + 8) % 8];

  return distance < 75
    ? "direkt am Marktplatz"
    : `rund ${formatDistance(distance)} ${direction} vom Marktplatz`;
}

// Orte mit geplanten Vorhaben, die auf der Karte des Stadtgebiets liegen
function createLocations(sites, years, city) {
  return sites
    .filter((site) => isInView(city, site) && !LOCATION_EXCLUDED.includes(site.id))
    .map(({ id, name, lat, lon, total }) => ({
      name,
      lat,
      lon,
      amount: total,
      period: `${years[0]} bis ${years.at(-1)}`,
      location: describeLocation({ lat, lon }),
      href: `vorhabenkarte.html#ort=${encodeURIComponent(id)}`
    }));
}

// Zu jedem Ort drei Lagen zur Auswahl, für alle, die ohne Karte antworten
function createLocationQuestions(places, count) {
  return shuffle(places)
    .slice(0, count)
    .map((place) => {
      const choices = [place];

      for (const other of shuffle(places)) {
        if (
          choices.length < 3 &&
          distanceBetween(place, other) >= LOCATION_SPACING &&
          choices.every(
            (choice) =>
              choice.location !== other.location &&
              distanceBetween(choice, other) >= LOCATION_MARK_SPACING
          )
        ) {
          choices.push(other);
        }
      }

      return { type: "location", ...place, choices: shuffle(choices) };
    });
}

function scoreDistance(meters) {
  const index = LOCATION_LIMITS.findIndex((limit) => meters <= limit);

  return index < 0 ? 0 : QUIZ_POINTS - index;
}

/* Runde */

const QUESTION_CREATORS = {
  timeline: createTimelineQuestions,
  estimate: createEstimateQuestions,
  location: createLocationQuestions
};

// "data" enthält je Spiel die Einträge, "mixed" wechselt zwischen allen ab.
function createRound(mode, data) {
  const types = mode === "mixed" ? Object.keys(QUESTION_CREATORS) : [mode];
  const count = QUIZ_LENGTH / types.length;
  const groups = types.map((type) => QUESTION_CREATORS[type](data[type], count));

  return groups[0].flatMap((_, index) => groups.map((group) => group[index]));
}

/* Teams */

/*
 * Alle Teams spielen reihum, je Durchgang dasselbe Spiel: Bei "mixed" bekäme
 * sonst zum Beispiel jedes von drei Teams immer die gleiche Art von Frage.
 */
function createTeamRound(mode, data, teams) {
  if (mode === "mixed") {
    return Object.entries(QUESTION_CREATORS).flatMap(([type, create]) =>
      create(data[type], teams)
    );
  }

  const questions = QUESTION_CREATORS[mode](data[mode], teams * TEAM_LENGTH);

  // Einrichtung und Vorhaben wechseln sich ab, so auch bei gerader Teamzahl.
  return Array.from({ length: TEAM_LENGTH }, (_, round) => {
    const part = questions.slice(round * teams, (round + 1) * teams);

    return round % 2 === 1 && teams % 2 === 0 ? part.reverse() : part;
  }).flat();
}

// Punkte je Team und Durchgang, "points" in der Reihenfolge der Fragen
const groupByTeam = (points, teams) =>
  Array.from({ length: teams }, (_, team) =>
    points.filter((_, index) => index % teams === team)
  );

const sumPoints = (points) => points.reduce((sum, value) => sum + value, 0);

// Nummern der Teams mit den meisten Punkten, bei Gleichstand mehrere
function findWinners(totals) {
  const best = Math.max(...totals);

  return totals.flatMap((total, index) => (total === best ? [index + 1] : []));
}

// "1", "1 und 3" oder "1, 3 und 4"
const joinTeams = (numbers) =>
  [numbers.slice(0, -1).join(", "), numbers.at(-1)].filter(Boolean).join(" und ");

function describeWinners(totals, maximum) {
  const winners = findWinners(totals);
  const score = `${Math.max(...totals)} von ${maximum} Punkten`;

  if (winners.length === totals.length) {
    return `Unentschieden: alle Teams mit ${score}`;
  }

  return winners.length === 1
    ? `Team ${winners[0]} gewinnt mit ${score}`
    : `Gleichstand: Team ${joinTeams(winners)} gewinnen mit je ${score}`;
}
