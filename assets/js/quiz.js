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

const quizState = {
  data: null,
  mode: "mixed",
  questions: [],
  index: 0,
  points: []
};
let cheerTimer = 0;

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
 * Tauscht den Inhalt aus. Der Fokus geht auf die Überschrift, sonst ginge er
 * mit dem alten Knopf verloren.
 */
function showQuiz(heading, ...content) {
  const container = document.getElementById("quiz");

  hideCheer();
  setQuizStatus("");
  heading.tabIndex = -1;
  container.replaceChildren(heading, ...content);
  heading.focus({ preventScroll: true });

  if (container.getBoundingClientRect().top < 0) {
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

  quizState.points.push(points);
  document.getElementById("quizAnswer").replaceChildren(
    createElement("p", "quiz-verdict", text),
    solution,
    createElement("div", "quiz-actions", next)
  );
  setQuizStatus(text);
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
    createQuizButton("Reihenfolge prüfen", () => {
      const points = scoreTimeline(order);

      area.remove();
      finishQuestion(
        points,
        `${points === QUIZ_POINTS ? "Alles richtig." : "Nicht ganz."} ${describePoints(points)}`,
        createTimelineSolution(answer, order)
      );
    })
  );

  return area;
}

/* Schätzrunde */

function createEstimateSolution({ amount, source, href }, guess) {
  const maximum = Math.max(amount, guess);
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
    createBar("Deine Schätzung", guess, "is-guess")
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
  const { amount, comparison } = question;
  const input = createElement("input");
  let isHinted = false;
  const label = createElement("label", "", "Deine Schätzung in Euro");
  const error = createElement("p", "quiz-error");
  const submit = createElement("button", "archive-chip", "Schätzung prüfen");
  const form = createElement(
    "form",
    "quiz-estimate",
    createElement(
      "p",
      "quiz-hint",
      `Zum Vergleich: ${comparison.name}, ${formatEuro(comparison.amount)}`
    ),
    label,
    createElement("div", "quiz-field", input, submit),
    error
  );

  input.id = "quizEstimate";
  input.type = "text";
  // Öffnet auf Smartphones das Zahlenfeld, "pattern" für ältere iPhones.
  input.inputMode = "numeric";
  input.pattern = "[0-9.]*";
  input.enterKeyHint = "done";
  input.autocomplete = "off";
  label.htmlFor = input.id;
  error.id = "quizEstimateError";
  error.setAttribute("role", "alert");
  submit.type = "submit";
  form.noValidate = true;

  // Nur Ziffern, mit Tausenderpunkten. Der Cursor bleibt hinter seiner Ziffer.
  input.addEventListener("input", () => {
    const behind = input.value
      .slice(input.selectionEnd)
      .replace(/\D/g, "").length;

    input.value = formatAmountInput(input.value);

    let position = input.value.length;

    for (let count = 0; count < behind && position > 0; position -= 1) {
      count += input.value[position - 1] === "." ? 0 : 1;
    }

    input.setSelectionRange(position, position);
    error.textContent = "";
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const guess = readAmountInput(input.value);

    if (!guess) {
      error.textContent =
        "Bitte gib einen Betrag in Euro ein, nur Ziffern.";
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", error.id);
      input.focus();
      return;
    }

    const extreme = findExtreme(guess, amount);

    // Einmal je Frage, danach zählt die Schätzung.
    if (extreme && !isHinted) {
      const hint =
        `(${formatEuro(guess)} ist viel zu ` +
        `${extreme === "too-high" ? "hoch" : "niedrig"}, versuche es noch einmal)`;

      isHinted = true;
      document
        .querySelector("#quiz h2")
        .append(" ", createElement("span", "quiz-extreme", hint));
      setQuizStatus(hint);
      input.focus();
      input.select();
      return;
    }

    const points = scoreEstimate(guess, amount);
    const change = Math.abs(guess - amount) / amount;
    const distance =
      guess === amount
        ? "Genau getroffen."
        : change > 1
          ? `Mehr als doppelt so viel wie die ${formatEuro(amount)}.`
          : `${formatNumber(Math.max(change * 100, 1))}\u00a0% ` +
            `${guess > amount ? "zu hoch" : "zu niedrig"}.`;

    document.querySelector(".quiz-extreme")?.remove();
    form.remove();
    finishQuestion(
      points,
      `${distance} ${describePoints(points)}`,
      createEstimateSolution(question, guess)
    );
  });

  return form;
}

/* Ablauf */

function showQuestion() {
  const { index, questions } = quizState;
  const question = questions[index];
  const isTimeline = question.type === "timeline";
  const answer = createElement("div");

  answer.id = "quizAnswer";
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
    isTimeline ? createTimelineAnswer(question) : createEstimateAnswer(question),
    answer
  );
}

function showResult() {
  const { questions, points } = quizState;

  showQuiz(
    createElement(
      "h2",
      "",
      `${sumPoints()} von ${questions.length * QUIZ_POINTS} Punkten`
    ),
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

  modes.setAttribute("role", "list");

  if (isFirst) {
    document.getElementById("quiz").replaceChildren(heading, modes);
  } else {
    showQuiz(heading, modes);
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
