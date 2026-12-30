/*
 * Fragen und Punkte des Quiz, ohne Darstellung (quiz.js). Alle Antworten
 * stehen auch an anderer Stelle dieser Website.
 */
const QUIZ_LENGTH = 6;
const QUIZ_POINTS = 3;
const TIMELINE_LENGTH = 4;
// Kleinere Beträge wären reines Raten.
const ESTIMATE_MINIMUM = 10000;
// Abstand zwischen zwei Beträgen zur Auswahl, als Faktor
const CHOICE_RATIO = { minimum: 1.6, maximum: 2.2 };

const shuffle = (values) =>
  values
    .map((value) => [Math.random(), value])
    .sort(([first], [second]) => first - second)
    .map(([, value]) => value);

const byDate = (first, second) => first.meeting.localeCompare(second.meeting);
const yearOf = ({ meeting }) => meeting.slice(0, 4);

/* Zeitstrahl */

// Punkte aus verschiedenen Jahren, nie schon in der richtigen Reihenfolge
function createTimelineQuestions(items, count) {
  let rest = shuffle(items);

  return Array.from({ length: count }, () => {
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

/* Runde */

function createRound(mode, { timeline, estimates }) {
  if (mode === "timeline") {
    return createTimelineQuestions(timeline, QUIZ_LENGTH);
  }

  if (mode === "estimate") {
    return createEstimateQuestions(estimates, QUIZ_LENGTH);
  }

  const half = QUIZ_LENGTH / 2;
  const guesses = createEstimateQuestions(estimates, half);

  return createTimelineQuestions(timeline, half).flatMap((question, index) => [
    question,
    guesses[index]
  ]);
}
