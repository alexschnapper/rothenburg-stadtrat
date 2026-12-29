/*
 * Gremien des Stadtrats. Die Namen wechseln über die Jahre, deshalb zählt ein
 * Stichwort. Die Kürzel stehen in Dateinamen und Adressen, die Anzeigenamen
 * in "committees" in data/ui-texts.json.
 */
const COMMITTEES = [
  ["council", /^Stadtrat(?!\p{L})|^Stadtrates(?!\p{L})/u],
  ["ferien", /^Ferienausschuss/],
  ["haupt", /^Hauptausschuss/],
  ["bau", /^(Ausschuss(es)? für )?Bau/],
  ["finanz", /^(Ausschuss(es)? für )?Finanz/],
  ["kultur", /^(Ausschuss(es)? für )?Kultur/],
  ["pruefung", /^Rechnungsprüfungsausschuss/]
];

export const COMMITTEE_IDS = COMMITTEES.map(([id]) => id);

// Liefert null bei allem, was kein Gremium des Stadtrats ist.
export function committeeOf(name) {
  const text = name
    .replace(/^(a\.?\) )?((Sonders|(Konstituierende )?S)itzung de[sr] |Ortsbesichtigung(en)? de[sr] )?/, "")
    .trim();

  return COMMITTEES.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

// Stadtratssitzungen behalten das Datum allein, zum Beispiel "2026-11-26".
export function meetingId(date, committee) {
  return committee === "council" ? date : `${date}-${committee}`;
}
