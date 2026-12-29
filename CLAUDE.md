# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Independent, accessible site about the Rothenburg ob der Tauber city council: interactive SVG seating plan, meetings and agenda, and the city budget. It is a static site (vanilla JS, no framework, no bundler, no build step) deployed to GitHub Pages, intended to become reusable for other municipalities.

UI texts, docs, test names, and code comments/error messages are in German. Commit messages are preferably in English.

## Commands

```bash
npm ci
npm run serve            # scripts/serve.mjs on :8080 (needed: the app fetches JSON, file:// won't work)
npm run lint             # htmlhint, ESLint, and Stylelint (lint:html, lint:js, lint:css)
npm run validate:data    # checks the live data files
npm test                 # Vitest unit tests
npm run test:e2e         # Playwright; starts or reuses the server on :8080
npm run test:all         # lint + validate:data + unit + e2e

# Single tests
npx vitest run tests/unit/room.test.js -t "ViewBox"
npx playwright test -g "Fraktionsbereiche" --project=desktop-chromium
npx playwright install chromium webkit   # once, if the browsers are missing
```

Playwright projects are `desktop-chromium`, `mobile-chromium` (Pixel 7), and `mobile-webkit` (iPhone 15); every e2e test runs in all three unless it skips itself. `touch.spec.js` uses real taps and skips desktop; `accessibility.spec.js` runs axe. Accessible names must contain the visible text.

ESLint knows the top-level names of the other classic scripts in `assets/js/`, so an undefined name is a real mistake. It forbids `innerHTML`, `outerHTML`, and `insertAdjacentHTML` there: use `textContent` and `append`.

## Architecture

- `index.html` is an overview: static cards that `overview.js` fills from the data files, each independently, so missing data only hides its own figures. Its search field only passes the query on in the hash of `sitzungen.html`; its text on the project map names the 2027 to 2030 plan and must follow the newest budget. `sitzplan.html` (`seatmap.js`), `sitzungen.html` (`sessions.js`, `meetings.js`, `agenda.js`, `search.js`, `archive.js`, `topics.js`), and the budget pages each cover one section. `assets/js/site.js` loads first on every page: data loading, UI texts, and the build info in the footer.
- The header with navigation, the footer, and the Content Security Policy are generated into every page by `scripts/site-layout.mjs`. The policy allows only files of this site, no inline scripts or `<style>`, and no other servers; `content-policy.spec.js` checks it. Edit it (or `site`/`footer` in `ui-texts.json`), then run `npm run generate:pages`; a unit test fails if a page is stale. A new page needs the marker comments, an entry in `PAGES`, and the deploy workflow.
- `sitzplan.html` contains the static SVG scaffold (tables, central monitor, empty layers `#seatsLayer` and `#officialsLayer`) and the details panel.
- `assets/js/seatmap.js` is a single classic script. `init()` fetches all data files in parallel, then renders the layers. Selecting something updates two places: the details panel (`showDetailsPanel`) and the central SVG monitor (`show*InMonitor`).
- At `max-width: 600px` the central monitor is hidden: the details panel holds all information, `#mobileSummary` shows a short text in the middle of the plan, and `setupResponsiveViewBox()` crops the empty margin. This breakpoint is duplicated in the JS `matchMedia` calls and in `assets/css/seatmap.css`; keep them in sync. The same applies to `max-width: 900px`, below which the panel sits under the plan and `revealDetails()` scrolls to it after pointer selections.
- Interactive SVG groups are `role="button"` with `tabindex`, `aria-pressed`, `aria-controls`, and Enter/Space handling; Escape resets the selection. New interactive elements must follow this pattern, and their class must be added to `clearSelectedElements()`.

### Data model

Entities are joined by ID at runtime:

- `room.json`: geometry only (viewBox, `factionAreas`)
- `factions.json`: names, colors, info URL (member counts are derived, not stored); every page shows the factions in file order, largest first, which `validate:data` checks
- `people.json`: personal master data
- `council-members.json`: person ↔ faction, office, roles, committees, `sortOrder` within the faction
- `officials.json`: mayors, administration, guests; still includes its own `x`/`y`/`radius` (planned to move to `room.json`)
- `ui-texts.json`: all editorial UI strings

`withMembers()` joins members into each faction and derives `seats`. Individual members have no seat position; IDs like `person-l04` are leftovers of the old seat model. `docs/faction-area-data-model.md` records the architecture decision.

`validate:data` (`scripts/validate-data.mjs`) checks the files the app loads: required fields, unique IDs, references, and that every faction has members and an area. Errors exit non-zero; placeholder names in `people.json` are only warnings.

Data conventions: empty text is `""`, missing references are `null`, lists are always arrays.

### Meetings

`scripts/update-meetings.mjs` turns the city's public iCal feed into the gitignored `data/meetings.json` (only the schedule on Mondays and Fridays and manual runs ask the city). `assets/js/meetings.js` renders the next meeting on `sitzungen.html`; without the file a notice appears instead. A failed scheduled fetch aborts the deployment so the published site stays; deployments after a push reuse the published file (`--reuse`). Do not scrape other ratsinfo pages: they reject automated requests, and a firewall blocks clients that ask too often. Preview locally with `npm run update:meetings`.

### Agenda

`data/agendas/<date>.json` (council) or `<date>-<committee>.json` is committed, one file per meeting, listed in `data/agendas/index.json`. Create one with `npm run import:agenda -- <pdf>` from the "Gesamtes Sitzungspaket" PDF the user downloads (`--source-url` only if `past-meetings.json` lacks the date); never commit the PDF, and review the output for private data. Re-importing overwrites the file, so repeat its `--remove-address` and `--remove-name` options; search the existing file for `im Original]` first. Known parsing pitfalls and the review checklist are in `docs/pdf-findings.md`. Without a selection the page shows only the agenda of an upcoming council meeting, never a past one. Meetings before 2025 are not in the calendar and get `manual: true`, which keeps them out of the overall total. `assets/js/agenda.js` renders it on `sitzungen.html` and calls it last, today, or next only if the meeting calendar (`previousCouncil` and `meetings` in `meetings.json`) confirms it; otherwise the heading just names the date. Texts are the original wording.

Adopted resolutions live in `data/resolutions/<meeting>.json` (item number → list of votes with `text` and `result`) plus an `index.json`. `npm run import:resolutions -- <pdf>…` reads the city's "Beschlusstext" PDFs and merges them; import the agenda first, because the item is matched by its reference. It skips non-public texts, other bodies, and meetings without an agenda. The wording is the original; never derive "adopted" or "rejected" from the numbers. Review the output like an agenda (`--remove-address`, `--remove-name`). If a re-import changes item numbers, re-import the resolutions too. Without a resolution, a past item with a proposal says that the result is missing.

`search.js` searches all agendas and resolutions in the browser and loads them on the first search. The query lives in the hash (`#suche=…&gremium=…&jahr=…`) so it never reaches a server; keep it there. `#top-<number>` opens an item. The `ergebnis` filter only reads the original: opposing votes are matched in the result lines, and "Anders als vorgeschlagen" compares the wording with the proposal.

Tags live in `data/agenda-tags.json` (meeting → item number → one or two IDs from `scripts/tags.mjs`), separate from the city's wording so an import never overwrites them. Assign them by hand after each import; `validate:data` fails for items with a reference but no tag. If a re-import changes item numbers, move the tags.

Faction motions live in `data/faction-motions.json` (meeting → item number → faction IDs), also by hand. Record a faction only if the title or proposal explicitly says it filed a motion ("Antrag", "beantragt") that the item deals with; not for requests, nominations, passing mentions, or motions by individual members. After an import, search the new files for faction names. `#antrag=<faction>` lists them, and the seating plan links there.

Budget projects named by an item live in `data/project-links.json` (meeting → item number → budget year → project IDs, plus the project names per year), by hand after each import; `validate:data` reports items that name a project's budget line but have no entry, and `{}` means checked without a match. `scripts/budget-council.mjs` renders them into the year pages, so run `npm run generate:pages` after changing agendas, resolutions, or links.

Committee IDs and the patterns that recognize them live in `scripts/committees.mjs`; display names are `committees` in `ui-texts.json`. Only council meetings count as last or next.

`archive.js` lists all past council and committee meetings, tagged and filterable, and which agendas are missing. The number of items and resolution texts per meeting comes from `data/meeting-counts.json`, generated by `npm run generate:pages`: run it after every import. The dates come from `data/past-meetings.json` (committed, extended by `npm run update:past-meetings`) merged with `pastMeetings` in `meetings.json`. `sitzungen.html?sitzung=<file name without .json>#agenda` shows a specific agenda.

`topics.js` counts tagged items of past council meetings per year; each topic links to the search with the same selection, so both counts match. Committees are left out because many agendas are missing. Do not put spending next to it: tags and budget areas do not map onto each other (almost half of the items carry two tags, and "Bildung & Kinder" spans three areas).

### Budget

`haushalt.html` (`assets/js/budget.js`: current status, year cards, development over time) and `haushalt/<year>.html` (`assets/js/budget-year.js`) (areas, facilities, and investments of one year, each with its history) share `budget-common.js` and `assets/css/budget.css` and render `data/budget.json`, which `npm run import:budget -- <pdf>… --source-url <url>` generates from the PDFs the user downloads (pass every year without gaps; never commit the PDFs). Every total is checked against its ten areas. The year pages and the year cards in `haushalt.html` are generated: edit the template in `scripts/generate-budget-pages.mjs`, then run `npm run generate:pages`; a unit test fails if they are stale. The generator also lists the earlier years without a page, from the results in `budget.json` and from `budget-history.json`; new data there updates the tiles, but check the paragraph above them. The page's own texts live in the HTML and JS, not in `ui-texts.json`, and refer to the 2027 draft: review them when the year or status changes, including the status card in `haushalt.html` and `COUNCIL_NOTES` and `YEAR_NOTES` in the generator (adoption is planned for 2027-02-18). The same import writes `data/investments.json` (parser: `scripts/budget-investments.mjs`). Project IDs are reused for different projects, so never join them across budgets, except planned and actual spending of one year (`budget-plan-result.js`), which come from two consecutive budgets: `tests/unit/budget-plan-result.test.js` lists the renamed projects that were checked by hand. `budget-changes.js` compares the two newest budgets and requires the same ID and the same name. Results can include money carried over to later years, so do not call them "spent"; group 9328 is excluded because the city pays it to itself. It also writes `data/facilities.json` (parser: `scripts/budget-facilities.mjs`), whose selection follows the facility list in the 2027 preliminary report. `budget-grants.js` is loaded only by the newest year page and shows grants by source and project. Grants and spending fall into different years, so never present their difference as the city's own share; `GRANT_SOURCES` matches the wording of the grant items, so check it after an import. `data/budget-history.json` (rendered by `budget-history.js`) holds the budgets before 2019 by hand from meeting documents, one source meeting per figure; `null` renders as "noch nicht eingepflegt", so filling in 2017, 2018, or the 2016 result needs only data and the notice in `haushalt.html`. Each chart is `aria-hidden` and needs a table with the same values.

### Project map

`vorhabenkarte.html` (`assets/js/project-map.js`, `assets/css/project-map.css`) shows the newest budget's planned investments on two SVG maps plus an equivalent list. `data/project-places.json` is maintained by hand: each place has coordinates and its OpenStreetMap source, and projects are assigned per budget year because IDs are reused. Never guess a place; unassigned projects appear under "Ohne Ort auf der Karte". `data/project-map.json` is the base map generated by `scripts/generate-project-map.mjs`; the page must not load tiles or anything else from other servers. Both files are ODbL and need the visible attribution. The page's texts refer to the 2027 draft.

### Design

`assets/css/tokens.css` holds the shared colors, font sizes, and radii; every page loads it before the other stylesheets. Use its variables for text, surfaces, and borders. The drawings (room, monitor, map) and charts keep their own values. Rules and exceptions are in `docs/design.md`.

### UI texts

Static markup binds to `ui-texts.json` through `data-ui-text` / `data-ui-aria-label` / `data-ui-placeholder` attributes holding a dot path; JS uses `uiText("path", "fallback")`. The text in the HTML is a fallback, so change both. `index.html` and the budget pages keep their own texts in the HTML. Required keys are listed in `tests/unit/ui-texts.test.js`.

### Version and build info

`package.json` is the source of the release version. On a version bump run `npm run generate:pages` for the footers and update the assertions in `tests/e2e/seatmap.spec.js` and `tests/e2e/navigation.spec.js`.

`data/build-info.json` is gitignored and generated during deployment; without it the footer shows "Lokale Entwicklung". To preview locally: `npm run generate:build-info -- --build-number 42`. Delete it afterwards, since it makes the e2e test for the local footer fail.

`package.json` overrides `glob` inside `htmlhint` to get a patched version; `glob` 15 breaks HTMLHint. Drop the override once HTMLHint ships a fixed dependency.

The deploy workflow (push to `main`) adds `?v=<build>` to CSS and JS URLs (`scripts/version-assets.mjs`), because Pages caches files for ten minutes, and copies only `index.html`, `sitzplan.html`, `sitzungen.html`, `haushalt.html`, `vorhabenkarte.html`, `barrierefreiheit.html`, `package.json`, `assets/`, `data/`, and `haushalt/`. Any new top-level runtime file must be added to `.github/workflows/deploy-pages.yml`.

## Contribution conventions

- Branch prefixes: `feature/`, `fix/`, `docs/`, `refactor/`, `test/`. PRs go to `main` and are squash-merged; the PR template is in German.
- Record notable changes in `CHANGELOG.md` under `[Unreleased]` (Keep a Changelog, in German).
- For layout or SVG changes, check 320×568, 375×667, 390×844, 768×1024, 844×390, and desktop: no horizontal overflow, no clipped text, all targets reachable. Include screenshots in the PR.
- Information must not be conveyed by color alone.
- Update `barrierefreiheit.html` (including its date) when operation, known limitations, or test status change.
