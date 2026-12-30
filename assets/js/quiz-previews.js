/*
 * Piktogramme und kleine Vorschauen der Spiele für die Auswahl im Quiz. Die
 * Piktogramme (100 mal 100 Punkte, nur Linien) hat Claude Opus 5.6 von
 * Anthropic erzeugt. Sie stehen unter
 * CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/deed.de
 */
const QUIZ_ICONS = {
  location:
    "M50 90C33 68 22 55 22 40a28 28 0 0 1 56 0c0 15-11 28-28 50z" +
    "M50 50a10 10 0 1 0 0-20 10 10 0 0 0 0 20z",
  timeline:
    "M24 32v10M24 58v10M24 32a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" +
    "M24 58a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM24 84a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" +
    "M48 24h38M48 50h28M48 76h38",
  estimate:
    "M50 88a38 38 0 1 0 0-76 38 38 0 0 0 0 76z" +
    "M65 36a19 19 0 1 0 0 28M32 45h22M32 55h22"
};
// Ausschnitt der Karte rund um die Altstadt
const PREVIEW_VIEW = "150 170 640 440";
const PREVIEW_AMOUNTS = ["26.000 €", "53.000 €", "110.000 €"];

const createQuizIcon = (type) =>
  createSvgElement(
    "svg",
    { class: "quiz-icon", viewBox: "0 0 100 100" },
    createSvgElement("path", { d: QUIZ_ICONS[type] })
  );

const createPreviewSvg = (...content) =>
  createSvgElement("svg", { viewBox: "0 0 160 110" }, ...content);

// Drei Zeilen für die drei Reihen der Vorschau
const createPreviewRows = (createRow) =>
  [0, 1, 2].flatMap((index) => [
    createSvgElement("rect", {
      class: "quiz-preview-box",
      x: 10,
      y: 9 + index * 32,
      width: 140,
      height: 27,
      rx: 7
    }),
    ...createRow(index, 22.5 + index * 32)
  ]);

const PREVIEWS = {
  location: ({ city, oldTown }) =>
    createSvgElement(
      "svg",
      {
        class: "project-map",
        viewBox: PREVIEW_VIEW,
        preserveAspectRatio: "xMidYMid slice"
      },
      createBaseMap(city, oldTown),
      createSvgElement(
        "g",
        { class: "quiz-preview-target", transform: "translate(560 330)" },
        createSvgElement("circle", { r: 36 }),
        createSvgElement("path", { d: "M-58 0H58M0-58V58" })
      )
    ),
  timeline: () =>
    createPreviewSvg(
      ...createPreviewRows((index, y) => [
        createSvgElement("circle", { class: "quiz-preview-dot", cx: 25, cy: y, r: 7 }),
        createSvgElement("path", {
          class: "quiz-preview-line",
          d: `M41 ${y}h${[58, 44, 52][index]}`
        }),
        createSvgElement("path", {
          class: "quiz-preview-arrow",
          d: `M115 ${y + 3}l5-6 5 6M131 ${y - 3}l5 6 5-6`
        })
      ])
    ),
  estimate: () =>
    createPreviewSvg(
      ...createPreviewRows((index, y) => [
        createSvgElement("text", { x: 80, y: y + 5 }, PREVIEW_AMOUNTS[index])
      ])
    ),
  mixed: () =>
    createElement(
      "span",
      "quiz-preview-icons",
      ...Object.keys(QUIZ_ICONS).map(createQuizIcon)
    )
};

// Nur Schmuck: Name und Beschreibung des Spiels stehen daneben.
function createPreview(mode, map) {
  const preview = createElement(
    "span",
    `quiz-preview is-${mode}`,
    PREVIEWS[mode](map)
  );

  preview.setAttribute("aria-hidden", "true");

  return preview;
}
