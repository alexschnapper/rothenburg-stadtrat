/*
 * Schlagwörter der Tagesordnungspunkte. Dieses Projekt vergibt sie, nicht die
 * Stadt, deshalb stehen sie getrennt vom Original in data/agenda-tags.json.
 * Die Anzeigenamen stehen in "tags" in data/ui-texts.json.
 */
export const TAG_IDS = [
  "bauen",
  "verkehr",
  "finanzen",
  "bildung",
  "soziales",
  "kultur",
  "sport",
  "umwelt",
  "wirtschaft",
  "verwaltung"
];

export const MAX_TAGS = 2;

/*
 * Jeder Punkt mit Vorlagennummer braucht mindestens ein Schlagwort. Andere
 * Punkte wie "Anfragen" oder reine Überschriften kommen ohne aus.
 */
export const needsTags = (item) => item.reference !== null;
