import { COMMITTEE_IDS } from "../../scripts/committees.mjs";
import { TAG_IDS } from "../../scripts/tags.mjs";
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readJson(path) {
  return JSON.parse(
    readFileSync(resolve(path), "utf8")
  );
}

const uiTexts = readJson("data/ui-texts.json");

function valueAtPath(source, path) {
  return path
    .split(".")
    .reduce(
      (current, segment) => current?.[segment],
      source
    );
}

describe("UI-Texte", () => {
  test("nennt jedes Schlagwort", () => {
    expect(Object.keys(uiTexts.tags).sort()).toEqual([...TAG_IDS].sort());
  });

  test("nennt jedes Gremium", () => {
    expect(Object.keys(uiTexts.committees).sort()).toEqual(
      [...COMMITTEE_IDS].sort()
    );
  });

  test("enthält die erwarteten Hauptbereiche", () => {
    expect(Object.keys(uiTexts).sort()).toEqual(
      [
        "agenda",
        "archive",
        "audience",
        "categories",
        "committees",
        "details",
        "display",
        "errors",
        "explanation",
        "footer",
        "legend",
        "meetings",
        "page",
        "search",
        "seatmap",
        "sessions",
        "site",
        "tags",
        "topics",
        "yearPicker"
      ].sort()
    );
  });

  test("alle Pflichttexte sind vorhanden und nicht leer", () => {
    const requiredTextPaths = [
      "site.skipLink",
      "site.navigationLabel",
      "site.overviewLink",
      "site.councilLink",
      "site.seatmapLink",
      "site.sessionsLink",
      "site.budgetLink",
      "site.independence",

      "sessions.documentTitle",
      "sessions.description",
      "sessions.eyebrow",
      "sessions.title",
      "sessions.lead",
      "sessions.meetingsEmpty",
      "sessions.agendaEmpty",
      "sessions.incomplete",
      "sessions.sourceLink",

      "topics.title",
      "topics.lead",
      "topics.yearLabel",
      "topics.allYearsText",
      "topics.basis",
      "topics.basisIncomplete",
      "topics.tableTitle",
      "topics.tableLabel",
      "topics.tableCaption",
      "topics.tableTopic",
      "topics.tableItems",
      "topics.tableMeetings",
      "topics.limitsTitle",
      "topics.limitTags",
      "topics.limitCommittees",
      "topics.limitMeaning",
      "topics.limitBudget",
      "topics.budgetLink",
      "topics.onePoint",
      "topics.points",
      "topics.showPoints",
      "topics.byYear",
      "topics.byYearNote",
      "topics.rest",
      "topics.ringTotal",
      "topics.ringNote",

      "search.title",
      "search.hint",
      "search.queryLabel",
      "search.yearLabel",
      "search.allYears",
      "search.submit",
      "search.more",
      "search.loading",
      "search.one",
      "search.many",
      "search.none",
      "search.incomplete",
      "search.item",
      "search.example",
      "search.clear",
      "search.tagLabel",
      "search.allTags",
      "search.tagNone",
      "search.tagOne",
      "search.tagMany",
      "search.required",
      "search.motionLabel",
      "search.allMotions",
      "search.motionNone",
      "search.motionOne",
      "search.motionMany",
      "agenda.motionLabel",
      "agenda.tagsAndMotionsLabel",
      "details.motionsLink",
      "agenda.tagsLabel",
      "agenda.tagLink",
      "agenda.tagsNotice",

      "page.documentTitle",
      "page.description",
      "page.eyebrow",
      "page.title",
      "page.lead",

      "meetings.councilTitle",
      "meetings.otherTitle",
      "meetings.today",
      "meetings.tomorrow",
      "meetings.inDays",
      "meetings.hourLabel",
      "meetings.earlierLabel",
      "meetings.agendaLink",
      "meetings.updatedLabel",
      "meetings.staleNotice",
      "meetings.sourceNotice",

      "agenda.pastTitle",
      "agenda.todayTitle",
      "agenda.nextTitle",
      "agenda.datedTitle",
      "agenda.datedLink",
      "agenda.pastLink",
      "agenda.nextLink",
      "agenda.pastNotice",
      "agenda.nextNotice",
      "agenda.decisionLabel",
      "agenda.resolutionLabel",
      "agenda.resolutionUnchanged",
      "agenda.resolutionMissing",
      "agenda.resolutionNotice",
      "agenda.voteLabel",
      "agenda.voteMissing",
      "agenda.votesMany",
      "agenda.costsLabel",
      "agenda.backgroundLabel",
      "agenda.sourceNotice",
      "agenda.sourceLink",
      "agenda.committeeNotice",
      "archive.filterLabel",
      "archive.filterGroup",
      "archive.filterOne",
      "archive.filterMany",
      "archive.filterAll",
      "archive.empty",
      "archive.summaryCommittees",
      "archive.title",
      "archive.summary",
      "archive.notice",
      "archive.year",
      "archive.yearIncomplete",
      "archive.yearLabel",
      "archive.previousMonth",
      "archive.nextMonth",
      "archive.oneMeeting",
      "archive.meetings",
      "archive.legendCommittee",
      "archive.showMonth",
      "archive.sourceTitle",
      "archive.source",
      "yearPicker.choose",
      "yearPicker.previous",
      "yearPicker.next",
      "archive.older",
      "archive.progressTitle",
      "archive.available",
      "archive.oneItem",
      "archive.items",
      "archive.withResolution",
      "archive.missing",
      "archive.original",
      "archive.contribute",

      "seatmap.title",
      "seatmap.summary",
      "seatmap.officialsLabel",
      "seatmap.resetButton",
      "seatmap.svgTitle",
      "seatmap.svgDescription",
      "seatmap.officialsAriaLabel",
      "seatmap.councilSeatsAriaLabel",

      "display.eyebrow",
      "display.title",
      "display.description",
      "display.defaultHint",
      "display.mobileDefaultHint",
      "display.mobileSelectionHint",
      "display.detailHintBeside",
      "display.detailHintBelow",

      "details.emptyTitle",
      "details.emptyText",
      "details.selectionTitle",
      "details.seatLabel",
      "details.placeLabel",
      "details.factionLabel",
      "details.areaLabel",
      "details.factionAreaText",
      "details.backToSelection",
      "details.profileLink",
      "details.membersLabel",

      "categories.administration",
      "categories.leadership",
      "categories.invitedGuests",
      "categories.officialsFallback",

      "legend.ariaLabel",
      "legend.leadershipAriaLabel",
      "legend.seatsLabel",

      "audience.label",
      "audience.note",

      "explanation.overviewTitle",
      "explanation.overviewText",

      "footer.versionLabel",
      "footer.buildLabel",
      "footer.buildDateLabel",
      "footer.localBuildHint",
      "footer.aiSummary",
      "footer.aiOrigin",
      "footer.aiUsage",
      "footer.aiCost",
      "footer.newsLink",
      "footer.accessibilityLink",
      "footer.imprintLink",
      "footer.privacyLink",
      "footer.repositoryLink",
      "footer.contributeText",
      "footer.contributeLink",

      "errors.dataLoadTitle",
      "errors.dataLoadText"
    ];

    const invalidPaths = requiredTextPaths.filter(
      (path) => {
        const value = valueAtPath(uiTexts, path);

        return (
          typeof value !== "string" ||
          value.trim().length === 0
        );
      }
    );

    expect(
      invalidPaths,
      `Fehlende oder leere UI-Texte:\n${invalidPaths.join("\n")}`
    ).toEqual([]);
  });

  test("enthält keine unerwarteten Nicht-String-Werte", () => {
    const invalidValues = [];

    function inspect(value, path = "") {
      if (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
      ) {
        for (
          const [key, nestedValue] of Object.entries(value)
        ) {
          inspect(
            nestedValue,
            path ? `${path}.${key}` : key
          );
        }

        return;
      }

      if (typeof value !== "string") {
        invalidValues.push(path);
      }
    }

    inspect(uiTexts);

    expect(
      invalidValues,
      `UI-Werte müssen Strings sein:\n${invalidValues.join("\n")}`
    ).toEqual([]);
  });
});
