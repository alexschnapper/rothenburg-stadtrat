/*
 * Gemeinsame Funktionen aller Seiten: Daten laden, Texte einsetzen und
 * Buildinformationen in der Fußzeile. Wird vor den anderen Skripten geladen.
 */
const SITE_ROOT = new URL("../../", document.currentScript.src);

let uiTexts = null;

// Fragt immer nach, ob es neuere Daten gibt, statt alte aus dem Cache zu nehmen.
const fetchData = (path) =>
  fetch(new URL(path, SITE_ROOT), { cache: "no-cache" });

async function loadJson(path) {
  const response = await fetchData(path);

  if (!response.ok) {
    throw new Error(`${path} konnte nicht geladen werden.`);
  }

  return response.json();
}

// Liefert null, wenn die Datei fehlt oder nicht lesbar ist.
async function loadOptionalJson(path) {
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

  for (const [attribute, apply] of [
    ["data-ui-text", (element, text) => { element.textContent = text; }],
    ["data-ui-aria-label", (element, text) => element.setAttribute("aria-label", text)],
    ["data-ui-placeholder", (element, text) => { element.placeholder = text; }],
    ["data-ui-content", (element, text) => { element.content = text; }]
  ]) {
    for (const element of document.querySelectorAll(`[${attribute}]`)) {
      const text = uiText(element.getAttribute(attribute));

      if (text) {
        apply(element, text);
      }
    }
  }
}

async function showBuildInformation() {
  const buildInfo = await loadOptionalJson("data/build-info.json");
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
