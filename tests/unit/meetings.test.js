import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createMeetings,
  loadMeetings,
  mergePastMeetings,
  withCommittees
} from "../../scripts/update-meetings.mjs";

const NOW = new Date("2027-01-10T12:00:00Z");

function calendar(...events) {
  return [
    "BEGIN:VCALENDAR",
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      ...Object.entries(event).map(([key, value]) => `${key}:${value}`),
      "END:VEVENT"
    ]),
    "END:VCALENDAR"
  ].join("\r\n");
}

const council = {
  DTSTART: "20270128T180000Z",
  DTEND: "20270128T210000Z",
  SUMMARY: "Stadtrat - Verabschiedung HH",
  DESCRIPTION: "Link zur Tagesordnung: https://ratsinfo.rothenburg.de/tops/?__=abc",
  UID: "1",
  LOCATION: "Rathaus\\, Sitzungssaal"
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Sitzungskalender", () => {
  test("übernimmt alle Angaben einer Sitzung", () => {
    expect(createMeetings(calendar(council), NOW)).toEqual({
      updatedAt: "2027-01-10T12:00:00.000Z",
      previousCouncil: null,
      pastMeetings: [],
      meetings: [
        {
          id: "1",
          type: "council",
          title: "Stadtrat – Verabschiedung Haushalt",
          start: "2027-01-28T18:00:00.000Z",
          end: "2027-01-28T21:00:00.000Z",
          location: "Rathaus, Sitzungssaal",
          agendaUrl: "https://ratsinfo.rothenburg.de/tops/?__=abc"
        }
      ]
    });
  });

  test("sortiert Termine und lässt vergangene und abgesagte weg", () => {
    const { meetings } = createMeetings(
      calendar(
        council,
        { ...council, UID: "alt", DTSTART: "20270105T180000Z", DTEND: "20270105T210000Z" },
        { ...council, UID: "ab", SUMMARY: "Stadtrat - abgesagt" },
        { ...council, UID: "st", STATUS: "CANCELLED" },
        {
          ...council,
          UID: "2",
          SUMMARY: "Ausschuss für Kultur",
          DTSTART: "20270118T170000Z",
          DTEND: "20270118T190000Z"
        }
      ),
      NOW
    );

    expect(meetings.map(({ id, type }) => [id, type])).toEqual([
      ["2", "other"],
      ["1", "council"]
    ]);
  });

  test("merkt sich vergangene Sitzungen des Stadtrats und der Ausschüsse", () => {
    const past = (UID, day, SUMMARY = "Stadtrat") => ({
      ...council,
      UID,
      SUMMARY,
      DTSTART: `${day}T180000Z`,
      DTEND: `${day}T210000Z`
    });
    const { previousCouncil, pastMeetings } = createMeetings(
      calendar(
        council,
        past("b", "20261217"),
        past("a", "20261126"),
        past("c", "20270107", "Stadtrat - abgesagt"),
        past("d", "20270108", "Ausschuss für Kultur"),
        past("e", "20270109", "Bürgerversammlung")
      ),
      NOW
    );

    expect(previousCouncil).toBe("2026-12-17T18:00:00.000Z");
    expect(pastMeetings).toEqual(
      [
        ["2026-11-26", "council", "Stadtrat"],
        ["2026-12-17", "council", "Stadtrat"],
        ["2027-01-08", "kultur", "Ausschuss für Kultur"]
      ].map(([date, committee, title]) => ({
        date,
        committee,
        title,
        agendaUrl: "https://ratsinfo.rothenburg.de/tops/?__=abc"
      }))
    );
  });

  test("behält gespeicherte Sitzungen, die im Kalender fehlen", () => {
    const meeting = (date, title = "Stadtrat", committee = "council") => ({
      date,
      committee,
      title,
      agendaUrl: null
    });

    expect(
      mergePastMeetings(
        [meeting("2025-01-16"), meeting("2025-02-13", "alt"), meeting("2025-02-13", "Bau", "bau")],
        [meeting("2025-03-27"), meeting("2025-02-13", "neu")]
      )
    ).toEqual([
      meeting("2025-01-16"),
      meeting("2025-02-13", "neu"),
      meeting("2025-02-13", "Bau", "bau"),
      meeting("2025-03-27")
    ]);
  });

  test("setzt umbrochene Zeilen zusammen", () => {
    const text = calendar(council).replace(
      "Verabschiedung",
      "Verab\r\n schiedung"
    );

    expect(createMeetings(text, NOW).meetings[0].title).toContain(
      "Verabschiedung"
    );
  });

  test("nimmt ohne brauchbares Ende vier Stunden an", () => {
    const { meetings } = createMeetings(
      calendar({ ...council, DTEND: council.DTSTART }),
      NOW
    );

    expect(meetings[0].end).toBe("2027-01-28T22:00:00.000Z");
  });

  test("verwirft Links zu fremden Seiten", () => {
    const { meetings } = createMeetings(
      calendar({ ...council, DESCRIPTION: "https://example.com/" }),
      NOW
    );

    expect(meetings[0].agendaUrl).toBeNull();
  });

  test("meldet leere und ungültige Kalender", () => {
    expect(() => createMeetings(calendar(), NOW)).toThrow(
      "keine künftigen Sitzungen"
    );
    expect(() => createMeetings("<html></html>", NOW)).toThrow(
      "kein iCal-Kalender"
    );
  });
});

describe("Abruf", () => {
  const failed = { ok: false, status: 403 };

  test("bricht ohne Ersatzadresse ab", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(failed));

    await expect(loadMeetings()).rejects.toThrow("Status 403");
  });

  test("übernimmt sonst die veröffentlichten Termine", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const published = { updatedAt: "2027-01-09T03:00:00Z", meetings: [] };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(failed)
        .mockResolvedValueOnce({ ok: true, json: async () => published })
    );

    await expect(
      loadMeetings({ fallbackUrl: "https://example.com/meetings.json" })
    ).resolves.toEqual(published);
  });

  test("fragt die Stadt nach einem Push nicht ab", async () => {
    const published = { updatedAt: "2027-01-09T03:00:00Z", meetings: [] };
    const fetch = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => published });
    vi.stubGlobal("fetch", fetch);
    const fallbackUrl = "https://example.com/meetings.json";

    await expect(loadMeetings({ fallbackUrl, reuse: true })).resolves.toEqual(
      published
    );
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([fallbackUrl]);
  });

  test("kommt auch ganz ohne Termine aus", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(failed));

    await expect(
      loadMeetings({ fallbackUrl: "https://example.com/meetings.json" })
    ).resolves.toBeNull();
  });
});

test("ergänzt das Gremium je Termin", () => {
  expect(
    withCommittees([
      { title: "Stadtrat – Verabschiedung Haushalt" },
      { title: "Ausschuss für Finanz-, Wirtschafts-, Personalangelegenheiten – 1. Lesung" },
      { title: "Bürgerversammlung" }
    ]).map(({ committee }) => committee)
  ).toEqual(["council", "finanz", null]);
});
