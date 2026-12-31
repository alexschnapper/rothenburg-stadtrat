/*
 * Neuigkeiten aus data/news.json: alle nach Tagen auf neuigkeiten.html, die
 * neuesten drei auf der Übersicht. Nutzt site.js.
 */
const NEWS_AREAS = {
  sessions: "Sitzungen",
  budget: "Haushalt",
  council: "Stadtrat",
  seatmap: "Sitzplan",
  website: "Website"
};
const NEWS_OVERVIEW_COUNT = 3;

// "2026-12-30" ist ein Kalendertag, unabhängig von der Zeitzone.
const formatNewsDate = (date, options) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("de-DE", {
    timeZone: "UTC",
    ...options
  });

function createNewsLink({ title, href }) {
  const link = createElement("a", "", title);

  link.href = href;

  return link;
}

function createNewsDay(date, entries) {
  const time = createElement(
    "time",
    "",
    formatNewsDate(date, { day: "numeric", month: "long", year: "numeric" })
  );
  const list = createElement(
    "ul",
    "news-list",
    ...entries.map((entry) =>
      createElement(
        "li",
        "",
        createElement("p", "news-area", NEWS_AREAS[entry.area]),
        createElement("h3", "", createNewsLink(entry)),
        createElement("p", "", entry.text)
      )
    )
  );

  time.dateTime = date;
  list.setAttribute("role", "list");

  return createElement("section", "", createElement("h2", "", time), list);
}

function renderNews(news) {
  const dates = [...new Set(news.map(({ date }) => date))];

  document.getElementById("newsList").append(
    ...dates.map((date) =>
      createNewsDay(date, news.filter((entry) => entry.date === date))
    )
  );
}

// Block neben der Überschrift, der Tag des neuesten Eintrags steht im Kopf.
function renderNewsOverview(news) {
  const [{ date }] = news;
  const time = createElement(
    "time",
    "",
    formatNewsDate(date, { day: "2-digit", month: "2-digit", year: "numeric" })
  );

  time.dateTime = date;
  document.getElementById("overviewNewsDate").append(time);
  document.getElementById("overviewNewsList").append(
    ...news
      .slice(0, NEWS_OVERVIEW_COUNT)
      .map((entry) =>
        createElement(
          "li",
          "",
          createElement("span", "news-area", NEWS_AREAS[entry.area]),
          " ",
          createNewsLink(entry)
        )
      )
  );
  document.getElementById("overviewNews").hidden = false;
}

loadJson("data/news.json")
  .then(document.getElementById("newsList") ? renderNews : renderNewsOverview)
  .catch((error) => {
    console.warn(error);
    // Auf der Übersicht bleibt der Bereich nur ausgeblendet.
    document.getElementById("newsError")?.removeAttribute("hidden");
  });
