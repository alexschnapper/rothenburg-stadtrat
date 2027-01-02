/*
 * Quiz mit Moderation: große Schrift, kein Countdown, Auflösung auf Knopfdruck.
 * Der Saal antwortet mit Buchstaben, danach kreuzt die Moderation an, welche
 * Teams richtig lagen. Ablauf und gemeinsame Teile stehen in quiz.js.
 */
const QUIZ_LETTERS = "ABCD";

// "entries" mit Buchstabe und Text, nach der Auflösung mit "isCorrect"
function createLetterList(entries) {
  const list = createElement(
    "ul",
    "quiz-letters",
    ...entries.map(({ letter, content, isCorrect }) =>
      createElement(
        "li",
        isCorrect ? "is-correct" : "",
        createElement("strong", "quiz-letter", letter),
        " ",
        createElement("span", "", ...content),
        isCorrect ? createElement("strong", "quiz-letter-note", "✓ richtig") : ""
      )
    )
  );

  list.setAttribute("role", "list");

  return list;
}

// Drei Antworten zur Wahl, eine davon ist richtig.
const createLetterChoices = (texts, correct, isSolved) =>
  createLetterList(
    texts.map((text, index) => ({
      letter: QUIZ_LETTERS[index],
      content: [text],
      isCorrect: isSolved && index === correct
    }))
  );

const createSourceLine = ({ source, href }) =>
  createElement("p", "", "Quelle: ", createSourceLink(source, href));

/*
 * Je Spiel die richtige Antwort in einem Satz und der Inhalt vor und nach der
 * Auflösung
 */
const MODERATED_VIEWS = {
  timeline: {
    describe: ({ items, answer }) =>
      `Richtige Reihenfolge: ${answer
        .map((item) => QUIZ_LETTERS[items.indexOf(item)])
        .join(", ")}`,
    create: ({ items, answer }, isSolved) => [
      isSolved
        ? ""
        : createElement("p", "quiz-hint", "In welcher Reihenfolge? Älteste zuerst."),
      createLetterList(
        (isSolved ? answer : items).map((item) => ({
          letter: QUIZ_LETTERS[items.indexOf(item)],
          content: isSolved
            ? [
                createElement(
                  "strong",
                  "",
                  formatBudgetDate(item.meeting.slice(0, 10))
                ),
                " ",
                createItemLink(item)
              ]
            : [item.title]
        }))
      )
    ]
  },
  estimate: {
    describe: ({ correct, amount }) =>
      `Richtig ist ${QUIZ_LETTERS[correct]}: genau ${formatEuro(amount)}`,
    create: (question, isSolved) => [
      createElement(
        "p",
        "quiz-hint",
        `Zum Vergleich: ${question.comparison.name}, ${formatEuro(question.comparison.amount)}`
      ),
      createLetterChoices(
        question.choices.map((amount) => `rund ${formatEuro(amount)}`),
        question.correct,
        isSolved
      ),
      isSolved ? createSourceLine(question) : ""
    ]
  },
  location: {
    describe: (question) =>
      `Richtig ist ${QUIZ_LETTERS[findLocation(question)]}: ${question.location}`,
    create: (question, isSolved) => {
      const correct = findLocation(question);

      return [
        createQuizMap(
          "Karte von Rothenburg ob der Tauber mit den Punkten A, B und C, " +
            "Norden ist oben. Die Lagen stehen auch in der Liste.",
          question.choices.map((place, index) =>
            createMapMark(
              place,
              isSolved && index === correct ? "is-option is-target" : "is-option",
              createSvgElement("text", { y: 13 }, QUIZ_LETTERS[index])
            )
          )
        ).figure,
        createLetterChoices(
          question.choices.map(({ location }) => location),
          correct,
          isSolved
        ),
        isSolved
          ? createSourceLine({ source: "Karte der Vorhaben", href: question.href })
          : ""
      ];
    }
  }
};

const findLocation = ({ name, choices }) =>
  choices.findIndex((place) => place.name === name);

// Ankreuzfelder für die Teams, "read" gibt je Team 1 oder 0 zurück.
function createAward() {
  const totals = groupByTeam(quizState.points, quizState.teams).map(sumPoints);
  const boxes = totals.map(() => {
    const box = createElement("input");

    box.type = "checkbox";

    return box;
  });

  return {
    area: createElement(
      "fieldset",
      "quiz-award",
      createElement("legend", "", "Wer lag richtig? Je Team ein Punkt"),
      ...boxes.map((box, index) =>
        createElement(
          "label",
          "",
          box,
          createElement(
            "span",
            "",
            `Team ${index + 1} `,
            createElement("small", "", `bisher ${totals[index]}`)
          )
        )
      )
    ),
    read: () => boxes.map(({ checked }) => Number(checked))
  };
}

function showModeratedQuestion() {
  const { index, questions } = quizState;
  const question = questions[index];
  const { describe, create } = MODERATED_VIEWS[question.type];
  const isLast = index + 1 === questions.length;
  const area = createElement(
    "div",
    question.type === "location" ? "has-map" : ""
  );
  const solve = () => {
    const answer = createElement("p", "quiz-verdict", describe(question));
    const award = isTeamRound() ? createAward() : null;
    const next = createQuizButton(
      isLast ? "Ergebnis ansehen" : "Nächste Frage",
      () => {
        quizState.points.push(...(award?.read() ?? []));
        quizState.index += 1;
        (isLast ? showResult : showModeratedQuestion)();
      }
    );

    answer.tabIndex = -1;
    area.replaceChildren(
      answer,
      ...create(question, true),
      award?.area ?? "",
      createElement("div", "quiz-actions", next)
    );
    answer.focus({ preventScroll: true });
    revealQuiz();
  };

  // Die Antworten sind keine Knöpfe, das muss dabeistehen.
  area.append(
    ...create(question, false),
    createElement(
      "p",
      "quiz-hint quiz-call",
      `Sagt den Buchstaben laut oder schreibt ihn auf. ${
        isTeamRound() ? "Punkte gibt es nach der Auflösung." : "Danach kommt die Auflösung."
      }`
    ),
    createElement(
      "div",
      "quiz-actions",
      createQuizButton("Auflösung zeigen", solve)
    )
  );
  showQuiz(
    createElement(
      "h2",
      "",
      createElement("small", "", `Frage ${index + 1} von ${questions.length}`),
      " ",
      QUESTION_VIEWS[question.type].getTitle(question)
    ),
    area
  );
}

// "Team 1 und 3 lagen richtig.", ohne Teams leer
function describeAward(index) {
  const { points, teams } = quizState;
  const right = points
    .slice(index * teams, (index + 1) * teams)
    .flatMap((value, team) => (value > 0 ? [team + 1] : []));

  if (!isTeamRound()) {
    return "";
  }

  return right.length === 0
    ? "Kein Team lag richtig."
    : `Team ${joinTeams(right)} ${right.length === 1 ? "lag" : "lagen"} richtig.`;
}
