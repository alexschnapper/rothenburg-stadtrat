/*
 * Bild mit dem Ergebnis des Quiz zum Weitergeben. Es entsteht im Browser und
 * wird nirgends hochgeladen.
 */
const SHARE_WIDTH = 1080;
const SHARE_HEIGHT = 1350;
const SHARE_FONT = 'Inter, "Helvetica Neue", Arial, sans-serif';
// Ab zwei Dritteln der Punkte steht der Ausruf im Bild.
const SHARE_CHEER = 2 / 3;
// Dasselbe Zeichen wie in assets/images/icon-quiz.svg
const QUIZ_ICON =
  "M18 12h64a8 8 0 0 1 8 8v44a8 8 0 0 1-8 8H52L32 90V72H18a8 8 0 0 1-8-8V20" +
  "a8 8 0 0 1 8-8zM38 34c0-7 5-11 12-11s12 4 12 11c0 8-12 8-12 16M50 60.5v.1";
const QUIZ_URL =
  "https://alexschnapper.github.io/rothenburg-stadtrat/quiz.html";
/*
 * QR-Code für QUIZ_URL: Version 4, Fehlerkorrektur M, eine Zeile je Reihe. Eine
 * neue Adresse braucht einen neuen Code, zum Beispiel aus CIQRCodeGenerator von
 * macOS. Danach das fertige Bild mit einem Smartphone prüfen.
 */
const QUIZ_CODE = [
  "111111100000010010110101001111111",
  "100000100110001100100110001000001",
  "101110101110100010010101101011101",
  "101110101111000001001010001011101",
  "101110101100010011011101001011101",
  "100000101010100111001000001000001",
  "111111101010101010101010101111111",
  "000000001111001110111111100000000",
  "101111100111011001011010001111100",
  "000011001110110000111101001101101",
  "101001100001011100001100100010110",
  "011000001010010000001110101011101",
  "110111101101001101000011010111000",
  "000001011110010010110001011001011",
  "100100110000001101000100011111010",
  "001001000011010110001100011011100",
  "100000101101111101000011010111001",
  "110100001100001011111101001101111",
  "110000110001000110100110010110110",
  "100011011100010110000100010111111",
  "110111101111000111001010110111011",
  "110011001111011011011011111001101",
  "101100111101010100101010000000110",
  "100100011110011100000101010001110",
  "100111110110100011001010111110011",
  "000000001100110011011100100010101",
  "111111100110100101100111101010100",
  "100000101100000100100101100011111",
  "101110101110011001100010111111011",
  "101110101111110010111110110010011",
  "101110101001100100000101001100100",
  "100000100010011010110110000011100",
  "111111101111100001001011101100010"
];

function drawQuizCode(context, left, top, size) {
  const step = size / QUIZ_CODE.length;

  context.fillStyle = "#000000";
  QUIZ_CODE.forEach((row, y) =>
    [...row].forEach((module, x) => {
      if (module === "1") {
        context.fillRect(left + x * step, top + y * step, step, step);
      }
    })
  );
}

function drawQuizIcon(context, left, top, size) {
  context.save();
  context.translate(left, top);
  context.scale(size / 100, size / 100);
  context.lineWidth = 7;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#9c653d";
  context.stroke(new Path2D(QUIZ_ICON));
  context.restore();
}

function createShareImage(points, questionPoints, game) {
  const canvas = createElement("canvas", "quiz-share-image");
  const context = canvas.getContext("2d");
  const maximum = questionPoints.length * QUIZ_POINTS;
  const middle = SHARE_WIDTH / 2;
  const write = (text, x, y, size, color, weight = 700) => {
    context.font = `${weight} ${size}px ${SHARE_FONT}`;
    context.fillStyle = color;
    context.fillText(text, x, y);
  };
  const box = (x, y, width, height, radius, fill, stroke) => {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fillStyle = fill;
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = stroke;
    context.stroke();
  };

  canvas.width = SHARE_WIDTH;
  canvas.height = SHARE_HEIGHT;

  const background = context.createLinearGradient(0, 0, 700, 700);

  background.addColorStop(0, "#f0e2d3");
  background.addColorStop(1, "#f5f1e9");
  context.fillStyle = background;
  context.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);
  context.fillStyle = "#9c653d";
  context.fillRect(0, SHARE_HEIGHT - 20, SHARE_WIDTH, 20);

  context.textAlign = "center";
  drawQuizIcon(context, middle - 52, 36, 104);
  write("Quiz zu Stadtrat und Haushalt", middle, 190, 42, "#7c5a1a");
  write("Rothenburg ob der Tauber", middle, 260, 64, "#24211e", 800);
  write(String(points), middle, 480, 230, "#24211e", 800);
  write(`von ${maximum} Punkten`, middle, 550, 52, "#24211e");

  // Punkte je Frage, die Zahl steht immer dabei
  const size = 88;
  const gap = 20;
  const start =
    middle - (questionPoints.length * (size + gap) - gap) / 2;

  questionPoints.forEach((value, index) => {
    const isFull = value === QUIZ_POINTS;
    const x = start + index * (size + gap);

    box(
      x, 586, size, size, 20,
      isFull ? "#9c653d" : value > 0 ? "#f0e2d3" : "#ffffff",
      "#9c653d"
    );
    write(String(value), x + size / 2, 647, 48, isFull ? "#ffffff" : "#24211e");
  });
  write(`${game}, Punkte je Frage`, middle, 720, 32, "#5f5b55", 400);

  if (points / maximum >= SHARE_CHEER) {
    box(middle - 270, 752, 540, 84, 42, "#ffe9a8", "#24211e");
    write("Es lebe Rothenburg!", middle, 809, 46, "#24211e", 800);
  }

  // Der weiße Rand um den Code muss mindestens vier Module breit bleiben.
  box(70, 872, 940, 380, 32, "#ffffff", "#ded7ca");
  drawQuizCode(context, 134, 930, 264);
  context.textAlign = "left";
  write("Und wie gut", 480, 970, 58, "#24211e", 800);
  write("kennst du dich aus?", 480, 1036, 50, "#24211e", 800);
  write("Code scannen und mitspielen", 480, 1104, 34, "#5f5b55", 400);
  write("alexschnapper.github.io/", 480, 1160, 32, "#004a9f");
  write("rothenburg-stadtrat/quiz.html", 480, 1202, 32, "#004a9f");
  context.textAlign = "center";
  write(
    "Freiwilliges Projekt, kein offizielles Angebot der Stadt",
    middle, 1300, 28, "#5f5b55", 400
  );

  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    `Bild zum Teilen: ${points} von ${maximum} Punkten, mit QR-Code zum Quiz`
  );

  return canvas;
}

// "rothenburg-quiz-2026-12-30-1542.png", Datum und Uhrzeit des Geräts
function shareFileName(date) {
  const pad = (value) => String(value).padStart(2, "0");
  const day = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join("-");

  return `rothenburg-quiz-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.png`;
}

function createShareArea(points, questionPoints, game) {
  const canvas = createShareImage(points, questionPoints, game);
  const area = createElement("section", "quiz-share");
  const heading = createElement("h3", "", "Ergebnis teilen");
  const actions = createElement("div", "quiz-actions");
  const status = createElement("p", "quiz-share-status");
  const message =
    `Ich habe ${points} von ${questionPoints.length * QUIZ_POINTS} Punkten im Quiz ` +
    `zu Rothenburg ob der Tauber. Spiel mit: ${QUIZ_URL}`;
  const text = createElement("p", "quiz-share-text", message);
  const copyText = async () => {
    status.textContent = "";

    try {
      await navigator.clipboard.writeText(message);
      status.textContent = "Text kopiert.";
    } catch {
      getSelection().selectAllChildren(text);
      status.textContent =
        "Kopieren hat nicht geklappt. Der Text ist markiert, du kannst ihn selbst kopieren.";
    }
  };

  status.setAttribute("role", "status");
  heading.id = "quizShareTitle";
  area.setAttribute("aria-labelledby", heading.id);
  area.append(
    createElement(
      "div",
      "",
      heading,
      createElement(
        "p",
        "",
        "Das Bild enthält nur Punkte, Spiel und QR-Code. Es entsteht auf deinem Gerät."
      ),
      text,
      actions,
      status
    ),
    canvas
  );

  actions.append(createQuizButton("Text kopieren", copyText));
  canvas.toBlob((blob) => {
    if (!blob) {
      status.textContent = "Das Bild konnte nicht erstellt werden.";
      return;
    }

    const file = new File([blob], shareFileName(new Date()), { type: blob.type });
    const shared = { files: [file], text: message };

    // Öffnet auf Smartphones die Auswahl mit WhatsApp, Signal und anderen.
    if (navigator.canShare?.(shared)) {
      actions.append(
        createQuizButton("Bild teilen", async () => {
          try {
            await navigator.share(shared);
          } catch (error) {
            if (error.name !== "AbortError") {
              status.textContent =
                "Teilen hat nicht geklappt. Du kannst das Bild herunterladen.";
            }
          }
        })
      );
    }

    actions.append(
      createQuizButton("Bild herunterladen", () => {
        const link = createElement("a");

        link.href = URL.createObjectURL(blob);
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      })
    );
  }, "image/png");

  return area;
}
