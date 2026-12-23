const initializedArchives = new WeakSet();
window.addEventListener('jconnect:life-archive', () => {
  initEventSection();
  initColumnSection();
});

(function () {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNewsEventsHub);
  } else {
    initNewsEventsHub();
  }
})();

function initNewsEventsHub() {
  initNewsSection();
  initEventSection();
  initNewsEventsToc();
  const news = document.querySelector('.news-events-hub');
  if (news && new URLSearchParams(location.search).get('section') === 'events' && !location.hash) {
    news.dataset.legacyArchive = 'events';
  }
  initColumnSection();
}

function isEnglishNewsHub() {
  return document.documentElement.lang === 'en';
}
function resultCount(total, count) {
  return window.JConnectListViews.resultCount(total, count);
}

function matchesHubText(card, keyword) {
  return !keyword || normalize([card.dataset.title || '', card.dataset.search || '', card.dataset.category || '', card.dataset.location || '', card.dataset.tags || '', card.textContent].join(' ')).includes(keyword);
}

function renderSectionEmptyState(container, { show, title, body, resetAttribute, showReset }) {
  if (!container) return;
  container.hidden = !show;
  if (!show) {
    container.replaceChildren();
    return;
  }

  const heading = document.createElement("h3");
  heading.textContent = title;
  const description = document.createElement("p");
  description.textContent = body;
  const children = [heading, description];

  if (showReset) {
    const actions = document.createElement("div");
    actions.className = "news-events-empty-actions";
    const button = document.createElement("button");
    button.className = "living-reset-button news-events-reset";
    button.type = "button";
    button.setAttribute(resetAttribute, "");
    button.textContent = isEnglishNewsHub() ? "Clear filters" : "絞り込みを解除";
    actions.append(button);
    children.push(actions);
  }

  container.replaceChildren(...children);
}

function mountNewsBookmarks(grid) {
  const english = isEnglishNewsHub();
  for (const link of grid.querySelectorAll('.news-card-link')) {
    if (link.closest('.news-card').querySelector('.news-save')) continue;
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'news-save';
    control.dataset.jcrBookmark = link.href;
    control.setAttribute('aria-pressed', 'false');
    control.setAttribute('aria-label', english ? 'Save this article' : '記事を保存する');
    control.textContent = '☆';
    link.closest('.news-card').append(control);
  }
}

function initNewsSection() {
  const hub = document.querySelector("[data-news-hub]");
  const grid = document.getElementById("newsGrid");
  if (!hub || !grid) return;
  mountNewsBookmarks(grid);

  const empty = hub.querySelector("[data-news-empty]");
  const count = hub.querySelector("[data-news-count]");
  const search = hub.querySelector("#newsSearch");
  const period = hub.querySelector("#newsPeriodFilter");
  let category = "all";
  const cards = Array.from(grid.querySelectorAll("[data-news-card]"));
  const totalCount = cards.length;

  setupViewToggle(hub.querySelector('[data-view-toggle="news"]'), grid);

  function activeFilters() {
    return {
      keyword: normalize(search ? search.value : ""),
      category,
      period: period.value
    };
  }

  function hasActiveFilter(state) {
    return Boolean(state.keyword)
      || state.category !== "all"
      || state.period !== "all";
  }

  const topics = window.JConnectListViews.topicFilters(search, [
    ['Deutschlandticket', 'Deutschlandticket'], ['鉄道', 'Train'], ['税金', 'Tax'],
    ['健康保険', 'Health insurance'], ['住宅手当', 'Wohngeld'], ['NRW', 'NRW']
  ], resetNewsFilters);
  const index = new Map(cards.map(card => [card, normalize([
    card.dataset.title, card.dataset.search, card.dataset.newsCategory, card.textContent
  ].join(' '))]));
  function containsWords(card, words) {
    return words.every(word => index.get(card).includes(word));
  }
  function newsMatches(card, state) {
    return (state.category === "all" || (["admin", "transport", "economy", "politics", "community"].includes(state.category)
        ? card.dataset.newsTopic === state.category
        : matchesToken(card.dataset.newsCategory, state.category)))
      && window.JConnectListViews.matchesPeriod(card.dataset.newsDate, state.period);
  }

  function updateNews() {
    const state = activeFilters();
    const available = cards.filter(card => newsMatches(card, state));
    const words = state.keyword.trim().split(/\s+/);
    const filtered = available.filter(card => containsWords(card, words));
    topics(term => {
      const parts = normalize(term).split(/\s+/);
      return available.some(card => containsWords(card, parts));
    }, Boolean(state.keyword.trim()) || state.period !== 'all', filtered.length > 0);

    cards.forEach((card) => setCardVisibility(card, filtered.includes(card)));

    const hasFilters = hasActiveFilter(state);
    if (count) {
      count.textContent = totalCount
        ? resultCount(totalCount, filtered.length)
        : isEnglishNewsHub() ? "No news articles are currently available." : "現在公開中のニュース解説はありません。";
    }

    const showEmpty = totalCount === 0 || filtered.length === 0;
    grid.hidden = showEmpty && totalCount === 0;
    renderSectionEmptyState(empty, {
      show: showEmpty,
      title: totalCount === 0 || !hasFilters
        ? (isEnglishNewsHub() ? "No news articles are currently available" : "現在公開中のニュース解説はありません")
        : (isEnglishNewsHub() ? "No matching news articles" : "条件に合うニュースはありません"),
      body: totalCount === 0 || !hasFilters
        ? (isEnglishNewsHub() ? "For practical advice, visit the living guides." : "生活情報や注意点は、生活・手続きガイドからも確認できます。")
        : (isEnglishNewsHub() ? "Try a broader search or clear the filters." : "条件を少し広げるか、絞り込みを解除してください。"),
      resetAttribute: "data-news-empty-reset",
      showReset: totalCount > 0 && hasFilters
    });
  }

  function readCategory() {
    const params = new URLSearchParams(location.search);
    const requested = params.get("news_category");
    category = requested && (["admin", "transport", "economy", "politics", "community"].includes(requested)
      || cards.some(card => matchesToken(card.dataset.newsCategory, requested))) ? requested : "all";
    const requestedPeriod = params.get("period");
    period.value = [...period.options].some(option => option.value === requestedPeriod) ? requestedPeriod : "all";
    updateNews();
  }
  function resetNewsFilters() {
    search.value = "";
    period.value = "all";
    writePeriod();
  }
  function writePeriod() {
    const url = new URL(location.href);
    if (period.value === "all") url.searchParams.delete("period");
    else url.searchParams.set("period", period.value);
    history.replaceState(history.state, "", url);
    updateNews();
  }

  search.addEventListener("input", updateNews);
  period.addEventListener("change", writePeriod);
  if (empty) empty.addEventListener("click", (event) => {
    if (event.target.closest("[data-news-empty-reset]")) resetNewsFilters();
  });

  window.addEventListener('popstate', readCategory);
  window.addEventListener('jconnect:header-filter', readCategory);
  readCategory();
}

function initEventSection() {
  const hub = document.querySelector("[data-events-hub]");
  const grid = document.getElementById("eventArticleGrid");
  if (!hub || !grid || initializedArchives.has(grid)) return;
  initializedArchives.add(grid);

  const empty = hub.querySelector("[data-events-empty]");
  const count = hub.querySelector("[data-event-count]");
  const reset = hub.querySelector("[data-event-reset]");
  const search = hub.querySelector("[data-event-search]");
  const filters = Array.from(hub.querySelectorAll("[data-event-filter]"));
  const cards = Array.from(grid.querySelectorAll("[data-events-card]"));
  const totalCount = cards.length;

  setupViewToggle(hub.querySelector('[data-view-toggle="events"]'), grid);

  const metadataNotice = hub.querySelector("#eventMetadataNotice");
  const metadataFields = { format: "eventFormat", language: "eventLanguage", price: "eventPrice" };
  let unavailable = false;
  for (const filter of filters) {
    const field = metadataFields[filter.dataset.eventFilter];
    if (!field || cards.some((card) => card.dataset[field]?.trim())) continue;
    filter.value = "all";
    filter.disabled = true;
    if (metadataNotice && totalCount) filter.setAttribute("aria-describedby", metadataNotice.id);
    unavailable = true;
  }
  if (metadataNotice) metadataNotice.hidden = !unavailable || totalCount === 0;

  function activeFilters() {
    return {
      keyword: normalize(search ? search.value : ""),
      period: valueOf(hub.querySelector("#eventPeriodFilter")),
      area: valueOf(hub.querySelector("#eventAreaFilter")),
      category: valueOf(hub.querySelector("#eventCategoryFilter")),
      format: valueOf(hub.querySelector("#eventFormatFilter")),
      language: valueOf(hub.querySelector("#eventLanguageFilter")),
      price: valueOf(hub.querySelector("#eventPriceFilter"))
    };
  }

  function hasActiveFilter(state) {
    return Boolean(state.keyword)
      || state.period !== "all"
      || state.area !== "all"
      || state.category !== "all"
      || state.format !== "all"
      || state.language !== "all"
      || state.price !== "all";
  }

  function eventMatches(card, state, today) {
    return matchesHubText(card, state.keyword)
      && matchesEventPeriod(card.dataset.eventPeriods || card.dataset.eventDate, state.period, today)
      && matchesToken(card.dataset.eventArea, state.area)
      && matchesToken(card.dataset.eventCategory, state.category)
      && matchesToken(card.dataset.eventFormat, state.format)
      && matchesToken(card.dataset.eventLanguage, state.language)
      && matchesToken(card.dataset.eventPrice, state.price);
  }

  function updateEvents() {
    const state = activeFilters();
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
    const visibleCards = cards.filter((card) => eventMatches(card, state, today));

    cards.forEach((card) => setCardVisibility(card, visibleCards.includes(card)));

    if (count) count.textContent = resultCount(totalCount, visibleCards.length);
    const hasFilters = hasActiveFilter(state);
    const showEmpty = visibleCards.length === 0;
    renderSectionEmptyState(empty, {
      show: showEmpty,
      title: totalCount === 0
        ? (isEnglishNewsHub() ? "No events are currently listed" : "現在公開中のイベント情報はありません")
        : (isEnglishNewsHub() ? "No matching events" : "条件に合うイベントはありません"),
      body: totalCount === 0
        ? (isEnglishNewsHub() ? "New listings appear here as they are published." : "新しいイベント情報が公開されたときに、この一覧へ追加されます。")
        : (isEnglishNewsHub() ? "Try a broader search or clear the filters." : "条件を少し広げるか、絞り込みを解除してください。"),
      resetAttribute: "data-event-empty-reset",
      showReset: totalCount > 0 && hasFilters
    });
  }

  function resetEventFilters() {
    if (search) search.value = "";
    filters.forEach((filter) => { filter.value = "all"; });
    updateEvents();
  }

  if (search) search.addEventListener("input", updateEvents);
  filters.forEach((filter) => filter.addEventListener("change", updateEvents));
  if (reset) reset.addEventListener("click", resetEventFilters);
  if (empty) empty.addEventListener("click", (event) => {
    if (event.target.closest("[data-event-empty-reset]")) resetEventFilters();
  });
  updateEvents();
}

function initNewsEventsToc() {
  const toc = document.querySelector(".news-events-toc");
  if (!toc) return;

  const links = Array.from(toc.querySelectorAll('a[href="#news"], a[href="#events"]'));
  const linkById = new Map(links.map((link) => [(link.getAttribute("href") || "").slice(1), link]));
  const sections = ["news", "events"].map((id) => document.getElementById(id)).filter(Boolean);
  if (!links.length || !sections.length) return;

  let ticking = false;

  function setActive(id) {
    links.forEach((link) => {
      link.classList.toggle("is-active", link === linkById.get(id));
    });
  }

  function activeSectionId() {
    const offset = Math.max(120, Math.min(window.innerHeight * 0.35, 220));
    return sections.reduce((current, section) => (
      section.getBoundingClientRect().top <= offset ? section.id : current
    ), sections[0].id);
  }

  function updateActiveSection() {
    setActive(activeSectionId());
    ticking = false;
  }

  function requestActiveSectionUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateActiveSection);
  }

  links.forEach((link) => {
    link.addEventListener("click", () => {
      const id = (link.getAttribute("href") || "").slice(1);
      if (linkById.has(id)) setActive(id);
      window.setTimeout(requestActiveSectionUpdate, 300);
    });
  });

  window.addEventListener("hashchange", () => {
    if (linkById.has(window.location.hash.slice(1))) {
      setActive(window.location.hash.slice(1));
    }
    window.setTimeout(requestActiveSectionUpdate, 100);
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(requestActiveSectionUpdate, {
      rootMargin: "-20% 0px -55% 0px",
      threshold: [0, 0.1, 0.35, 0.6]
    });
    sections.forEach((section) => observer.observe(section));
  } else {
    window.addEventListener("scroll", requestActiveSectionUpdate, { passive: true });
    window.addEventListener("resize", requestActiveSectionUpdate);
  }

  const initialId = linkById.has(window.location.hash.slice(1)) ? window.location.hash.slice(1) : "news";
  setActive(initialId);
  window.setTimeout(requestActiveSectionUpdate, initialId === "events" ? 150 : 0);
}

function setupViewToggle(toggle, container) {
  if (!toggle || !container) return;
  window.JConnectListViews.initializeCards(container);
  window.JConnectListViews.bind(toggle, container);
}

function setCardVisibility(card, isVisible) {
  card.hidden = !isVisible;
  card.classList.toggle("is-filtered-out", !isVisible);
  card.setAttribute("aria-hidden", isVisible ? "false" : "true");
}

function matchesToken(value, selected) {
  if (!selected || selected === "all") return true;
  return String(value || "").split(/\s+/).filter(Boolean).includes(selected);
}

function matchesEventPeriod(value, selected, today) {
  if (!selected || selected === "all") return true;
  if (!value) return false;
  const ranges = value.split(" ").map((period) => {
    const [start, end = start] = period.split("/");
    return { start, end };
  });

  if (selected === "upcoming") return ranges.some(({ end }) => end >= today);
  if (selected === "past") return ranges.every(({ end }) => end < today);
  if (selected === "week") {
    const monday = new Date(`${today}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    const first = monday.toISOString().slice(0, 10);
    const last = sunday.toISOString().slice(0, 10);
    return ranges.some(({ start, end }) => start <= last && end >= first);
  }
  if (selected === "month") {
    const month = today.slice(0, 7);
    return ranges.some(({ start, end }) => start.slice(0, 7) <= month && end.slice(0, 7) >= month);
  }
  return true;
}

function parseDateValue(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function valueOf(element) {
  return element ? element.value || "all" : "all";
}

function normalize(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}

function initColumnSection() {
  const grid = document.getElementById('columnGrid');
  if (!grid || initializedArchives.has(grid)) return;
  mountNewsBookmarks(grid);
  initializedArchives.add(grid);
  setupViewToggle(document.querySelector('[data-view-toggle="columns"]'), grid);
}
