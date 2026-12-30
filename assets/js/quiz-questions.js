/*
 * Fragen und Punkte des Quiz, ohne Darstellung (quiz.js). Alle Antworten
 * stehen auch an anderer Stelle dieser Website.
 */
const QUIZ_LENGTH = 6;
const QUIZ_POINTS = 3;
const TIMELINE_LENGTH = 4;
// Kleinere Beträge wären reines Raten.
const ESTIMATE_MINIMUM = 10000;
// Größte Abweichung für drei, zwei und einen Punkt
const ESTIMATE_LIMITS = [0.1, 0.25, 0.5];

// Ab dem Fünffachen oder unter einem Fünftel gibt es einmal einen Hinweis.
const EXTREME_FACTOR = 5;
// Höchstens 999.999.999 €
const AMOUNT_DIGITS = 9;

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
      // Aus dem Rest, damit kein Vergleich eine andere Frage verrät.
      comparison: group[group.length - 1 - Math.floor(index / shuffled.length)]
    };
  });
}

function scoreEstimate(guess, amount) {
  const limit = ESTIMATE_LIMITS.findIndex(
    (value) => Math.abs(guess - amount) <= amount * value
  );

  return limit < 0 ? 0 : QUIZ_POINTS - limit;
}

// "too-high" oder "too-low", wenn die Größenordnung nicht stimmt, sonst null
function findExtreme(guess, amount) {
  if (guess >= amount * EXTREME_FACTOR) {
    return "too-high";
  }

  return guess <= amount / EXTREME_FACTOR ? "too-low" : null;
}

/*
 * Lässt nur Ziffern übrig und setzt Tausenderpunkte. Eingefügte Cent wie in
 * "300.000,50 €" entfallen, statt den Betrag zu verhundertfachen.
 */
function formatAmountInput(text) {
  const digits = text
    .replace(/,\d{1,2}\D*$/, "")
    .replace(/\D/g, "")
    .replace(/^0+/, "")
    .slice(0, AMOUNT_DIGITS);

  return digits.replace(/\B(?=(\d{3})+$)/g, ".");
}

const readAmountInput = (text) => Number(text.replaceAll(".", ""));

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
