/*
 * Gemeinsame Funktionen aller Seiten: Elemente erzeugen, Daten laden, Texte
 * einsetzen und Buildinformationen in der Fußzeile. Wird vor den anderen Skripten geladen.
 */
const SITE_ROOT = new URL(
  "../../",
  /** @type {HTMLScriptElement} */ (document.currentScript).src
);

let uiTexts = null;

// Fragt immer nach, ob es neuere Daten gibt, statt alte aus dem Cache zu nehmen.
const fetchData = (path) =>
  fetch(new URL(path, SITE_ROOT), { cache: "no-cache" });

/*
 * Erzeugt ein Element mit Klasse und Inhalt. Inhalte sind Texte oder Elemente;
 * fehlende (undefined, null, "") entfallen.
 */
/**
 * @template {keyof HTMLElementTagNameMap} Name
 * @param {Name} name
 * @param {string} [className]
 * @param {...any} children
 * @returns {HTMLElementTagNameMap[Name]}
 */
function createElement(name, className, ...children) {
  const element = document.createElement(name);

  if (className) {
    element.className = className;
  }

  element.append(
    ...children.filter((child) => child !== null && child !== undefined && child !== "")
  );

  return element;
}

function createSvgElement(name, attributes = {}, ...children) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);

  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, value);
  }

  element.append(...children);

  return element;
}

/*
 * Hinweis beim Laden, am unteren Rand und damit ohne Verschieben der Seite. Er
 * erscheint erst nach einer halben Sekunde, damit er bei schnellem Netz nicht
 * aufblitzt. Der Text steht hier, weil ui-texts.json selbst noch lädt.
 */
const LOADING_DELAY_MS = 500;
// Folgt gleich der nächste Abruf, bleibt der Hinweis stehen.
const LOADING_END_MS = 100;
const loadingNotice = createElement("p", "loading-notice");
let pendingLoads = 0;
let loadingTimer = null;

// Der leere Bereich ist von Anfang an da, sonst lesen ihn Screenreader nicht vor.
loadingNotice.setAttribute("role", "status");
document.querySelector("main").append(loadingNotice);

function updateLoadingNotice() {
  const text = pendingLoads > 0 ? "Daten werden geladen …" : "";

  clearTimeout(loadingTimer);

  if (loadingNotice.textContent !== text) {
    loadingTimer = setTimeout(
      () => { loadingNotice.textContent = text; },
      text ? LOADING_DELAY_MS : LOADING_END_MS
    );
  }
}

async function withLoadingNotice(load) {
  pendingLoads += 1;

  // Weitere Abrufe verlängern die Wartezeit bis zum Hinweis nicht.
  if (pendingLoads === 1) {
    updateLoadingNotice();
  }

  try {
    return await load();
  } finally {
    pendingLoads -= 1;

    if (pendingLoads === 0) {
      updateLoadingNotice();
    }
  }
}

const loadJson = (path) => withLoadingNotice(() => readJson(path));
const loadOptionalJson = (path) =>
  withLoadingNotice(() => readOptionalJson(path));

// Ohne Bewegung, wenn das im System so eingestellt ist.
const scrollBehavior = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

async function readJson(path) {
  const response = await fetchData(path);

  if (!response.ok) {
    throw new Error(`${path} konnte nicht geladen werden.`);
  }

  return response.json();
}

/*
 * Liefert null, wenn die Datei fehlt oder nicht lesbar ist. Ohne Hinweis beim
 * Laden, für Abrufe mit eigenem Hinweis und Nebensächliches.
 */
async function readOptionalJson(path) {
  try {
    const response = await fetchData(path);

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`${path} konnte nicht geladen werden.`);
    }

    return await response.json();
  } catch (error) {
    console.warn(error);

    return null;
  }
}

function valueAtPath(source, path) {
  return path
    .split(".")
    .reduce((current, segment) => current?.[segment], source);
}

function uiText(path, fallback = "") {
  const value = valueAtPath(uiTexts, path);

  return typeof value === "string" && value.trim() ? value : fallback;
}

function applyUiTexts(texts) {
  uiTexts = texts;

  /** @type {[string, (element: any, text: string) => void][]} */
  const targets = [
    ["data-ui-text", (element, text) => { element.textContent = text; }],
    ["data-ui-aria-label", (element, text) => element.setAttribute("aria-label", text)],
    ["data-ui-placeholder", (element, text) => { element.placeholder = text; }],
    ["data-ui-content", (element, text) => { element.content = text; }]
  ];

  for (const [attribute, apply] of targets) {
    for (const element of document.querySelectorAll(`[${attribute}]`)) {
      const text = uiText(element.getAttribute(attribute));

      if (text) {
        apply(element, text);
      }
    }
  }
}

async function showBuildInformation() {
  const buildInfo = await readOptionalJson("data/build-info.json");
  const version = document.getElementById("appVersion").textContent;

  if (
    !buildInfo ||
    `v${buildInfo.version}` !== version ||
    !/^\d+$/.test(buildInfo.buildNumber) ||
    !/^\d{2}\.\d{2}\.\d{4}$/.test(buildInfo.buildDate)
  ) {
    return;
  }

  document.getElementById("appBuildNumber").textContent = buildInfo.buildNumber;
  document.getElementById("appBuildDate").textContent = buildInfo.buildDate;
  document.getElementById("buildDetails").hidden = false;
  document.getElementById("localBuildHint").hidden = true;
}

showBuildInformation();
