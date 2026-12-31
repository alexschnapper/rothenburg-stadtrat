import { municipality } from "./municipality.mjs";

/*
 * Erkennt die Gremien aus data/municipality.json. Die Namen wechseln über die
 * Jahre, deshalb zählt ein Stichwort: "words" gelten als ganzes Wort,
 * "prefixes" als Anfang, auch nach "Ausschuss für". Die Kürzel stehen in
 * Dateinamen und Adressen, die Anzeigenamen in "committees" in
 * data/ui-texts.json. "council" ist immer das Hauptorgan.
 */
export const COMMITTEE_IDS = municipality.committees.map(({ id }) => id);

// Zum Beispiel "12. Sitzung des ", "a) Ortsbesichtigung des "
const MEETING_START =
  /^(a\.?\) )?((\d+\. )?(Sonders|(Konstituierende )?S)itzung de[sr] |Ortsbesichtigung(en)? de[sr] )?/;

// Liefert null bei allem, was kein Gremium der Kommune ist.
export function committeeOf(name, committees = municipality.committees) {
  const text = name.replace(MEETING_START, "").trim();
  const subject = text.replace(/^Ausschuss(es)? für /, "");
  const startsWithWord = (word) =>
    text.startsWith(word) && !/^\p{L}/u.test(text.slice(word.length));

  return (
    committees.find(
      ({ words, prefixes }) =>
        words.some(startsWithWord) ||
        prefixes.some((prefix) => subject.startsWith(prefix))
    )?.id ?? null
  );
}

// Stadtratssitzungen behalten das Datum allein, zum Beispiel "2026-11-26".
export function meetingId(date, committee) {
  return committee === "council" ? date : `${date}-${committee}`;
}
