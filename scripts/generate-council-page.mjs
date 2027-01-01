import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createMotionSection } from "./faction-motions.mjs";
import { municipality } from "./municipality.mjs";

/*
 * Inhalt der Seite "Stadtrat": Übersicht, Fraktionen mit Mitgliedern,
 * Anträge, Ausschüsse und weitere Aufgaben. Er steht fertig im HTML und ist damit ohne
 * JavaScript lesbar. Die Besetzung der Ausschüsse stammt aus
 * data/committee-members.json, die Aufgaben aus data/council-duties.json.
 */
const root = new URL("../", import.meta.url);
const PAGE = "stadtrat.html";
const AGENDA_COUNT = 3;
const LEADERSHIP = ["lord-mayor", "mayor"];

const escapeHtml = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const germanDate = (value) => value.split("-").reverse().join(".");
const countText = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// Schmuck neben dem Namen, für alle gleich
const ICON =
  '<svg class="person-icon" viewBox="0 0 24 24" aria-hidden="true">' +
  '<circle cx="12" cy="8.5" r="4"/><path d="M4 21c0-5 3.5-7.5 8-7.5s8 2.5 8 7.5z"/></svg>';
// Ein Piktogramm je Ausschuss, Schmuck neben dem Namen
const COMMITTEE_ICONS = {
  // Münzstapel und Kurve
  finanz:
    '<ellipse cx="8" cy="12" rx="5" ry="2.2"/><path d="M3 12v6c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2v-6M3 15c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2M12 7l3.5-3 2.5 2L21.5 3M16 20.2h5.5M16 16.2h5.5M16 12.2h5.5"/>',
  // Haus mit Baum
  bau:
    '<path d="M2.5 11.5 8.5 6l6 5.5M4.5 10v10.5h8V10M7 20.5V15h3v5.5M18.5 20.5V14"/><circle cx="18.5" cy="10.5" r="3.5"/>',
  // Stadttor mit Türmen
  kultur:
    '<path d="M3 20.5V8l2.5-4L8 8v12.5M16 20.5V8l2.5-4L21 8v12.5M8 11h8M3 20.5h6.5V17a2.5 2.5 0 0 1 5 0v3.5H21M5.5 11v2M18.5 11v2"/>',
  // Sonne
  ferien:
    '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  // Liste mit Haken unter der Lupe
  pruefung:
    '<path d="M11 20.5H4.5v-17h12V9M7.5 8h6M7.5 12h3"/><circle cx="15.5" cy="14.5" r="4"/><path d="m18.5 17.5 3 3M13.8 14.6l1.3 1.3 2.2-2.6"/>'
};
const committeeIcon = (id) =>
  `<svg class="committee-icon" viewBox="0 0 24 24" aria-hidden="true">${COMMITTEE_ICONS[id]}</svg>`;

/*
 * Sitzverteilung als Fächer: ein Segment je Fraktion, von links nach rechts,
 * so breit wie ihr Anteil an den Sitzen. Liefert Pfad und Platz für die
 * Beschriftung, etwas außerhalb der Mitte, wo das Segment breiter ist.
 */
const FAN = { width: 320, height: 168, inner: 62, outer: 156 };

export function fanSegments(counts) {
  const { width, height, inner, outer } = FAN;
  const total = counts.reduce((sum, count) => sum + count, 0);
  const point = (radius, share) =>
    [
      width / 2 - radius * Math.cos(share * Math.PI),
      height - 4 - radius * Math.sin(share * Math.PI)
    ].map((value) => Number(value.toFixed(1)));
  let start = 0;

  return counts.map((count) => {
    const end = start + count / total;
    const middle = point(inner + (outer - inner) * 0.6, (start + end) / 2);
    const path =
      `M${point(outer, start)}A${outer} ${outer} 0 0 1 ${point(outer, end)}` +
      `L${point(inner, end)}A${inner} ${inner} 0 0 0 ${point(inner, start)}Z`;

    start = end;

    return { path, middle };
  });
}

const factionStyle = ({ color, textColor }) =>
  `style="--faction: ${color}; --on-faction: ${textColor}"`;

// "wrap" umschließt jedes Segment, zum Beispiel mit einem Link.
function createFan(factions, seats, wrap) {
  const total = seats.reduce((sum, count) => sum + count, 0);
  const segments = fanSegments(seats).map(({ path, middle: [x, y] }, index) => {
    const { name, shortName } = factions[index];

    return `              ${wrap(
      `<title>${escapeHtml(name)}: ${countText(seats[index], "Sitz", "Sitze")}</title>` +
        `<path d="${path}"/>` +
        `<text x="${x}" y="${(y - 1).toFixed(1)}">${escapeHtml(shortName)}</text>` +
        `<text class="council-fan-count" x="${x}" y="${(y + 14).toFixed(1)}">${seats[index]}</text>`,
      factions[index]
    )}`;
  });

  return `<svg class="council-fan" viewBox="0 0 ${FAN.width} ${FAN.height}" aria-hidden="true">
${segments.join("\n")}
              <text class="council-fan-number" x="${FAN.width / 2}" y="${FAN.height - 24}">${total}</text>
              <text x="${FAN.width / 2}" y="${FAN.height - 6}">Mitglieder</text>
            </svg>`;
}

/*
 * Fächer für die Karte auf der Übersicht. Die ganze Karte ist ein Link,
 * deshalb haben die Segmente keine eigenen.
 */
export function createOverviewFan({ factions, councilMembers }) {
  const seats = factions.map(
    ({ id }) => councilMembers.filter(({ factionId }) => factionId === id).length
  );
  const list = factions
    .map(({ shortName }, index) => `${escapeHtml(shortName)} ${seats[index]}`)
    .join(", ");

  return `            ${createFan(factions, seats, (content, faction) =>
    `<g ${factionStyle(faction)}>${content}</g>`
  )}
          <p class="overview-note">${councilMembers.length} Mitglieder in ${factions.length} Fraktionen<span class="visually-hidden">: ${list}</span></p>`;
}

export function createCouncilPage({
  people,
  factions,
  councilMembers,
  officials,
  committeeData,
  dutyData,
  agendaIds,
  motionData
}) {
  const { committees, composition, meeting, item, chairItem, term } =
    committeeData;
  const nameOf = (id) => escapeHtml(people.find((person) => person.id === id).name);
  const factionOf = (id) =>
    factions.find(
      (faction) =>
        faction.id ===
        councilMembers.find(({ personId }) => personId === id)?.factionId
    );
  const personLink = (id) => `<a href="#${id}">${nameOf(id)}</a>`;
  const sourceLink = (number, date = meeting) =>
    `<a href="sitzungen.html?sitzung=${date}#top-${number}">Beschluss vom ${germanDate(date)}, Punkt ${number}</a>`;
  const membersOf = (faction) =>
    councilMembers
      .filter(({ factionId }) => factionId === faction.id)
      .sort((first, second) => first.sortOrder - second.sortOrder);
  // Sitze eines Ausschusses je Fraktion, in der Reihenfolge der Fraktionen
  const byFaction = (ids) =>
    factions
      .map((faction) => ({
        faction,
        ids: ids.filter((id) => factionOf(id) === faction)
      }))
      .filter(({ ids: found }) => found.length > 0);
  const seats = factions.map((faction) => membersOf(faction).length);
  /*
   * Die Grafik ist Schmuck: Dieselben Links stehen darunter als Liste. Deshalb
   * sind die Segmente nur mit Maus und Finger erreichbar.
   */
  const fan = createFan(factions, seats, (content, faction) =>
    `<a href="#fraktion-${faction.id}" tabindex="-1" ${factionStyle(faction)}>${content}</a>`
  );
  const { women, men } = composition;
  const share = Math.round((women / (women + men)) * 100);

  const leaders = officials
    .filter(({ type, personId }) => LEADERSHIP.includes(type) && personId)
    .sort(
      (first, second) =>
        LEADERSHIP.indexOf(first.type) - LEADERSHIP.indexOf(second.type) ||
        first.shortLabel.localeCompare(second.shortLabel, "de")
    );

  const createLeader = ({ personId, office }) => {
    const faction = factionOf(personId);

    return `            <li${faction ? "" : ` id="${personId}"`}>
              ${ICON}
              <div>
                <strong>${faction ? personLink(personId) : nameOf(personId)}</strong>
                <span>${escapeHtml(office)}</span>
                <small>${faction ? `${escapeHtml(faction.shortName)}-Fraktion` : "Vorsitz im Stadtrat"}</small>
              </div>
            </li>`;
  };

  const overview = `    <section class="council-map" aria-labelledby="overviewTitle">
      <h2 id="overviewTitle">So hängt es zusammen</h2>
      <div class="council-map-parts">
        <div class="council-map-part council-map-leaders">
          <h3 id="stadtspitze">Stadtspitze</h3>
          <p>Der Oberbürgermeister leitet die Sitzungen und stimmt mit ab.</p>
          <ul role="list">
${leaders.map(createLeader).join("\n")}
          </ul>
        </div>
        <div class="council-map-part">
          <h3><a href="#fraktionen">Stadtrat</a></h3>
          <p>${councilMembers.length} gewählte Mitglieder in ${factions.length} Fraktionen. Alle haben je eine Stimme.</p>
            ${fan}
          <ul class="council-fan-legend" role="list">
${factions
  .map((faction) => {
    const count = membersOf(faction).length;

    return `            <li ${factionStyle(faction)}><a href="#fraktion-${faction.id}"><span class="faction-tag">${escapeHtml(faction.shortName)}</span> ${count}</a></li>`;
  })
  .join("\n")}
          </ul>
          <p class="person-note">Geordnet nach Größe der Fraktionen. Wo sie im Saal sitzen, zeigt der <a href="sitzplan.html">Sitzplan</a>.</p>
          <p class="council-share"><strong>${women} Frauen und ${men} Männer</strong>, Frauenanteil ${share}&nbsp;%</p>
          <p class="person-note">Ohne den Oberbürgermeister, nach den Bezeichnungen im ${sourceLink(item)}</p>
        </div>
        <div class="council-map-part">
          <h3><a href="#ausschuesse">Ausschüsse</a></h3>
          <p>Der Stadtrat bestellt sie aus seinen Mitgliedern.</p>
          <ul class="committee-list" role="list">
${committees
  .map(
    ({ id, name, members }) =>
      `            <li>${committeeIcon(id)}<div><a href="#ausschuss-${id}">${escapeHtml(name)}</a><small>${countText(members.length, "Mitglied", "Mitglieder")}<span data-committee-short="${id}"></span></small></div></li>`
  )
  .join("\n")}
          </ul>
        </div>
      </div>
    </section>`;

  const createMember = ({ personId, office }) => {
    const seats = committees.filter(({ members }) => members.includes(personId));
    const deputies = committees.filter(({ deputies: list }) =>
      Object.values(list).flat().includes(personId)
    );
    const duties = dutyData.duties.flatMap((duty) =>
      duty.entries
        .filter(
          (entry) =>
            entry.personId === personId || entry.deputies.includes(personId)
        )
        .map((entry) => {
          const text = entry.label
            ? `${duty.entryPrefix} ${entry.label}`.trim()
            : duty.name;

          return `<li><a href="#aufgabe-${duty.id}">${escapeHtml(text)}</a>${
            entry.personId === personId ? "" : " <small>Vertretung</small>"
          }</li>`;
        })
    );
    // Der Platz im Saal gehört zum Sitzplan.
    const role = office.replace(/, Platz bei der Stadtspitze$/, "");
    const roleIn = ({ id, chair, deputyChair, name }) =>
      `<li><a href="#ausschuss-${id}">${escapeHtml(name)}</a>${
        personId === chair
          ? " <small>Vorsitz</small>"
          : personId === deputyChair
            ? " <small>stellvertretender Vorsitz</small>"
            : ""
      }</li>`;

    return `          <li class="person-card" id="${personId}">
            ${ICON}
            <div>
              <h4>${nameOf(personId)}</h4>
${role ? `              <p>${escapeHtml(role)}</p>\n` : ""}${
  seats.length > 0
    ? `              <ul class="person-committees" role="list" aria-label="Ausschüsse">${seats.map(roleIn).join("")}</ul>\n`
    : ""
}${
  deputies.length > 0
    ? `              <p class="person-note">Vertretung: ${deputies.map(({ name }) => escapeHtml(name)).join(", ")}</p>\n`
    : ""
}${
  duties.length > 0
    ? `              <h5 id="aufgaben-${personId}">Weitere Aufgaben</h5>\n              <ul class="person-committees" role="list" aria-labelledby="aufgaben-${personId}">${duties.join("")}</ul>\n`
    : ""
}            </div>
          </li>`;
  };

  const factionList = `    <section aria-labelledby="fraktionen">
      <h2 id="fraktionen">Fraktionen und Mitglieder</h2>
${factions
  .map((faction) => {
    const members = membersOf(faction);

    return `      <section class="council-faction" ${factionStyle(faction)} aria-labelledby="fraktion-${faction.id}">
        <div class="council-faction-head">
          <h3 id="fraktion-${faction.id}"><span class="faction-tag">${escapeHtml(faction.shortName)}</span> ${escapeHtml(faction.name)}</h3>
          <p>${countText(members.length, "Mitglied", "Mitglieder")} · <a href="sitzungen.html#antrag=${faction.id}">Anträge der ${escapeHtml(faction.shortName)}-Fraktion</a></p>
        </div>
        <ul class="person-grid" role="list">
${members.map(createMember).join("\n")}
        </ul>
      </section>`;
  })
  .join("\n")}
    </section>`;

  const createCommittee = (committee) => {
    const { id, name, fullName, members, deputies, chair, deputyChair } = committee;
    const agendas = agendaIds
      .filter((agenda) => agenda.endsWith(`-${id}`) && agenda >= meeting)
      .sort()
      .reverse()
      .slice(0, AGENDA_COUNT);

    return `        <li class="committee-card" id="ausschuss-${id}">
          <h3>${committeeIcon(id)}<span>${escapeHtml(name)}</span></h3>
${fullName ? `          <p class="person-note">${escapeHtml(fullName)}</p>\n` : ""}          <p><strong>${countText(members.length, "Mitglied", "Mitglieder")}</strong></p>
          <dl>
${byFaction(members)
  .map(
    ({ faction, ids }) => `            <div>
              <dt ${factionStyle(faction)}><span class="faction-tag">${escapeHtml(faction.shortName)}</span></dt>
              <dd>${ids
                .map(
                  (personId) =>
                    personLink(personId) +
                    (personId === chair
                      ? " (Vorsitz)"
                      : personId === deputyChair
                        ? " (stellvertretender Vorsitz)"
                        : "")
                )
                .join(", ")}</dd>
            </div>`
  )
  .join("\n")}
          </dl>
          <details>
            <summary>Vertretungen</summary>
            <p class="person-note">Je Fraktion zuerst die erste, dann die zweite Vertretung</p>
            <dl>
${factions
  .filter((faction) => deputies[faction.id])
  .map(
    (faction) => `              <div>
                <dt ${factionStyle(faction)}><span class="faction-tag">${escapeHtml(faction.shortName)}</span></dt>
                <dd>${deputies[faction.id].map(personLink).join(", ")}</dd>
              </div>`
  )
  .join("\n")}
            </dl>
          </details>
          <p class="committee-next" data-committee="${id}" hidden></p>
          <p>${
            agendas.length > 0
              ? `Letzte Tagesordnungen: ${agendas
                  .map(
                    (agenda) =>
                      `<a href="sitzungen.html?sitzung=${agenda}#agenda">${germanDate(agenda.slice(0, 10))}</a>`
                  )
                  .join(", ")}`
              : "Seit der Bestellung ist hier noch keine Tagesordnung eingepflegt."
          }</p>
          <p class="person-note">Quelle: ${sourceLink(item)}${chair ? ` und ${sourceLink(chairItem)}` : ""}</p>
        </li>`;
  };

  const lordMayor = leaders.find(({ type }) => type === "lord-mayor");

  const createDutyEntry = ({ label, personId, deputies }) => {
    const faction = escapeHtml(factionOf(personId).shortName);

    return `            <li>${label ? `<strong>${escapeHtml(label)}:</strong> ` : ""}${personLink(personId)} (${faction})${
      deputies.length > 0
        ? `<small>Vertretung: ${deputies.map(personLink).join(", ")}</small>`
        : ""
    }</li>`;
  };

  const createDuty = (duty) => {
    const list = duty.ordered ? "ol" : "ul";

    return `        <li class="committee-card" id="aufgabe-${duty.id}">
          <h3>${escapeHtml(duty.name)}</h3>
${duty.note ? `          <p class="person-note">${escapeHtml(duty.note)}</p>\n` : ""}          <${list} class="duty-list"${duty.ordered ? "" : ' role="list"'}>
${duty.withLordMayor ? `            <li>${personLink(lordMayor.personId)} (${escapeHtml(lordMayor.office)})</li>\n` : ""}${duty.entries.map(createDutyEntry).join("\n")}
          </${list}>
          <p class="person-note">Quelle: ${sourceLink(duty.item, duty.meeting)}</p>
        </li>`;
  };

  // Bestellungen, deren Beschlusstext noch fehlt
  const missingDuties = dutyData.missing
    .map(
      (duty) => `
      <p class="person-note">Noch nicht eingepflegt: ${escapeHtml(duty.name)}. Der Stadtrat hat darüber am ${germanDate(duty.meeting)} beraten (<a href="sitzungen.html?sitzung=${duty.meeting}#top-${duty.item}">Punkt ${duty.item}</a>), der Beschlusstext mit den Namen fehlt hier noch.</p>`
    )
    .join("");

  return `${overview}

${factionList}

${createMotionSection({ ...motionData, factions, agendaIds })}

    <section aria-labelledby="ausschuesse">
      <h2 id="ausschuesse">Ausschüsse</h2>
      <p>Besetzung für die Wahlperiode ${term}, wie der Stadtrat sie am ${germanDate(meeting)} beschlossen hat. Spätere Änderungen erscheinen hier, sobald sie eingepflegt sind.</p>
      <p id="committeeDates" class="person-note" hidden></p>
      <ul class="committee-grid" role="list">
${committees.map(createCommittee).join("\n")}
      </ul>
    </section>

    <section aria-labelledby="aufgaben">
      <h2 id="aufgaben">Weitere Aufgaben</h2>
      <p>Der Stadtrat bestellt Mitglieder auch für Verbände, den Aufsichtsrat der Stadtwerke, Pflegschaften und Beiräte. Hier stehen nur die Ratsmitglieder und der Oberbürgermeister. Andere Personen, die in den Beschlüssen genannt sind, fehlen.</p>
      <ul class="committee-grid" role="list">
${dutyData.duties.map(createDuty).join("\n")}
      </ul>${missingDuties}
    </section>

    <section class="council-room" aria-labelledby="roomTitle">
      <h2 id="roomTitle">Im Sitzungssaal</h2>
      <p>
        Wo die Fraktionen, die Stadtspitze und die Gäste sitzen, zeigt der
        <a href="sitzplan.html">Sitzplan</a>.
      </p>
    </section>

    <section aria-labelledby="stand">
      <h2 id="stand">Stand und Korrekturen</h2>
      <p>
        Mitglieder, Fraktionen und Ausschüsse sind mit dem
        ${sourceLink(item)} abgeglichen.
        Ist jemand nachgerückt oder stimmt etwas nicht? Mit einem GitHub-Konto
        kannst du den
        <a href="${municipality.repositoryUrl}/issues/new/choose" target="_blank" rel="noopener noreferrer">Fehler auf GitHub melden</a>.
      </p>
    </section>`;
}

export function insertCouncil(html, content) {
  return html.replace(
    /( *<!-- Stadtrat: erzeugt [^\n]*-->\n)[\s\S]*?( *<!-- Ende Stadtrat -->)/,
    (_, start, end) => `${start}${content}\n${end}`
  );
}

export function readCouncilData() {
  const read = (path) =>
    JSON.parse(readFileSync(new URL(`data/${path}`, root), "utf8"));
  const readMeetings = (folder, ids) =>
    Object.fromEntries(ids.map((id) => [id, read(`${folder}/${id}.json`)]));
  const agendaIds = read("agendas/index.json");
  const resolutionIds = read("resolutions/index.json");
  const motions = read("faction-motions.json");
  const meetings = Object.keys(motions);

  return {
    people: read("people.json"),
    factions: read("factions.json"),
    councilMembers: read("council-members.json"),
    officials: read("officials.json"),
    committeeData: read("committee-members.json"),
    dutyData: read("council-duties.json"),
    agendaIds,
    motionData: {
      motions,
      outcomes: read("motion-outcomes.json"),
      agendas: readMeetings("agendas", meetings),
      resolutions: readMeetings(
        "resolutions",
        meetings.filter((id) => resolutionIds.includes(id))
      ),
      committeeNames: read("ui-texts.json").committees
    }
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = readCouncilData();

  for (const [page, create] of [
    [PAGE, createCouncilPage],
    ["index.html", createOverviewFan]
  ]) {
    const file = new URL(page, root);

    await writeFile(
      file,
      insertCouncil(await readFile(file, "utf8"), create(data))
    );
  }
}
