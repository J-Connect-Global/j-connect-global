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
}

function isEnglishNewsHub() {
  return document.documentElement.lang === 'en';
}
function resultCount(total, count) {
  return isEnglishNewsHub() ? `Showing ${count} of ${total}` : `${total}件中${count}件を表示しています`;
}

function matchesHubText(card, keyword) {
  return !keyword || normalize(card.dataset.search + ' ' + card.textContent).includes(keyword);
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

function initNewsSection() {
  const hub = document.querySelector("[data-news-hub]");
  const grid = document.getElementById("newsGrid");
  if (!hub || !grid) return;

  const empty = hub.querySelector("[data-news-empty]");
  const count = hub.querySelector("[data-news-count]");
  const reset = hub.querySelector("[data-news-reset]");
  const search = hub.querySelector("#newsSearch");
  const filters = Array.from(hub.querySelectorAll("[data-news-filter]"));
  const cards = Array.from(grid.querySelectorAll("[data-news-card]"));
  const totalCount = cards.length;

  setupViewToggle(hub.querySelector('[data-view-toggle="news"]'), grid);
  setupLinkedCards(cards, (card) => {
    const link = card.querySelector('a[href]');
    return link ? link.getAttribute("href") : "";
  });

  function activeFilters() {
    return {
      keyword: normalize(search ? search.value : ""),
      category: valueOf(hub.querySelector("#newsCategoryFilter")),
      area: valueOf(hub.querySelector("#newsAreaFilter")),
      type: valueOf(hub.querySelector("#newsTypeFilter")),
      period: valueOf(hub.querySelector("#newsPeriodFilter"))
    };
  }

  function hasActiveFilter(state) {
    return Boolean(state.keyword)
      || state.category !== "all"
      || state.area !== "all"
      || state.type !== "all"
      || state.period !== "all";
  }

  function newsMatches(card, state) {
    return matchesHubText(card, state.keyword)
      && matchesToken(card.dataset.newsCategory, state.category)
      && matchesToken(card.dataset.newsArea, state.area)
      && matchesToken(card.dataset.newsType, state.type)
      && matchesNewsPeriod(card.dataset.newsDate, state.period);
  }

  function updateNews() {
    const state = activeFilters();
    const filtered = cards.filter((card) => newsMatches(card, state));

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

  const categoryFilter = hub.querySelector('#newsCategoryFilter');
  function readCategory() {
    const category = new URLSearchParams(location.search).get('news_category');
    categoryFilter.value = [...categoryFilter.options].some(option => option.value === category) ? category : 'all';
    updateNews();
  }
  function writeCategory() {
    const url = new URL(location.href);
    if (categoryFilter.value === 'all') url.searchParams.delete('news_category');
    else url.searchParams.set('news_category', categoryFilter.value);
    history.replaceState(history.state, '', url);
    window.dispatchEvent(new Event('jconnect:header-filter'));
    updateNews();
  }
  function resetNewsFilters() {
    if (search) search.value = "";
    filters.forEach((filter) => { filter.value = "all"; });
    writeCategory();
  }

  if (search) search.addEventListener("input", updateNews);
  filters.forEach(filter => filter.addEventListener('change', filter === categoryFilter ? writeCategory : updateNews));
  if (reset) reset.addEventListener("click", resetNewsFilters);
  if (empty) empty.addEventListener("click", (event) => {
    if (event.target.closest("[data-news-empty-reset]")) resetNewsFilters();
  });

  window.addEventListener('popstate', readCategory);
  readCategory();
}

function initEventSection() {
  const hub = document.querySelector("[data-events-hub]");
  const grid = document.getElementById("eventArticleGrid");
  if (!hub || !grid) return;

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
  const active = toggle.querySelector('[aria-pressed="true"]');
  window.JConnectListViews.bind(toggle, container, active?.dataset.viewMode);
}

function setupLinkedCards(cards, getHref) {
  cards.forEach((card) => {
    const href = getHref(card);
    if (!href) return;
    card.setAttribute("role", "link");
    card.setAttribute("tabindex", "0");
    if (!card.getAttribute("aria-label")) {
      const heading = card.querySelector("h3")?.textContent.trim();
      card.setAttribute("aria-label", heading || card.dataset.title || card.textContent.trim());
    }

    card.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.target.closest("a, button, input, select, textarea, label, [role='button']")) return;
      window.location.href = href;
    });

    card.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.target.closest("a, button, input, select, textarea, label, [role='button']")) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      window.location.href = href;
    });
  });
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

function matchesNewsPeriod(value, selected) {
  if (!selected || selected === "all") return true;
  const date = parseComparableDate(value);
  if (!date) return false;
  const days = Number(selected);
  if (!Number.isFinite(days)) return true;
  const now = startOfDay(new Date());
  const start = new Date(now);
  start.setDate(now.getDate() - days);
  return date >= start && date <= now;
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

function parseComparableDate(value) {
  const parsed = parseDateValue(value);
  if (!parsed) return null;
  return startOfDay(new Date(`${parsed}T00:00:00`));
}

function startOfDay(value) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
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

setupViewToggle(document.querySelector('[data-view-toggle="columns"]'), document.getElementById("columnGrid"));
