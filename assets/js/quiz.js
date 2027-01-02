/*
 * Quiz: Ablauf und Darstellung, die Fragen kommen aus quiz-questions.js.
 * Gespeichert wird nichts.
 */
const QUIZ_MODES = [
  ["location", "Wo liegt das?", "Orte mit geplanten Vorhaben auf der Karte finden"],
  ["timeline", "Zeitstrahl", "Echte Tagesordnungspunkte nach Datum ordnen"],
  ["estimate", "Schätzrunde", "Beträge aus dem Haushalt schätzen"],
  ["mixed", "Gemischt", "Alle drei Spiele im Wechsel"]
];
const CHEER_DURATION = 2600;
const QUIZ_SECONDS = 60;
// Ab hier wird die Restzeit hervorgehoben und einmal angesagt.
const QUIZ_WARNING = 10;

const quizState = {
  data: null,
  mode: "mixed",
  // 1: allein, sonst die Zahl der Teams
  teams: 1,
  isTimed: true,
  isModerated: false,
  // Drei Lagen zur Auswahl statt der Karte
  isMapless: false,
  questions: [],
  index: 0,
  points: []
};
let cheerTimer = 0;
let countdownTimer = 0;

const isTeamRound = () => quizState.teams > 1;
const currentTeam = (index = quizState.index) => (index % quizState.teams) + 1;
const describeComfort = () =>
  `Nichts ist verloren: ${isTeamRound() ? "Ihr habt" : "Du hast"} an Wissen gewonnen.`;
const describeAnswer = () => (isTeamRound() ? "Eure Antwort" : "Deine Antwort");

function createQuizButton(label, onClick) {
  const button = createElement("button", "archive-chip", label);

  button.type = "button";
  button.addEventListener("click", onClick);

  return button;
}

// Im selben Tab ginge die laufende Runde verloren.
function createSourceLink(text, href) {
  const link = createElement(
    "a",
    "",
    text,
    createElement("span", "visually-hidden", " (neuer Tab)")
  );

  link.href = href;
  link.target = "_blank";
  link.rel = "noopener";

  return link;
}

const createItemLink = ({ title, meeting, item }) =>
  createSourceLink(title, `sitzungen.html?sitzung=${meeting}#top-${item}`);

const setQuizStatus = (text) => {
  document.getElementById("quizStatus").textContent = text;
};

// Ausruf beim Meistertrunk, erscheint kurz nach einer vollen Punktzahl.
function showCheer() {
  const cheer = document.getElementById("quizCheer");

  clearTimeout(cheerTimer);
  cheer.textContent = "Es lebe Rothenburg!";
  cheer.classList.add("is-visible");
  cheerTimer = setTimeout(hideCheer, CHEER_DURATION);
}

function hideCheer() {
  const cheer = document.getElementById("quizCheer");

  clearTimeout(cheerTimer);
  cheer.classList.remove("is-visible");
  cheer.textContent = "";
}

/*
 * Zählt die Sekunden je Frage herunter. Maßgeblich ist die Uhr, weil Browser
 * Zeitgeber im Hintergrund bremsen.
 */
function createCountdown(onEnd) {
  const end = Date.now() + QUIZ_SECONDS * 1000;
  const text = createElement("span");
  const bar = createElement("span", "quiz-countdown-bar");
  const track = createElement("span", "quiz-countdown-track", bar);
  const countdown = createElement("div", "quiz-countdown", text, track);
  let isWarned = false;
  const update = () => {
    const seconds = Math.max(Math.ceil((end - Date.now()) / 1000), 0);

    text.textContent = `Noch ${seconds} ${seconds === 1 ? "Sekunde" : "Sekunden"}`;
    // Nur bei weniger Bewegung sichtbar, sonst läuft die Animation im CSS.
    bar.style.setProperty("--rest", String(seconds / QUIZ_SECONDS));

    if (seconds <= QUIZ_WARNING && !isWarned) {
      isWarned = true;
      countdown.classList.add("is-ending");
      setQuizStatus(text.textContent);
    }

    if (seconds === 0) {
      stopCountdown();
      onEnd();
    }
  };

  bar.style.animationDuration = `${QUIZ_SECONDS}s`;
  countdown.setAttribute("role", "timer");
  stopCountdown();
  countdownTimer = setInterval(update, 250);
  update();

  return countdown;
}

function stopCountdown() {
  clearInterval(countdownTimer);
  document.querySelector(".quiz-countdown")?.remove();
}

/*
 * Tauscht den Inhalt aus. Der Fokus geht auf die Überschrift, sonst ginge er
 * mit dem alten Knopf verloren.
 */
function showQuiz(heading, ...content) {
  const container = document.getElementById("quiz");

  hideCheer();
  stopCountdown();
  setQuizStatus("");
  heading.tabIndex = -1;
  container.replaceChildren(heading, ...content);
  heading.focus({ preventScroll: true });
  revealQuiz();
}

// Holt die ganze Frage ins Bild, auf Smartphones verdeckt sie sonst der Kopf.
function revealQuiz() {
  const container = document.getElementById("quiz");
  const { top, bottom } = container.getBoundingClientRect();

  if (top < 0 || bottom > innerHeight) {
    container.scrollIntoView();
  }
}

/* Auflösung */

// Die Zahl steht immer dabei, die Farbe ist nur Zugabe.
function createPointsBadge(points) {
  const badge = createElement("span", `quiz-badge has-${points}`, String(points));

  badge.setAttribute("aria-hidden", "true");

  return badge;
}

function finishQuestion(points, text, ...solution) {
  const { index, questions } = quizState;
  const isLast = index + 1 === questions.length;
  const comfort = points === 0 ? describeComfort() : "";
  const next = createQuizButton(
    isLast
      ? "Ergebnis ansehen"
      : isTeamRound()
        ? `Weiter mit Team ${currentTeam(index + 1)}`
        : "Nächste Frage",
    () => {
      quizState.index += 1;
      (isLast ? showResult : showQuestion)();
    }
  );

  stopCountdown();
  quizState.points.push(points);
  document.getElementById("quizAnswer").replaceChildren(
    createElement(
      "p",
      "quiz-verdict",
      createPointsBadge(points),
      createElement("span", "", text)
    ),
    comfort ? createElement("p", "quiz-comfort", comfort) : "",
    ...solution,
    createElement("div", "quiz-actions", next),
    isTeamRound() && !isLast ? createScoreTable() : ""
  );
  setQuizStatus(`${text} ${comfort}`.trim());
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: "nearest" });

  if (points === QUIZ_POINTS) {
    showCheer();
  }
}

const describePoints = (points) =>
  `${points} von ${QUIZ_POINTS} Punkten.`;

/* Teams */

// Mit Moderation nur die Summe, dort gibt es je Frage höchstens einen Punkt.
function createScoreTable() {
  const { points, teams, isModerated } = quizState;
  const rounds = Array.from(
    { length: isModerated ? 0 : TEAM_LENGTH },
    (_, index) => index
  );
  const createHead = (scope, ...content) => {
    const cell = createElement("th", "", ...content);

    cell.scope = scope;

    return cell;
  };

  return createElement(
    "table",
    "quiz-score",
    createElement("caption", "", "Punktestand"),
    createElement(
      "thead",
      "",
      createElement(
        "tr",
        "",
        createHead("col", "Team"),
        ...rounds.map((round) =>
          createHead(
            "col",
            createElement("span", "visually-hidden", "Frage "),
            String(round + 1)
          )
        ),
        createHead("col", "Summe")
      )
    ),
    createElement(
      "tbody",
      "",
      ...groupByTeam(points, teams).map((values, index) =>
        createElement(
          "tr",
          "",
          createHead("row", `Team ${index + 1}`),
          ...rounds.map((round) =>
            createElement(
              "td",
              "",
              ...(round < values.length
                ? [
                    createPointsBadge(values[round]),
                    createElement("span", "visually-hidden", String(values[round]))
                  ]
                : [
                    createElement("span", "visually-hidden", "noch offen")
                  ])
            )
          ),
          createElement("td", "", createElement("strong", "", String(sumPoints(values))))
        )
      )
    )
  );
}

/* Zeitstrahl */

function createTimelineSolution(answer, order) {
  return createElement(
    "ol",
    "quiz-solution",
    ...answer.map((item, index) => {
      const place = order.indexOf(item) + 1;

      return createElement(
        "li",
        "",
        createElement(
          "strong",
          "",
          formatBudgetDate(item.meeting.slice(0, 10))
        ),
        " ",
        createItemLink(item),
        createElement(
          "small",
          "",
          place === index + 1
            ? "✓ richtig eingeordnet"
            : `bei ${isTeamRound() ? "euch" : "dir"} auf Platz ${place}`
        )
      );
    })
  );
}

function createTimelineAnswer({ items, answer }) {
  const order = [...items];
  const list = createElement("ol", "quiz-order");
  const rows = new Map();

  const update = () => {
    order.forEach((item, index) => {
      const { up, down } = rows.get(item);

      // Nicht "disabled", sonst ginge am Rand der Fokus verloren.
      up.setAttribute("aria-disabled", String(index === 0));
      down.setAttribute("aria-disabled", String(index === order.length - 1));
    });
  };
  const move = (item, step, button) => {
    const from = order.indexOf(item);
    const to = from + step;

    if (to < 0 || to >= order.length) {
      return;
    }

    order.splice(from, 1);
    order.splice(to, 0, item);
    list.append(...order.map((entry) => rows.get(entry).row));
    update();
    button.focus({ preventScroll: true });
    setQuizStatus(`${item.title}: Platz ${to + 1} von ${order.length}`);
  };
  const createMoveButton = (item, step, label, className) => {
    const button = createQuizButton(
      createElement("span", "visually-hidden", `${label}: ${item.title}`),
      () => move(item, step, button)
    );

    button.classList.add("quiz-move", className);

    return button;
  };

  for (const item of items) {
    const up = createMoveButton(item, -1, "Nach oben", "is-up");
    const down = createMoveButton(item, 1, "Nach unten", "is-down");
    const row = createElement(
      "li",
      "",
      createElement("span", "quiz-order-title", item.title),
      up,
      down
    );

    rows.set(item, { row, up, down });
    list.append(row);
  }

  update();

  const area = createElement(
    "div",
    "",
    createElement("p", "quiz-hint", "Älteste zuerst, verschieben mit den Pfeilen."),
    list,
    createQuizButton("Reihenfolge prüfen", () => finish())
  );
  // Nach Ablauf der Zeit zählt die Reihenfolge, wie sie gerade ist.
  const finish = (isTimeUp = false) => {
    const points = scoreTimeline(order);

    area.remove();
    finishQuestion(
      points,
      `${isTimeUp ? "Die Zeit ist um. " : ""}` +
        `${points === QUIZ_POINTS ? "Alles richtig." : "Nicht ganz."} ${describePoints(points)}`,
      createTimelineSolution(answer, order)
    );
  };

  return { area, finish };
}

/* Schätzrunde */

function createEstimateSolution({ amount, source, href }, guess) {
  const maximum = Math.max(amount, guess ?? 0);
  const createBar = (name, value, className) => {
    const bar = createElement("span", `quiz-bar ${className}`);

    bar.style.width = `${(value / maximum) * 100}%`;
    bar.setAttribute("aria-hidden", "true");

    return createElement(
      "li",
      "",
      `${name}: `,
      createElement("strong", "", formatEuro(value)),
      bar
    );
  };
  const bars = createElement(
    "ul",
    "quiz-bars",
    createBar("Tatsächlich", amount, ""),
    guess === null ? null : createBar(describeAnswer(), guess, "is-guess")
  );

  bars.setAttribute("role", "list");

  return createElement(
    "div",
    "",
    bars,
    createElement("p", "", "Quelle: ", createSourceLink(source, href))
  );
}

function createEstimateAnswer(question) {
  const { choices, correct, comparison } = question;
  const area = createElement("div");
  const finish = (chosen = null) => {
    const points = chosen === null ? 0 : scoreChoice(chosen, correct);
    const verdict =
      chosen === null
        ? "Die Zeit ist um."
        : ["Leider nicht.", "Knapp daneben.", "", "Richtig."][points];

    area.remove();
    finishQuestion(
      points,
      `${verdict} ${describePoints(points)}`,
      createEstimateSolution(
        question,
        chosen === null ? null : choices[chosen]
      )
    );
  };

  area.append(
    createElement(
      "p",
      "quiz-hint",
      `Zum Vergleich: ${comparison.name}, ${formatEuro(comparison.amount)}`
    ),
    createElement(
      "div",
      "quiz-choices",
      ...choices.map((amount, index) =>
        createQuizButton(`rund ${formatEuro(amount)}`, () => finish(index))
      )
    )
  );

  return { area, finish: () => finish() };
}

/* Wo liegt das? */

const createMapMark = (point, className, ...content) => {
  const { x, y } = projectPosition(quizState.data.map.city, point);

  return createSvgElement(
    "g",
    { class: `quiz-mark ${className}`, transform: `translate(${x} ${y})` },
    createSvgElement("circle", { r: 26 }),
    ...content
  );
};

/*
 * Beschriftung eines Punktes, in Prozent der Karte. Am oberen und unteren Rand
 * steht sie daneben, sonst wäre sie abgeschnitten.
 */
function createMapLabel(point, text, isAbove) {
  const { city } = quizState.data.map;
  const { x, y } = projectPosition(city, point);
  const left = (x / MAP_WIDTH) * 100;
  const top = (y / city.height) * 100;
  const isBeside = isAbove ? top < 14 : top > 86;
  const side = left < 50 ? "is-right" : "is-left";
  const label = createElement(
    "span",
    [
      "quiz-map-label",
      isBeside ? "is-beside" : isAbove ? "is-above" : "is-below",
      isBeside || left < 20 || left > 80 ? side : ""
    ].join(" ").trim(),
    text
  );

  label.style.left = `${left}%`;
  label.style.top = `${top}%`;
  label.setAttribute("aria-hidden", "true");

  return label;
}

// Karte ohne Namen, "marks" und "labels" liegen darüber
function createQuizMap(description, marks = [], labels = []) {
  const { city, oldTown } = quizState.data.map;
  const svg = createSvgElement(
    "svg",
    {
      class: "project-map quiz-map",
      viewBox: `0 0 ${MAP_WIDTH} ${city.height}`,
      role: "img",
      "aria-label": description
    },
    createBaseMap(city, oldTown),
    ...marks
  );
  const source = createElement("a", "", "© OpenStreetMap-Mitwirkende, ODbL");

  source.href = "https://www.openstreetmap.org/copyright";
  source.target = "_blank";
  source.rel = "noopener noreferrer";

  return {
    svg,
    figure: createElement(
      "div",
      "quiz-map-frame",
      createElement("div", "quiz-map-plan", svg, ...labels),
      createElement("p", "quiz-map-source", source)
    )
  };
}

function createLocationSolution(question, guess, points) {
  const { city } = quizState.data.map;
  const { name, location, amount, period, href } = question;
  const marks = [
    createMapMark(
      question,
      "is-target",
      createSvgElement("path", { d: "M-12 0l8 9 16-18" })
    )
  ];
  const isTargetAbove = !guess || question.lat >= guess.lat;
  const labels = [createMapLabel(question, "Richtige Lage", isTargetAbove)];

  // Wer ohne Karte richtig wählt, trifft genau den Ort.
  if (guess && distanceBetween(guess, question) > 0) {
    const from = projectPosition(city, guess);
    const to = projectPosition(city, question);

    marks.unshift(
      createSvgElement("line", {
        class: "quiz-map-line",
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y
      })
    );
    marks.push(
      createMapMark(
        guess,
        `is-guess has-${points}`,
        createSvgElement("text", { y: 12 }, String(points))
      )
    );
    labels.push(createMapLabel(guess, describeAnswer(), !isTargetAbove));
  }

  return [
    createElement("p", "quiz-hint", createElement("strong", "", name), `: ${location}`),
    createQuizMap(
      `Karte mit der Lage: ${name}, ${location}`,
      marks,
      labels
    ).figure,
    createElement(
      "p",
      "",
      `Geplant von ${period}: ${formatEuro(amount)}. Quelle: `,
      createSourceLink("Karte der Vorhaben", href)
    )
  ];
}

function createLocationAnswer(question) {
  const { city } = quizState.data.map;
  const area = createElement("div");
  const content = createElement("div", "quiz-map-content");
  let guess = null;

  const finish = (isTimeUp = false) => {
    const distance = guess ? distanceBetween(guess, question) : Infinity;
    const points = scoreDistance(distance);
    const verdict = ["Leider zu weit weg.", "Grob richtig.", "Nah dran.", "Richtig."][
      points
    ];

    area.remove();
    finishQuestion(
      points,
      [
        isTimeUp ? "Die Zeit ist um." : "",
        guess ? verdict : "",
        // Eine richtige Auswahl liegt genau auf dem Ort.
        guess && distance > 0
          ? `${describeAnswer()} liegt rund ${formatDistance(distance)} entfernt.`
          : "",
        describePoints(points)
      ].filter(Boolean).join(" "),
      ...createLocationSolution(question, guess, points)
    );
    document.getElementById("quizAnswer").classList.add("has-map");
  };

  const showMap = () => {
    const check = createQuizButton("Antwort prüfen", () => finish());
    const { svg, figure } = createQuizMap(
      "Karte von Rothenburg ob der Tauber ohne Namen, Norden ist oben. " +
        "Mit der Tastatur wählst du „Ohne Karte antworten“."
    );
    let mark = null;

    check.disabled = true;
    svg.classList.add("is-open");
    svg.addEventListener("click", ({ clientX, clientY }) => {
      const { left, top, width, height } = svg.getBoundingClientRect();
      const [south, west, north, east] = city.bounds;

      guess = {
        lat: north - ((clientY - top) / height) * (north - south),
        lon: west + ((clientX - left) / width) * (east - west)
      };
      mark?.remove();
      mark = createMapMark(
        guess,
        "is-open",
        createSvgElement("path", { d: "M-40 0H40M0-40V40" })
      );
      svg.append(mark);
      check.disabled = false;
    });
    content.replaceChildren(
      createElement(
        "p",
        "quiz-hint",
        "Tippe auf die Karte. Blau: Tauber, dunkle Linie: Stadtmauer"
      ),
      figure
    );

    return check;
  };
  const showChoices = () => {
    content.replaceChildren(
      createElement(
        "div",
        "quiz-choices",
        ...question.choices.map((place) =>
          createQuizButton(place.location, () => {
            guess = place;
            finish();
          })
        )
      )
    );
  };
  const actions = createElement("div", "quiz-actions");
  const toggle = createQuizButton("", () => {
    quizState.isMapless = !quizState.isMapless;
    update();
    toggle.focus({ preventScroll: true });
  });
  const update = () => {
    guess = null;
    area.classList.toggle("has-map", !quizState.isMapless);
    toggle.textContent = quizState.isMapless
      ? "Mit Karte antworten"
      : "Ohne Karte antworten";

    const check = quizState.isMapless ? showChoices() : showMap();

    actions.replaceChildren(...(check ? [check] : []), toggle);
  };

  update();
  area.append(content, actions);

  return { area, finish };
}

/* Ablauf */

const QUESTION_VIEWS = {
  timeline: {
    getTitle: () => "Was stand zuerst auf der Tagesordnung?",
    createAnswer: createTimelineAnswer
  },
  estimate: {
    getTitle: ({ name, text }) => `${name}: ${text}`,
    createAnswer: createEstimateAnswer
  },
  location: {
    getTitle: ({ name }) => `${name}: Wo liegt das?`,
    createAnswer: createLocationAnswer
  }
};

// "Frage 2 von 6, bisher 3 von 3 Punkten", bei Teams nur deren eigene Fragen
function describeProgress() {
  const { index, questions, points, teams } = quizState;
  const done = groupByTeam(points, teams)[index % teams];

  return (
    `Frage ${done.length + 1} von ${questions.length / teams}` +
    (done.length > 0
      ? `, bisher ${sumPoints(done)} von ${done.length * QUIZ_POINTS} Punkten`
      : "")
  );
}

function showQuestion() {
  const { index, questions } = quizState;
  const question = questions[index];
  const { getTitle, createAnswer } = QUESTION_VIEWS[question.type];
  const solution = createElement("div");
  const { area, finish } = createAnswer(question);

  solution.id = "quizAnswer";
  showQuiz(
    createElement(
      "h2",
      "",
      createElement(
        "small",
        "",
        ...(isTeamRound()
          ? [createElement("strong", "quiz-team", `Team ${currentTeam()}`), " "]
          : []),
        describeProgress()
      ),
      " ",
      getTitle(question)
    ),
    area,
    solution
  );

  if (quizState.isTimed) {
    area.before(createCountdown(() => finish(true)));
    revealQuiz();
  }
}

// Alle Fragen mit Link zur Quelle und Punkten
function createReview() {
  const { questions, points, isModerated } = quizState;

  return createElement(
    "ol",
    "quiz-solution",
    ...questions.map((question, index) =>
      createElement(
        "li",
        "",
        ...(question.type === "timeline"
          ? question.answer.flatMap((item, position) => [
              position > 0 ? " · " : "",
              createItemLink(item)
            ])
          : [
              createSourceLink(question.name, question.href),
              `: ${question.location ?? formatEuro(question.amount)}`
            ]),
        isModerated
          ? createElement("small", "", describeAward(index))
          : createElement(
              "small",
              "",
              createPointsBadge(points[index]),
              (isTeamRound() ? `Team ${currentTeam(index)}: ` : "") +
                describePoints(points[index])
            )
      )
    )
  );
}

function showResult() {
  const { mode, questions, points, teams, isModerated } = quizState;
  const game = QUIZ_MODES.find(([id]) => id === mode)[1];
  const total = sumPoints(points);
  const totals = groupByTeam(points, teams).map(sumPoints);
  const comfort =
    total === 0 && !isModerated ? [createElement("p", "quiz-comfort", describeComfort())] : [];
  const actions = createElement(
    "div",
    "quiz-actions",
    createQuizButton("Neue Runde", () => startRound(mode)),
    createQuizButton("Anderes Spiel wählen", () => showStart())
  );

  // Bis zu 18 Fragen, deshalb zugeklappt
  const createDetails = () =>
    createElement(
      "details",
      "quiz-review",
      createElement("summary", "", "Alle Fragen zum Nachlesen"),
      createReview()
    );

  if (isTeamRound()) {
    const maximum = isModerated ? questions.length : TEAM_LENGTH * QUIZ_POINTS;

    showQuiz(
      createElement("h2", "", describeWinners(totals, maximum)),
      ...comfort,
      createScoreTable(),
      actions,
      createDetails(),
      createShareArea(createTeamShare(totals, maximum, game))
    );
    return;
  }

  if (isModerated) {
    showQuiz(
      createElement("h2", "", `Das waren alle ${questions.length} Fragen`),
      actions,
      createDetails()
    );
    return;
  }

  showQuiz(
    createElement(
      "h2",
      "",
      `${total} von ${questions.length * QUIZ_POINTS} Punkten`
    ),
    ...comfort,
    createElement("p", "", "Zum Nachlesen:"),
    createReview(),
    actions,
    createShareArea(createSoloShare(points, game))
  );
}

function startRound(mode) {
  const { data, teams, isModerated } = quizState;

  Object.assign(quizState, {
    mode,
    // Mit Moderation beantworten alle Teams dieselben Fragen.
    questions: isTeamRound() && !isModerated
      ? createTeamRound(mode, data, teams)
      : createRound(mode, data),
    index: 0,
    points: []
  });
  document.getElementById("quiz").classList.toggle("is-large", isModerated);
  (isModerated ? showModeratedQuestion : showQuestion)();
}

const describeSingle = () => (quizState.isModerated ? "Ohne Teams" : "Allein");

function createTeamSelect(onChange) {
  const select = createElement("select");

  for (let teams = 1; teams <= TEAM_MAXIMUM; teams += 1) {
    select.append(
      new Option(
        teams === 1 ? describeSingle() : `${teams} Teams`,
        String(teams),
        false,
        teams === quizState.teams
      )
    );
  }

  select.addEventListener("change", () => {
    quizState.teams = Number(select.value);
    onChange();
  });

  return createElement("label", "quiz-teams", "Wer spielt?", select);
}

function createCheckOption(text, isChecked, onChange) {
  const checkbox = createElement("input");

  checkbox.type = "checkbox";
  checkbox.checked = isChecked;
  checkbox.addEventListener("change", () => onChange(checkbox.checked));

  return createElement("label", "quiz-timing", checkbox, ` ${text}`);
}

// Schritte der Spielanleitung, allein ohne Moderation braucht es keine.
function describeRules() {
  const { teams, isModerated, isTimed } = quizState;

  if (isModerated) {
    return {
      title: "So läuft das Quiz mit Moderation",
      steps: [
        "Zeige diese Seite auf einem Beamer oder Fernseher. Eine Person moderiert und bedient das Gerät.",
        isTeamRound()
          ? `Bildet ${teams} Teams. Alle beantworten dieselben sechs Fragen, zum Beispiel mit dem Buchstaben auf einem Zettel.`
          : "Alle raten bei denselben sechs Fragen mit, zum Beispiel per Handzeichen für A, B oder C.",
        "Die Antworten lassen sich nicht anklicken. Haben sich alle festgelegt, drückt die Moderation auf „Auflösung zeigen“.",
        ...(isTeamRound()
          ? [
              "Die Moderation kreuzt an, welche Teams richtig lagen. Dafür gibt es je einen Punkt, beim Zeitstrahl nur für die ganze Reihenfolge.",
              "Nach sechs Fragen gewinnt das Team mit den meisten Punkten."
            ]
          : [])
      ]
    };
  }

  return isTeamRound()
    ? {
        title: "So spielt ihr in Teams",
        steps: [
          `Bildet ${teams} Teams und legt fest, wer welche Nummer hat. Ihr braucht nur dieses eine Gerät.`,
          "Wählt unten ein Spiel. Team 1 beginnt, danach geht es reihum. Oben steht immer, wer dran ist.",
          "Das Team berät sich und gibt eine gemeinsame Antwort." +
            (isTimed ? ` Dafür hat es ${QUIZ_SECONDS} Sekunden.` : ""),
          "Nach der Auflösung gebt ihr das Gerät weiter. Erst das nächste Team drückt auf „Weiter mit Team …“" +
            (isTimed ? ", denn dann läuft seine Zeit." : "."),
          `Jedes Team bekommt drei Fragen mit je bis zu ${QUIZ_POINTS} Punkten. Die meisten Punkte gewinnen.`
        ]
      }
    : null;
}

// Auswahl vor dem Start: Teams, Moderation, Countdown und dazu die Anleitung
function createOptions() {
  const rules = createElement("section", "quiz-rules");
  const showRules = () => {
    const content = describeRules();

    rules.hidden = !content;
    rules.replaceChildren();

    if (content) {
      const title = createElement("h3", "", content.title);

      title.id = "quizRulesTitle";
      rules.append(
        title,
        createElement(
          "ol",
          "",
          ...content.steps.map((step) => createElement("li", "", step))
        )
      );
    }
  };
  // Nur ansagen, dass es sie gibt: Der ganze Text wäre als Ansage zu lang.
  const announceRules = () => {
    setQuizStatus(
      rules.hidden ? "" : "Die Spielanleitung steht unter den Einstellungen."
    );
  };
  const teams = createTeamSelect(() => {
    showRules();
    announceRules();
  });
  const timing = createCheckOption(
    `Mit Countdown, ${QUIZ_SECONDS} Sekunden je Frage`,
    quizState.isTimed,
    (isChecked) => {
      quizState.isTimed = isChecked;
      showRules();
    }
  );
  // Mit Moderation bestimmt sie das Tempo.
  const update = () => {
    timing.hidden = quizState.isModerated;
    teams.querySelector("option").textContent = describeSingle();
    showRules();
  };
  const moderation = createCheckOption(
    "Mit Moderation: große Schrift, Auflösung auf Knopfdruck",
    quizState.isModerated,
    (isChecked) => {
      quizState.isModerated = isChecked;
      update();
      announceRules();
    }
  );

  update();

  rules.setAttribute("aria-labelledby", "quizRulesTitle");

  return createElement(
    "div",
    "",
    createElement("div", "quiz-options", teams, moderation, timing),
    rules
  );
}

function showStart(isFirst = false) {
  const heading = createElement("h2", "", "Was möchtest du spielen?");
  const modes = createElement(
    "ul",
    "quiz-modes",
    ...QUIZ_MODES.map(([mode, name, text]) => {
      const button = createQuizButton(
        createPreview(mode, quizState.data.map),
        () => startRound(mode)
      );
      const title = createElement("strong", "", name);

      if (QUIZ_ICONS[mode]) {
        const icon = createQuizIcon(mode);

        icon.setAttribute("aria-hidden", "true");
        title.prepend(icon);
      }

      button.append(
        createElement("span", "quiz-mode-text", title, " ", text)
      );

      return createElement("li", "", button);
    })
  );

  const options = createOptions();

  document.getElementById("quiz").classList.remove("is-large");
  modes.setAttribute("role", "list");

  if (isFirst) {
    document.getElementById("quiz").replaceChildren(heading, options, modes);
  } else {
    showQuiz(heading, options, modes);
  }
}

async function initQuiz() {
  try {
    const [investments, places, facilities, timeline, { views }] =
      await Promise.all(
        [
          "investments",
          "project-places",
          "facilities",
          "quiz-timeline",
          "project-map"
        ].map((name) => loadJson(`data/${name}.json`))
      );
    const [city, oldTown] = views;
    const { sites, years } = groupProjects(investments, places);

    quizState.data = {
      timeline,
      estimate: createEstimates(facilities, sites, years),
      location: createLocations(sites, years, city),
      map: { city, oldTown }
    };
    showStart(true);
    document.getElementById("quizContent").hidden = false;
  } catch (error) {
    console.error("Quiz konnte nicht geladen werden:", error);
    document.getElementById("quizError").hidden = false;
  }
}

initQuiz();
