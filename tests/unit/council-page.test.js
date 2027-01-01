import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  createCouncilPage,
  createOverviewFan,
  fanSegments,
  insertCouncil,
  readCouncilData
} from "../../scripts/generate-council-page.mjs";

const data = readCouncilData();
const { committeeData, dutyData, people, councilMembers, factions } = data;
const wording = JSON.parse(
  readFileSync(`data/resolutions/${committeeData.meeting}.json`, "utf8")
)[committeeData.item].flatMap(({ text }) => text);
const nameOf = (id) => people.find((person) => person.id === id).name;
// Der Beschluss kürzt einen Vornamen ab.
const fullName = (name) => name.trim().replace(/^S\. /, "Silke ");

const deputyLines = wording
  .map((line) =>
    line.match(
      /^(\S+)-Fraktion: 1\. (Stellvertreter(?:in)?):? (.+?) ?2\. (Stellvertreter(?:in)?):? (.+)$/
    )
  )
  .filter(Boolean);

test("stadtrat.html ist aktuell", () => {
  const html = readFileSync("stadtrat.html", "utf8");

  expect(insertCouncil(html, createCouncilPage(data))).toBe(html);
});

test("der Fächer auf der Übersicht ist aktuell", () => {
  const html = readFileSync("index.html", "utf8");

  expect(html).toContain('class="council-fan"');
  expect(insertCouncil(html, createOverviewFan(data))).toBe(html);
});

describe("Besetzung der Ausschüsse", () => {
  test("nennt die Mitglieder wie im Beschluss", () => {
    const listed = wording
      .map((line) => line.match(/^\S+-Fraktion ([^:]+)$/)?.[1])
      .filter(Boolean);

    expect(
      committeeData.committees.flatMap(({ members }) => members.map(nameOf))
    ).toEqual(listed);
  });

  test("nennt die Vertretungen wie im Beschluss", () => {
    const listed = deputyLines.map(([, faction, , first, , second]) => [
      factions.find(({ shortName }) => shortName === faction).id,
      fullName(first),
      fullName(second)
    ]);

    expect(
      committeeData.committees.flatMap(({ deputies }) =>
        Object.entries(deputies).map(([faction, ids]) => [
          faction,
          ...ids.map(nameOf)
        ])
      )
    ).toEqual(listed);
  });

  test("zählt Frauen und Männer nach den Bezeichnungen im Beschluss", () => {
    const terms = new Map();

    for (const [, , firstTerm, first, secondTerm, second] of deputyLines) {
      for (const [term, name] of [[firstTerm, first], [secondTerm, second]]) {
        expect(terms.get(fullName(name)) ?? term).toBe(term);
        terms.set(fullName(name), term);
      }
    }

    const women = [...terms.values()].filter(
      (term) => term === "Stellvertreterin"
    ).length;

    expect(terms.size).toBe(councilMembers.length);
    expect(committeeData.composition).toEqual({
      women,
      men: terms.size - women
    });
  });
});

describe("Weitere Aufgaben", () => {
  const read = (path) => JSON.parse(readFileSync(path, "utf8"));
  const findItem = (items, number) =>
    items
      .flatMap((item) => [item, ...(item.items ?? [])])
      .find((item) => item.number === number);
  const memberNames = councilMembers.map(({ personId }) => nameOf(personId));
  // Namen der Ratsmitglieder in der Reihenfolge des Wortlauts
  const namesIn = (text) =>
    memberNames
      .flatMap((name) =>
        [...text.matchAll(new RegExp(name, "g"))].map(({ index }) => [index, name])
      )
      .sort(([first], [second]) => first - second)
      .map(([, name]) => name);

  test.each(dutyData.duties.map((duty) => [duty.id, duty]))(
    "%s nennt die Personen wie im Wortlaut",
    (id, { meeting, item, entries }) => {
      const resolution = read(`data/resolutions/${meeting}.json`)[item].flatMap(
        ({ text }) => text
      );
      // Der Beschluss zu den Beiräten verweist auf den Sachverhalt der Vorlage.
      const lines =
        id === "beiraete"
          ? findItem(read(`data/agendas/${meeting}.json`).items, item).proposal
              .background
          : resolution;

      expect(
        entries.flatMap(({ personId, deputies }) =>
          [personId, ...deputies].map(nameOf)
        )
      ).toEqual(namesIn(lines.join("\n")));

      for (const { label, personId, deputies } of entries.filter(
        (entry) => entry.label
      )) {
        const line = lines.find(
          (text) => text.includes(label) && text.includes(nameOf(personId))
        );

        expect(namesIn(line)).toEqual([personId, ...deputies].map(nameOf));
      }
    }
  );

  test("nennt den Oberbürgermeister nur, wo der Beschluss ihn nennt", () => {
    for (const { meeting, item, withLordMayor } of dutyData.duties) {
      const text = JSON.stringify(
        read(`data/resolutions/${meeting}.json`)[item]
      );

      expect(text.includes("Rösch")).toBe(withLordMayor);
    }
  });
});

test("teilt den Fächer nach Sitzen", () => {
  const segments = fanSegments([1, 1]);

  expect(segments).toHaveLength(2);
  // Zwei gleiche Hälften treffen sich oben in der Mitte.
  expect(segments[0].path).toContain("0 0 1 160,8");
  expect(segments[1].path).toMatch(/^M160,8/);
  expect(segments[0].middle[0]).toBeLessThan(160);
  expect(segments[1].middle[0]).toBeGreaterThan(160);
});
