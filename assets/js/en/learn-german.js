const phraseCards = Array.from(document.querySelectorAll("[data-learn-article-card]"));
const phraseSearchInput = document.getElementById("articleSearch");
const phraseFilterFields = ["situation", "goal", "level", "skill"];
const sceneFilter = document.querySelector("[data-phrase-search]");
const learningControls = Array.from(document.querySelectorAll("[data-phrase-options] select"));
const phrasePeriod = document.getElementById("phrasePeriodFilter");
const sceneGrid = document.getElementById("scene-cards");
const featuredSceneCards = Array.from(sceneGrid?.querySelectorAll(".scene-card") || []);
const phraseFilterStatus = document.getElementById("articleFilterStatus");
const phraseFilterReset = document.getElementById("articleFilterReset");
const phraseEmpty = document.getElementById("articleEmpty");
const phraseEmptyActions = Array.from(document.querySelectorAll("[data-empty-command]"));
const selectedFilterChips = document.getElementById("selectedFilterChips");
const learnViewToggles = Array.from(document.querySelectorAll("[data-learn-view-toggle]"));

const resourceCards = Array.from(document.querySelectorAll("[data-resource-article-card]"));
const resourceSearchInput = document.getElementById("resourceSearch");
const resourceFilterFields = ["skill", "format", "level", "price"];
const resourceFilterButtons = Array.from(document.querySelectorAll("[data-resource-filter]"));
const resourceFilterStatus = document.getElementById("resourceFilterStatus");
const resourceFilterReset = document.getElementById("resourceFilterReset");
const resourceEmpty = document.getElementById("resourceEmpty");
const resourceFilterToggle = document.getElementById("resourceFilterToggle");
const resourceFilterPanel = document.getElementById("resourceFilterPanel");
const resourceFilterGroups = Array.from(document.querySelectorAll("[data-resource-filter-group]"));

let phraseFilterState = {
  query: "",
  situation: "all",
  level: "all",
  skill: "all",
  goal: "all"
};

let resourceFilterState = {
  query: "",
  skill: "all",
  format: "all",
  level: "all",
  price: "all"
};

const phraseFilterLabels = {
  situation: {
    "phone,appointment": "Phone calls and appointments",
    "medical,pharmacy": "Doctors and pharmacies",
    "administration,anmeldung": "Public offices and Anmeldung",
    "housing,landlord": "Landlords and housing",
    "kita,school": "Kita and school",
    "work,business-email": "Work and business email",
    "bank,insurance": "Banking and insurance",
    shopping: "Shopping",
    parenting: "Parenting",
    travel: "Travel"
  },
  level: { A1: "A1", A2: "A2", B1: "B1", B2: "B2" },
  skill: { speaking: "Speaking", listening: "Listen", reading: "Reading", writing: "Writing" },
  goal: {
    "new-arrival": "New to Germany",
    employment: "Looking for work",
    "housing-contract": "Renting a home",
    healthcare: "Visiting a doctor",
    parenting: "Raising children",
    "school-kita": "Finding a school or Kita"
  }
};

const resourceFilterLabels = {
  skill: {
    speaking: "Speaking",
    listening: "Listen",
    reading: "Reading",
    writing: "Writing"
  },
  format: {
    app: "App",
    video: "Video",
    website: "Website",
    course: "Course",
    exam: "Exam preparation"
  },
  level: {
    A1: "A1",
    A2: "A2",
    B1: "B1",
    B2plus: "B2 and above"
  },
  price: {
    free: "Free",
    freemium: "Partly free",
    paid: "Paid"
  }
};

function hydratePhraseFiltersFromUrl() {
  if (!phraseCards.length) return;
  const params = new URLSearchParams(window.location.search);
  for (const field of phraseFilterFields) {
    phraseFilterState[field] = normalizeFilterValue(field, params.get(field) || "all", phraseFilterLabels);
  }
  phraseFilterState.query = (params.get("article_q") || "").trim().toLowerCase();
  if (phraseSearchInput) phraseSearchInput.value = phraseFilterState.query;
  if (phrasePeriod) {
    const requestedPeriod = params.get("period");
    phrasePeriod.value = [...phrasePeriod.options].some(option => option.value === requestedPeriod) ? requestedPeriod : "all";
  }
  applyPhraseFilters({ updateUrl: false });
}

function getPhraseFilterState() {
  phraseFilterState.query = (phraseSearchInput?.value || "").trim().toLowerCase();
  return { ...phraseFilterState, period: phrasePeriod?.value || "all" };
}

function applyPhraseFilters({ updateUrl = true } = {}) {
  if (!phraseCards.length) return;
  const state = getPhraseFilterState();
  let visibleCount = 0;

  for (const card of phraseCards) {
    const matches = phraseMatches(card, state);
    setCardVisible(card, matches);
    if (matches) visibleCount += 1;
  }

  updatePhraseFilterState(state, visibleCount);
  if (updateUrl) updatePhraseUrl(state);
}

function phraseMatches(card, state) {
  const searchText = String(card.dataset.search || "").normalize("NFKC").toLowerCase();
  const keywords = state.query.normalize("NFKC").split(/\s+/).filter(Boolean);
  return (
    keywords.every(word => searchText.includes(word)) &&
    window.JConnectListViews.matchesPeriod(card.querySelector("time")?.dateTime, state.period) &&
    matchesFilterValue(card.dataset.situation, state.situation) &&
    matchesFilterValue(card.dataset.goal, state.goal) &&
    matchesFilterValue(card.dataset.level, state.level) &&
    matchesFilterValue(card.dataset.skill, state.skill)
  );
}

function updatePhraseFilterState(state, visibleCount) {
  const hasActiveFilter = state.period !== "all" || hasActiveFilterState(state, phraseFilterFields);

  if (phraseFilterStatus) {
    phraseFilterStatus.textContent = window.JConnectListViews.resultCount(phraseCards.length, visibleCount);
  }

  for (const control of learningControls) control.value = state[control.name] || "all";
  updateSceneCards(hasActiveFilter);
  renderSelectedFilterChips(state);
  if (phraseEmpty) phraseEmpty.hidden = visibleCount !== 0;
  if (phraseFilterReset) phraseFilterReset.disabled = !hasActiveFilter;
}

function updateSceneCards(hasActiveFilter) {
  if (!sceneGrid) return;
  if (!hasActiveFilter) {
    sceneGrid.replaceChildren(...featuredSceneCards);
    return;
  }
  const visibleCards = phraseCards.filter(card => !card.hidden);
  if (!visibleCards.length) {
    const message = document.createElement("p");
    message.className = "scene-no-results";
    message.textContent = "No phrases match. Try changing the level or situation.";
    sceneGrid.replaceChildren(message);
    return;
  }
  const sorted = [
    ...featuredSceneCards.map(scene => visibleCards.find(card => card.querySelector("a").href === scene.href)).filter(Boolean),
    ...visibleCards
  ];
  const result = [...new Set(sorted)].map(card => {
    const featured = featuredSceneCards.find(scene => scene.href === card.querySelector("a").href);
    if (featured) return featured;
    const link = document.createElement("a");
    link.className = "scene-card";
    link.href = card.querySelector("a").href;
    const image = card.querySelector("img");
    const media = document.createElement("div");
    media.className = "scene-photo";
    if (image) media.append(image.cloneNode());
    const copy = document.createElement("div");
    copy.className = "scene-copy";
    const title = document.createElement("h3");
    title.textContent = card.dataset.title;
    const detail = document.createElement("p");
    detail.textContent = `${card.dataset.category} · ${card.dataset.level.split(" ").join(" / ")}`;
    copy.append(title, detail);
    link.append(media, copy);
    return link;
  });
  sceneGrid.replaceChildren(...result);
}

function updatePhraseUrl(state) {
  if (!window.history?.replaceState) return;
  const url = new URL(window.location.href);
  for (const key of ["situation", "goal", "level", "skill", "duration", "article_q"]) {
    url.searchParams.delete(key);
  }
  for (const key of phraseFilterFields) {
    if (state[key] && state[key] !== "all") url.searchParams.set(key, state[key]);
  }
  if (state.query) url.searchParams.set("article_q", state.query);
  if (state.period === "all") url.searchParams.delete("period");
  else url.searchParams.set("period", state.period);
  window.history.replaceState(window.history.state, "", url);
}

function removePhraseFilter(field) {
  if (field === "query") {
    phraseFilterState.query = "";
    if (phraseSearchInput) phraseSearchInput.value = "";
  } else if (phraseFilterFields.includes(field)) {
    phraseFilterState[field] = "all";
  }
  applyPhraseFilters();
}

function resetPhraseFilters() {
  if (phraseSearchInput) phraseSearchInput.value = "";
  if (phrasePeriod) phrasePeriod.value = "all";
  phraseFilterState = {
    query: "",
    situation: "all",
    level: "all",
    skill: "all",
    goal: "all"
  };
  applyPhraseFilters();
}

function renderSelectedFilterChips(state) {
  if (!selectedFilterChips) return;
  const chips = [];

  for (const field of phraseFilterFields) {
    if (!state[field] || state[field] === "all") continue;
    const label = getFilterLabel(field, state[field], phraseFilterLabels);
    chips.push(`<button class="learn-selected-chip" type="button" data-chip-remove="${escapeAttribute(field)}">${escapeHtml(label)} <span aria-hidden="true">×</span></button>`);
  }

  selectedFilterChips.innerHTML = chips.join("");
}

function getResourceFilterState() {
  resourceFilterState.query = (resourceSearchInput?.value || "").trim().toLowerCase();
  return { ...resourceFilterState };
}

function applyResourceFilters({ scroll = false } = {}) {
  if (!resourceCards.length) return;
  const state = getResourceFilterState();
  let visibleCount = 0;

  for (const card of resourceCards) {
    const matches = resourceMatches(card, state);
    setCardVisible(card, matches);
    if (matches) visibleCount += 1;
  }

  updateResourceFilterState(state, visibleCount);
  if (scroll) document.getElementById("learning-resources")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resourceMatches(card, state) {
  const searchText = String(card.dataset.search || "").normalize("NFKC").toLowerCase();
  const keywords = state.query.normalize("NFKC").split(/\s+/).filter(Boolean);
  return (
    keywords.every(word => searchText.includes(word)) &&
    window.JConnectListViews.matchesPeriod(card.querySelector("time")?.dateTime, state.period) &&
    matchesFilterValue(card.dataset.resourceSkill, state.skill) &&
    matchesFilterValue(card.dataset.resourceFormat, state.format) &&
    matchesFilterValue(card.dataset.resourceLevel, state.level) &&
    matchesFilterValue(card.dataset.resourcePrice, state.price)
  );
}

function updateResourceFilterState(state, visibleCount) {
  const hasActiveFilter = hasActiveFilterState(state, resourceFilterFields);

  if (resourceFilterStatus) {
    resourceFilterStatus.textContent = hasActiveFilter
      ? `${resourceCards.length} in total, ${visibleCount} shown.`
      : `Showing all ${resourceCards.length} resources.`;
  }

  if (resourceEmpty) resourceEmpty.hidden = visibleCount !== 0;
  if (resourceFilterReset) resourceFilterReset.disabled = !hasActiveFilter;

  for (const button of resourceFilterButtons) {
    const field = button.dataset.resourceFilter;
    const value = button.dataset.filterValue || "all";
    const active = field && sameFilterValue(state[field], value);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  }
}

function setResourceFilter(field, value) {
  if (!resourceFilterFields.includes(field)) return;
  const normalizedValue = normalizeFilterValue(field, value, resourceFilterLabels);
  resourceFilterState[field] = sameFilterValue(resourceFilterState[field], normalizedValue) ? "all" : normalizedValue;
  applyResourceFilters({ scroll: true });
}

function resetResourceFilters() {
  if (resourceSearchInput) resourceSearchInput.value = "";
  resourceFilterState = {
    query: "",
    skill: "all",
    format: "all",
    level: "all",
    price: "all"
  };
  applyResourceFilters();
}

function setCardVisible(card, visible) {
  card.hidden = !visible;
  card.classList.toggle("is-filtered-out", !visible);
  card.setAttribute("aria-hidden", visible ? "false" : "true");
}

function matchesFilterValue(cardValue, selectedValue) {
  const selected = splitFilterValue(selectedValue);
  if (!selected.length) return true;
  const values = splitFilterValue(cardValue);
  return selected.some(value => values.includes(value));
}

function splitFilterValue(value) {
  return String(value || "")
    .split(/[,\s]+/)
    .map(entry => entry.trim())
    .filter(entry => entry && entry !== "all");
}

function sameFilterValue(left, right) {
  const leftValues = splitFilterValue(left).sort();
  const rightValues = splitFilterValue(right).sort();
  return leftValues.length > 0 &&
    leftValues.length === rightValues.length &&
    leftValues.every((value, index) => value === rightValues[index]);
}

function hasActiveFilterState(state, fields) {
  return Boolean(
    state.query ||
    fields.some(field => state[field] && state[field] !== "all")
  );
}

function normalizeFilterValue(field, value, labels) {
  const rawValue = String(value || "all").trim();
  if (!rawValue || rawValue === "all") return "all";
  const labelsForField = labels[field] || {};
  if (Object.prototype.hasOwnProperty.call(labelsForField, rawValue)) return rawValue;

  const rawParts = splitFilterValue(rawValue);
  const matchingOption = Object.keys(labelsForField).find(optionValue => {
    const optionParts = splitFilterValue(optionValue);
    return rawParts.length && rawParts.every(part => optionParts.includes(part));
  });
  return matchingOption || rawValue;
}

function getFilterLabel(field, value, labels) {
  const labelsForField = labels[field] || {};
  if (labelsForField[value]) return labelsForField[value];
  const values = splitFilterValue(value);
  const label = Object.entries(labelsForField)
    .filter(([optionValue]) => values.some(valuePart => splitFilterValue(optionValue).includes(valuePart)))
    .map(([, optionLabel]) => optionLabel)
    .join(" / ");
  return label || value;
}

function setResourceFilterPanelExpanded(expanded) {
  if (!resourceFilterPanel || !resourceFilterToggle) return;
  resourceFilterPanel.classList.toggle("is-collapsed", !expanded);
  resourceFilterToggle.setAttribute("aria-expanded", expanded ? "true" : "false");
  resourceFilterToggle.textContent = expanded ? "Close filters" : "Change filters";
}

function setResourceFilterGroupsOpen(open) {
  for (const group of resourceFilterGroups) {
    if (open) {
      group.setAttribute("open", "");
    } else {
      group.removeAttribute("open");
    }
  }
}

function initializeResponsiveFilters() {
  if (!window.matchMedia) return;
  const mobileQuery = window.matchMedia("(max-width: 759px)");
  const sync = () => {
    const isMobile = mobileQuery.matches;
    setResourceFilterPanelExpanded(!isMobile);
    setResourceFilterGroupsOpen(!isMobile);
  };
  sync();
  mobileQuery.addEventListener?.("change", sync);
}

function initializeViewToggles() {
  for (const toggle of learnViewToggles) {
    const container = document.getElementById(toggle.dataset.viewTarget);
    if (!container) continue;
    const phraseList = container.closest("[data-learn-phrase-list]");
    window.JConnectListViews.bind(toggle, container, mode => {
      if (phraseList) phraseList.dataset.view = mode;
    });
  }
}

function initializePageGuide() {
  const guideLinks = Array.from(document.querySelectorAll(".learn-page-guide a, .learn-mobile-page-nav a"));
  if (!guideLinks.length) return;

  const linksById = new Map();
  for (const link of guideLinks) {
    const id = link.getAttribute("href")?.slice(1);
    if (!id) continue;
    if (!linksById.has(id)) linksById.set(id, []);
    linksById.get(id).push(link);
  }

  const sections = Array.from(linksById.keys())
    .map(id => document.getElementById(id))
    .filter(Boolean);
  if (!sections.length) return;

  const setActiveSection = id => {
    for (const link of guideLinks) {
      const active = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  };

  let scheduled = false;
  const update = () => {
    scheduled = false;
    const marker = Math.min(window.innerHeight * 0.32, 220);
    let activeSection = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= marker) activeSection = section;
      else break;
    }
    setActiveSection(activeSection.id);
  };
  const scheduleUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(update);
  };

  for (const link of guideLinks) {
    link.addEventListener("click", () => {
      const id = link.getAttribute("href")?.slice(1);
      if (id) setActiveSection(id);
      window.setTimeout(scheduleUpdate, 80);
    });
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(scheduleUpdate, {
      rootMargin: "-18% 0px -58% 0px",
      threshold: [0, 0.25, 0.6]
    });
    sections.forEach(section => observer.observe(section));
  }
  update();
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
  return escapeHtml(value);
}

for (const control of learningControls) {
  control.addEventListener("change", () => {
    phraseFilterState[control.name] = control.value;
    applyPhraseFilters();
  });
}
sceneFilter?.addEventListener("submit", event => {
  event.preventDefault();
  applyPhraseFilters();
});
phraseSearchInput?.addEventListener("input", () => applyPhraseFilters());
phraseSearchInput?.addEventListener("change", () => applyPhraseFilters());
phrasePeriod?.addEventListener("change", () => applyPhraseFilters());
phraseFilterReset?.addEventListener("click", resetPhraseFilters);

selectedFilterChips?.addEventListener("click", event => {
  const button = event.target.closest("[data-chip-remove]");
  if (!button) return;
  removePhraseFilter(button.dataset.chipRemove);
});

const courseForm = document.querySelector("[data-course-search]");
const courseCards = Array.from(document.querySelectorAll("#learningRouteGrid [data-learn-route-card]"));
function filterCourses() {
  const { q, level } = courseForm.elements;
  const query = q.value.trim().normalize("NFKC").toLowerCase();
  for (const card of courseCards) {
    const text = card.dataset.search.normalize("NFKC").toLowerCase();
    const visible = (!query || text.includes(query)) && matchesFilterValue(card.dataset.level, level.value);
    setCardVisible(card, visible);
  }
  const status = document.getElementById("courseStatus");
  status.hidden = courseCards.some(card => !card.hidden);
  status.textContent = "No courses match your filters.";
}
courseForm?.addEventListener("submit", event => { event.preventDefault(); filterCourses(); });
courseForm?.addEventListener("input", filterCourses);
courseForm?.addEventListener("change", filterCourses);

const bookmarkCards = [...phraseCards, ...courseCards];
function refreshPhraseBookmarks() {
  const saved = new Set(window.JConnectBookmarks?.savedPaths() || []);
  for (const card of bookmarkCards) {
    const path = learningBookmarkPath(card);
    const button = card.querySelector("[data-learn-save]");
    const kept = saved.has(path);
    button.textContent = kept ? "★" : "☆";
    button.setAttribute("aria-pressed", String(kept));
    button.setAttribute("aria-label", kept ? "Remove from saved articles" : "Save this article");
  }
}
function learningBookmarkPath(card) {
  return new URL(card.querySelector("a").href).pathname.replace(/^\/germany\/en\//, "/germany/en/");
}
document.querySelector(".learn-german-hub")?.addEventListener("click", event => {
  const button = event.target.closest("[data-learn-save]");
  const bookmarks = window.JConnectBookmarks;
  if (!button || !bookmarks) return;
  const path = learningBookmarkPath(button.closest("[data-learn-article-card], [data-learn-route-card]"));
  bookmarks.setSaved(path, !bookmarks.savedPaths().includes(path));
  refreshPhraseBookmarks();
});
window.addEventListener("jcr-personal-changed", refreshPhraseBookmarks);
window.addEventListener("pageshow", refreshPhraseBookmarks);
refreshPhraseBookmarks();

resourceFilterToggle?.addEventListener("click", () => {
  const expanded = resourceFilterToggle.getAttribute("aria-expanded") === "true";
  setResourceFilterPanelExpanded(!expanded);
});

phraseEmptyActions.forEach(button => {
  button.addEventListener("click", resetPhraseFilters);
});

resourceFilterButtons.forEach(button => {
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => {
    setResourceFilter(button.dataset.resourceFilter, button.dataset.filterValue || "all");
  });
});

resourceSearchInput?.addEventListener("input", () => applyResourceFilters());
resourceSearchInput?.addEventListener("change", () => applyResourceFilters());
resourceFilterReset?.addEventListener("click", resetResourceFilters);

initializeResponsiveFilters();
initializeViewToggles();
hydratePhraseFiltersFromUrl();
applyResourceFilters();
initializePageGuide();
