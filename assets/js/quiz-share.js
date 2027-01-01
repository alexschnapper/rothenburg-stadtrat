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
// Kurze Adresse, leitet auf quiz.html dieser Website weiter (nicht in diesem Repo).
const QUIZ_URL = "https://quiz.rothenburg.digital/";
/*
 * QR-Code für QUIZ_URL: Version 3, Fehlerkorrektur M, eine Zeile je Reihe. Eine
 * neue Adresse braucht einen neuen Code, zum Beispiel aus CIQRCodeGenerator von
 * macOS. Danach das fertige Bild mit einem Smartphone prüfen.
 */
const QUIZ_CODE = [
  "11111110010011001011001111111",
  "10000010111100111011001000001",
  "10111010011101101001101011101",
  "10111010011011110001101011101",
  "10111010111010100111001011101",
  "10000010011101000011101000001",
  "11111110101010101010101111111",
  "00000000010101101101100000000",
  "10101010011110110100000010010",
  "00000101101000110100111101001",
  "00010110100101000000110000111",
  "01100001000110010100011110010",
  "11011010111100001100111101011",
  "11010000011111011000101001001",
  "00010110101110111010101111011",
  "10100100101001101110111111010",
  "01100110101000111101111001011",
  "00010001001000110100111001101",
  "10100110101001000100010110011",
  "01010001011000001111101001010",
  "10011111101000011100111110000",
  "00000000110101000001100010111",
  "11111110011010101011101011011",
  "10000010000111111110100011010",
  "10111010110010111100111110001",
  "10111010011001101111000010111",
  "10111010101101100000010111001",
  "10000010010000010101100000010",
  "11111110111101101101101011011"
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

/*
 * Inhalt von Bild und Text: "title" steht groß oben, "boxes" sind die Kästen
 * darunter. Die Zahl steht immer dabei, die Farbe ist nur Zugabe.
 */
function createSoloShare(questionPoints, game) {
  const points = sumPoints(questionPoints);
  const maximum = questionPoints.length * QUIZ_POINTS;
  const score = `${points} von ${maximum} Punkten`;

  return {
    title: String(points),
    titleSize: 230,
    subtitle: `von ${maximum} Punkten`,
    boxes: questionPoints.map((value) => ({
      value,
      isFull: value === QUIZ_POINTS
    })),
    caption: `„${game}“, Punkte je Frage`,
    isCheer: points / maximum >= SHARE_CHEER,
    description: score,
    message: `Ich habe ${score} im Quiz zu Rothenburg ob der Tauber. Spiel mit: ${QUIZ_URL}`
  };
}

function createTeamShare(totals, game) {
  const winners = findWinners(totals);
  const best = Math.max(...totals);
  const maximum = TEAM_LENGTH * QUIZ_POINTS;
  const isDraw = winners.length === totals.length;
  const description = describeWinners(totals);

  return {
    title: isDraw
      ? "Unentschieden"
      : winners.length > 1 ? "Gleichstand" : `Team ${winners[0]} gewinnt`,
    titleSize: 120,
    subtitle: `mit ${winners.length > 1 ? "je " : ""}${best} von ${maximum} Punkten`,
    boxes: totals.map((value, index) => ({
      value,
      label: `Team ${index + 1}`,
      isFull: !isDraw && value === best
    })),
    caption: `„${game}“, Punkte je Team`,
    isCheer: best / maximum >= SHARE_CHEER,
    description,
    message: `${description}. So ging unser Quiz zu Rothenburg ob der Tauber aus. Spielt mit: ${QUIZ_URL}`
  };
}

function createShareImage(share) {
  const canvas = createElement("canvas", "quiz-share-image");
  const context = canvas.getContext("2d");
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
  write(share.title, middle, share.boxes[0].label ? 420 : 480, share.titleSize, "#24211e", 800);
  write(share.subtitle, middle, share.boxes[0].label ? 495 : 550, 52, "#24211e");

  const size = 88;
  const gap = share.boxes[0].label ? 60 : 20;
  const start = middle - (share.boxes.length * (size + gap) - gap) / 2;

  share.boxes.forEach(({ value, label, isFull }, index) => {
    const x = start + index * (size + gap);

    if (label) {
      write(label, x + size / 2, 570, 32, "#24211e");
    }

    box(
      x, 586, size, size, 20,
      isFull ? "#9c653d" : value > 0 ? "#f0e2d3" : "#ffffff",
      "#9c653d"
    );
    write(String(value), x + size / 2, 647, 48, isFull ? "#ffffff" : "#24211e");
  });
  write(share.caption, middle, 720, 32, "#5f5b55", 400);

  if (share.isCheer) {
    box(middle - 270, 752, 540, 84, 42, "#ffe9a8", "#24211e");
    write("Es lebe Rothenburg!", middle, 809, 46, "#24211e", 800);
  }

  // Der weiße Rand um den Code muss mindestens vier Module breit bleiben.
  box(70, 872, 940, 380, 32, "#ffffff", "#ded7ca");
  drawQuizCode(context, 134, 931, 261);
  context.textAlign = "left";
  write("Und wie gut", 480, 970, 58, "#24211e", 800);
  write("kennst du dich aus?", 480, 1036, 50, "#24211e", 800);
  write("Code scannen und mitspielen", 480, 1104, 34, "#5f5b55", 400);
  write("quiz.rothenburg.digital", 480, 1172, 42, "#004a9f");
  context.textAlign = "center";
  write(
    "Freiwilliges Projekt, kein offizielles Angebot der Stadt",
    middle, 1300, 28, "#5f5b55", 400
  );

  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    `Bild zum Teilen: ${share.description}, mit QR-Code zum Quiz`
  );

  return canvas;
}

// "quiz.rothenburg.digital-2026-12-30-1542.png", Datum und Uhrzeit des Geräts
function shareFileName(date) {
  const pad = (value) => String(value).padStart(2, "0");
  const day = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join("-");

  return `quiz.rothenburg.digital-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.png`;
}

function createShareArea(share) {
  const canvas = createShareImage(share);
  const { message } = share;
  const area = createElement("section", "quiz-share");
  const heading = createElement("h3", "", "Ergebnis teilen");
  const actions = createElement("div", "quiz-actions");
  const status = createElement("p", "quiz-share-status");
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
