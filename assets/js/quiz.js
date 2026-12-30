/*
 * Quiz: Ablauf und Darstellung, die Fragen kommen aus quiz-questions.js.
 * Gespeichert wird nichts.
 */
const QUIZ_MODES = [
  ["mixed", "Gemischt", "Zeitstrahl und Schätzen im Wechsel"],
  ["timeline", "Zeitstrahl", "Echte Tagesordnungspunkte nach Datum ordnen"],
  ["estimate", "Schätzrunde", "Beträge aus dem Haushalt schätzen"]
];
const CHEER_DURATION = 2600;
const QUIZ_SECONDS = 60;
// Ab hier wird die Restzeit hervorgehoben und einmal angesagt.
const QUIZ_WARNING = 10;
const QUIZ_COMFORT = "Nichts ist verloren: Du hast an Wissen gewonnen.";

const quizState = {
  data: null,
  mode: "mixed",
  isTimed: true,
  questions: [],
  index: 0,
  points: []
};
let cheerTimer = 0;
let countdownTimer = 0;

const sumPoints = () =>
  quizState.points.reduce((sum, points) => sum + points, 0);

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
    bar.style.setProperty("--rest", seconds / QUIZ_SECONDS);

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

function finishQuestion(points, text, solution) {
  const { index, questions } = quizState;
  const isLast = index + 1 === questions.length;
  const next = createQuizButton(
    isLast ? "Ergebnis ansehen" : "Nächste Frage",
    () => {
      quizState.index += 1;
      (isLast ? showResult : showQuestion)();
    }
  );

  stopCountdown();
  quizState.points.push(points);
  document.getElementById("quizAnswer").replaceChildren(
    createElement("p", "quiz-verdict", text),
    points === 0 ? createElement("p", "quiz-comfort", QUIZ_COMFORT) : "",
    solution,
    createElement("div", "quiz-actions", next)
  );
  setQuizStatus(points === 0 ? `${text} ${QUIZ_COMFORT}` : text);
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: "nearest" });

  if (points === QUIZ_POINTS) {
    showCheer();
  }
}

const describePoints = (points) =>
  `${points} von ${QUIZ_POINTS} Punkten.`;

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
            : `bei dir auf Platz ${place}`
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
    guess === null ? null : createBar("Deine Antwort", guess, "is-guess")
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

/* Ablauf */

function showQuestion() {
  const { index, questions } = quizState;
  const question = questions[index];
  const isTimeline = question.type === "timeline";
  const solution = createElement("div");
  const { area, finish } = isTimeline
    ? createTimelineAnswer(question)
    : createEstimateAnswer(question);

  solution.id = "quizAnswer";
  showQuiz(
    createElement(
      "h2",
      "",
      createElement(
        "small",
        "",
        `Frage ${index + 1} von ${questions.length}` +
          (index > 0 ? `, bisher ${sumPoints()} von ${index * QUIZ_POINTS} Punkten` : "")
      ),
      " ",
      isTimeline
        ? "Was stand zuerst auf der Tagesordnung?"
        : `${question.name}: ${question.text}`
    ),
    area,
    solution
  );

  if (quizState.isTimed) {
    area.before(createCountdown(() => finish(true)));
    revealQuiz();
  }
}

function showResult() {
  const { questions, points } = quizState;

  showQuiz(
    createElement(
      "h2",
      "",
      `${sumPoints()} von ${questions.length * QUIZ_POINTS} Punkten`
    ),
    ...(sumPoints() === 0
      ? [createElement("p", "quiz-comfort", QUIZ_COMFORT)]
      : []),
    createElement("p", "", "Zum Nachlesen:"),
    createElement(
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
                `: ${formatEuro(question.amount)}`
              ]),
          createElement("small", "", describePoints(points[index]))
        )
      )
    ),
    createElement(
      "div",
      "quiz-actions",
      createQuizButton("Neue Runde", () => startRound(quizState.mode)),
      createQuizButton("Anderes Spiel wählen", () => showStart())
    ),
    createShareArea(
      sumPoints(),
      points,
      QUIZ_MODES.find(([mode]) => mode === quizState.mode)[1]
    )
  );
}

function startRound(mode) {
  Object.assign(quizState, {
    mode,
    questions: createRound(mode, quizState.data),
    index: 0,
    points: []
  });
  showQuestion();
}

function showStart(isFirst = false) {
  const heading = createElement("h2", "", "Was möchtest du spielen?");
  const modes = createElement(
    "ul",
    "quiz-modes",
    ...QUIZ_MODES.map(([mode, name, text]) => {
      const button = createQuizButton(
        createElement("strong", "", name),
        () => startRound(mode)
      );

      button.append(" ", createElement("span", "", text));

      return createElement("li", "", button);
    })
  );

  const checkbox = createElement("input");
  const timing = createElement(
    "label",
    "quiz-timing",
    checkbox,
    ` Mit Countdown, ${QUIZ_SECONDS} Sekunden je Frage`
  );

  checkbox.type = "checkbox";
  checkbox.checked = quizState.isTimed;
  checkbox.addEventListener("change", () => {
    quizState.isTimed = checkbox.checked;
  });
  modes.setAttribute("role", "list");

  if (isFirst) {
    document.getElementById("quiz").replaceChildren(heading, timing, modes);
  } else {
    showQuiz(heading, timing, modes);
  }
}

async function initQuiz() {
  try {
    const [investments, places, facilities, timeline] = await Promise.all(
      ["investments", "project-places", "facilities", "quiz-timeline"].map(
        (name) => loadJson(`data/${name}.json`)
      )
    );
    const { sites, years } = groupProjects(investments, places);

    quizState.data = {
      timeline,
      estimates: createEstimates(facilities, sites, years)
    };
    showStart(true);
    document.getElementById("quizContent").hidden = false;
  } catch (error) {
    console.error("Quiz konnte nicht geladen werden:", error);
    document.getElementById("quizError").hidden = false;
  }
}

initQuiz();
