/*
 * Quiz zu den geplanten Ausgaben der Stadt. Alle Antworten sind Zahlen, die
 * auch auf der Karte der Vorhaben stehen. Gespeichert wird nichts.
 */
const QUIZ_LENGTH = 5;
// Kleinere Unterschiede wären reines Raten.
const QUIZ_RATIO = 1.4;
const QUIZ_MINIMUM = 10000;

const shuffle = (values) =>
  values
    .map((value) => [Math.random(), value])
    .sort(([first], [second]) => first - second)
    .map(([, value]) => value);

const isDistinct = (first, second) =>
  Math.max(first, second) / Math.min(first, second) >= QUIZ_RATIO;

function askComparison(sites, site) {
  const other = shuffle(sites).find(
    (entry) => entry !== site && isDistinct(entry.total, site.total)
  );
  const [winner] = [site, other].sort(
    (first, second) => second.total - first.total
  );

  return {
    text: "Für welchen Ort ist mehr Geld eingeplant?",
    options: shuffle([site, other]).map((entry) => ({
      label: entry.name,
      isCorrect: entry === winner
    })),
    answer: [site, other]
      .map(({ name, total }) => `${name}: ${formatEuro(total)}`)
      .join(" · ")
  };
}

function askAmount(sites, site) {
  const totals = [site.total];

  for (const { total } of shuffle(sites)) {
    if (totals.length < 3 && totals.every((value) => isDistinct(value, total))) {
      totals.push(total);
    }
  }

  return {
    text: `Wie viel ist hier eingeplant: ${site.name}?`,
    options: totals
      .sort((first, second) => first - second)
      .map((total) => ({
        label: formatEuro(total),
        isCorrect: total === site.total
      })),
    answer: `${site.name}: ${formatEuro(site.total)}`
  };
}

// Nur bei einem klaren Schwerpunkt, sonst null
function askYear(sites, site, years) {
  const [first, second] = [...site.yearly].sort((a, b) => b - a);

  if (second > 0 && !isDistinct(first, second)) {
    return null;
  }

  return {
    text: `In welchem Jahr ist hier am meisten eingeplant: ${site.name}?`,
    options: years.map((year, index) => ({
      label: String(year),
      isCorrect: site.yearly[index] === first
    })),
    answer: years
      .map((year, index) => `${year}: ${formatEuro(site.yearly[index])}`)
      .join(" · ")
  };
}

function createQuestions(sites, years) {
  const candidates = sites.filter(({ total }) => total >= QUIZ_MINIMUM);

  return shuffle(candidates)
    .slice(0, QUIZ_LENGTH)
    .map((site, index) => ({
      site,
      ...((index % 3 === 2 && askYear(candidates, site, years)) ||
        (index % 3 === 1
          ? askAmount(candidates, site)
          : askComparison(candidates, site)))
    }));
}

function createQuizButton(label, onClick) {
  const button = createElement("button", "archive-chip", label);

  button.type = "button";
  button.addEventListener("click", onClick);

  return button;
}

function createMapLink({ id }) {
  const link = createElement("a", "", "Auf der Karte zeigen (neuer Tab)");

  link.href = `vorhabenkarte.html#ort=${encodeURIComponent(id)}`;

  // Im selben Tab ginge die laufende Runde verloren.
  link.target = "_blank";
  link.rel = "noopener";

  return link;
}

function setupQuiz(sites, years) {
  const container = document.getElementById("quiz");
  const status = document.getElementById("quizStatus");
  let questions = [];
  let score = 0;

  // Der Fokus folgt, sonst ginge er mit dem alten Knopf verloren.
  const show = (heading, ...content) => {
    heading.tabIndex = -1;
    status.textContent = "";
    container.replaceChildren(heading, ...content);
    heading.focus({ preventScroll: true });
  };

  const finish = () =>
    show(
      createElement("h2", "", `${score} von ${questions.length} richtig`),
      createElement(
        "p",
        "",
        score === questions.length
          ? "Alles richtig, du kennst die Pläne der Stadt."
          : "Auf der Karte der Vorhaben kannst du alle Beträge nachsehen."
      ),
      createQuizButton("Neue Runde", start)
    );

  const ask = (index) => {
    const { text, options, answer, site } = questions[index];
    const actions = createElement("div", "quiz-actions");
    const buttons = options.map(({ label }) =>
      createQuizButton(label, (event) => {
        const chosen = buttons.indexOf(event.currentTarget);
        const { isCorrect } = options[chosen];

        score += isCorrect ? 1 : 0;
        buttons.forEach((button, position) => {
          button.disabled = true;

          if (options[position].isCorrect) {
            button.classList.add("is-correct");
          } else if (position === chosen) {
            button.classList.add("is-wrong");
          }
        });

        const next = createQuizButton(
          index + 1 < questions.length ? "Nächste Frage" : "Ergebnis ansehen",
          () => (index + 1 < questions.length ? ask(index + 1) : finish())
        );

        status.textContent =
          `${isCorrect ? "Richtig." : "Leider nicht."} ${answer}`;
        actions.append(
          next,
          createMapLink(site)
        );
        next.focus({ preventScroll: true });
      })
    );

    show(
      createElement(
        "h2",
        "",
        createElement("small", "", `Frage ${index + 1} von ${questions.length}`),
        " ",
        text
      ),
      createElement("div", "quiz-options", ...buttons),
      status,
      actions
    );
  };

  const start = () => {
    questions = createQuestions(sites, years);
    score = 0;
    ask(0);
  };

  container.replaceChildren(createQuizButton("Los geht’s", start));
}

async function initQuiz() {
  try {
    const { sites, years } = groupProjects(
      ...(await Promise.all(
        ["investments", "project-places"].map((name) =>
          loadJson(`data/${name}.json`)
        )
      ))
    );

    setupQuiz(sites, years);
    document.getElementById("quizContent").hidden = false;
  } catch (error) {
    console.error("Quiz konnte nicht geladen werden:", error);
    document.getElementById("quizError").hidden = false;
  }
}

initQuiz();
