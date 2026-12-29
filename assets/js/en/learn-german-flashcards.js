(function initializeFlashcardsApp() {
  "use strict";

  const root = document.querySelector("[data-flashcards-app]");
  if (!root) return;

  const DECKS_URL = "/assets/data/learn-german/flashcards/decks-en.json";
  const editionLink = document.querySelector(".edition-link[data-edition]");
  if (editionLink?.lang === "ja") {
    // The shared link handler first copies the current page's query.
    document.addEventListener("click", event => {
      if (!editionLink.contains(event.target)) return;
      const paired = new URL(editionLink.href);
      const deck = state.decks.find(candidate => candidate.deck_id === paired.searchParams.get("deck"));
      if (!deck?.source_deck_id) return;
      paired.searchParams.set("deck", deck.source_deck_id);
      editionLink.href = paired.href;
    });
  }
  const DATA_BASE = "/assets/data/learn-german/flashcards/";
  const INVENTORY_SCRIPT_URL = "/assets/js/en/learn-german-flashcards-inventory.js?v=20261210-english-core";
  const TARGETS_SCRIPT_URL = "/assets/js/en/learn-german-flashcards-targets.js?v=20261210-english-deck";
  const BACKUP_SCHEMA_VERSION = 1;
  const CARD_ID_PATTERN = /^(?:(?:expand|edit)-)?(?:a1|a2|b1|b2|c1|c2)-(?:[a-z]+-)?\d{3,5}$/;
  const MAX_BACKUP_PROGRESS = 60000;
  const MAX_SESSION_CARDS = 60000;
  const LAST_DECK_KEY = "jconnect-flashcards-last-deck";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const storage = window.JConnectFlashcardStorage;
  const unitTypeLabels = { word: "Word", phrase: "Phrase", other: "Other" };
  const partOfSpeechLabels = {
    noun: "Noun",
    verb: "Verb",
    adjective: "Adjective",
    adverb: "Adverb",
    phrase: "Expression",
    abbreviation: "Abbreviation",
    conjunction: "Conjunction",
    interjection: "Interjection",
    numeral: "Numeral",
    particle: "Particle",
    preposition: "Preposition",
    pronoun: "Pronoun",
    other: "Other"
  };
  const ratingLabels = { again: "Again", unsure: "Unsure", known: "Learned" };
  const sceneLabels = {
    daily: "Everyday life",
    shopping: "Shopping",
    administration: "Immigration and public offices",
    medical: "Doctors and pharmacies",
    housing: "Housing",
    "kita-school": "Kita and school",
    work: "Work",
    "banking-insurance": "Banking and insurance",
    transport: "Transport",
    tax: "Tax",
    general: "General vocabulary"
  };

  const elements = {
    loading: root.querySelector("#flashcardsLoading"),
    error: root.querySelector("#flashcardsError"),
    picker: root.querySelector("#flashcardsDeckPicker"),
    pickerGrid: root.querySelector("#flashcardsDeckPickerGrid"),
    setup: root.querySelector("#flashcardsSetup"),
    setupTitle: root.querySelector("#sessionSetupTitle"),
    setupDescription: root.querySelector("#setupDeckDescription"),
    setupBadges: root.querySelector("#setupDeckBadges"),
    resumeNote: root.querySelector("#flashcardsResumeNote"),
    start: root.querySelector("#flashcardsStart"),
    resume: root.querySelector("#flashcardsResume"),
    chooseAnother: root.querySelector("#flashcardsChooseAnother"),
    study: root.querySelector("#flashcardsStudy"),
    studyTitle: root.querySelector("#studyDeckTitle"),
    studyBadges: root.querySelector("#studyDeckBadges"),
    endSession: root.querySelector("#flashcardsEndSession"),
    position: root.querySelector("#flashcardsPosition"),
    progressText: root.querySelector("#flashcardsProgressText"),
    progressTrack: root.querySelector(".flashcards-progress__track"),
    progressBar: root.querySelector("#flashcardsProgressBar"),
    directionLabel: root.querySelector("#flashcardsDirectionLabel"),
    speak: root.querySelector("#flashcardsSpeak"),
    autoSpeak: root.querySelector("#flashcardsAutoSpeak"),
    autoSpeakStatus: root.querySelector("#flashcardsAutoSpeakStatus"),
    speakExample: root.querySelector("#flashcardsSpeakExample"),
    speechFallback: root.querySelector("#flashcardsSpeechFallback"),
    flip: root.querySelector("#flashcardFlip"),
    flipControl: root.querySelector("#flashcardFlipControl"),
    front: root.querySelector(".flashcard__front"),
    back: root.querySelector(".flashcard__back"),
    practice: root.querySelector("#flashcardPractice"),
    practicePrompt: root.querySelector("#flashcardPracticePrompt"),
    practiceContext: root.querySelector("#flashcardPracticeContext"),
    basisSummary: root.querySelector("#flashcardBasisSummary"),
    prompt: root.querySelector("#flashcardPrompt"),
    answer: root.querySelector("#flashcardAnswer"),
    exampleDe: root.querySelector("#flashcardExampleDe"),
    exampleJa: root.querySelector("#flashcardExampleJa"),
    detailsToggle: root.querySelector("#flashcardsDetailsToggle"),
    details: root.querySelector("#flashcardsDetails"),
    partOfSpeech: root.querySelector("#flashcardPartOfSpeech"),
    grammar: root.querySelector("#flashcardGrammar"),
    usageNoteLabel: root.querySelector("#flashcardUsageNoteLabel"),
    usageNote: root.querySelector("#flashcardUsageNote"),
    ratingButtons: Array.from(root.querySelectorAll("[data-rating]")),
    previous: root.querySelector("#flashcardsPrevious"),
    next: root.querySelector("#flashcardsNext"),
    results: root.querySelector("#flashcardsResults"),
    resultStats: root.querySelector("#flashcardsResultStats"),
    breakdown: root.querySelector("#flashcardsBreakdown"),
    weakList: root.querySelector("#flashcardsWeakList"),
    reviewWeak: root.querySelector("#flashcardsReviewWeak"),
    restart: root.querySelector("#flashcardsRestart"),
    downloadCsv: root.querySelector("#flashcardsDownloadCsv"),
    backup: root.querySelector("#flashcardsBackup"),
    restore: root.querySelector("#flashcardsRestore"),
    reset: root.querySelector("#flashcardsReset"),
    resetDialog: root.querySelector("#flashcardsResetDialog"),
    confirmReset: root.querySelector("#flashcardsConfirmReset"),
    inventory: root.querySelector("#flashcardsInventory"),
    toast: root.querySelector("#flashcardsToast")
  };

  const directionOptions = Array.from(root.querySelectorAll('input[name="session-direction"]'), input => ({
    input,
    label: input.nextElementSibling,
    originalLabel: input.nextElementSibling.textContent
  }));

  const state = {
    payload: null,
    decks: [],
    currentDeck: null,
    cardsById: new Map(),
    targetController: null,
    inventoryController: null,
    session: null,
    restoredSession: null,
    isFlipped: false,
    isRating: false,
    activeSpeechButton: null,
    autoSpeak: false,
    toastTimer: null
  };

  function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function showToast(message) {
    window.clearTimeout(state.toastTimer);
    elements.toast.textContent = message;
    elements.toast.hidden = false;
    state.toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, 4200);
  }

  function showError(message, error) {
    elements.loading.hidden = true;
    elements.error.textContent = message;
    elements.error.hidden = false;
    if (error) console.error(error);
  }

  function showOnly(section) {
    if (section !== "study") disableAutoSpeech();
    elements.picker.hidden = section !== "picker";
    elements.setup.hidden = section !== "setup";
    elements.study.hidden = section !== "study";
    elements.results.hidden = section !== "results";
  }

  function rememberDeck(deckId) {
    try {
      localStorage.setItem(LAST_DECK_KEY, deckId);
    } catch {
    }
  }

  function selectedValue(name) {
    return root.querySelector(`input[name="${name}"]:checked`)?.value || "";
  }

  function setSelectedValue(name, value) {
    const input = root.querySelector(`input[name="${name}"][value="${CSS.escape(String(value))}"]`);
    if (input) input.checked = true;
  }

  function shuffle(values) {
    const output = [...values];
    for (let index = output.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [output[index], output[swapIndex]] = [output[swapIndex], output[index]];
    }
    return output;
  }

  function formatDuration(milliseconds) {
    const seconds = Math.max(0, Math.round(milliseconds / 1000));
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return minutes ? `${minutes} min ${String(remainder).padStart(2, "0")} sec` : `${remainder} sec`;
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-GB", { timeZone: "Europe/Berlin" });
  }

  function formatGrammar(card) {
    return card.english?.grammar || card.grammar_ja || "—";
  }

  function directionLabel(direction) {
    if (state.currentDeck?.translation_file) {
      return direction === "ja-de" ? "English → German" : "German → English";
    }
    return direction === "ja-de" ? "Japanese → German" : "German → Japanese";
  }

  function formatCategory(card) {
    return unitTypeLabels[card.unit_type] || card.category_ja;
  }

  function createBadges(deck, { showLevels = true } = {}) {
    const fragment = document.createDocumentFragment();
    if (deck.deck_kind === "cefr-level") {
      fragment.append(createElement("span", "flashcards-badge", deck.target_level));
      fragment.append(createElement("span", "flashcards-badge", "Levels assigned by J-Connect"));
    } else {
      if (showLevels) deck.levels.forEach(level => fragment.append(createElement("span", "flashcards-badge", level)));
      deck.scene_labels.forEach(scene => fragment.append(createElement("span", "flashcards-badge", scene)));
    }
    fragment.append(createElement("span", "flashcards-badge", `${Number(deck.card_count).toLocaleString("en-GB")} cards`));
    return fragment;
  }

  function renderDeckPicker() {
    elements.pickerGrid.replaceChildren();
    state.decks.forEach(deck => {
      const card = createElement("article", "flashcards-picker-card");
      const badges = createElement("div", "flashcards-badges");
      badges.append(createBadges(deck));
      card.append(badges, createElement("h3", "", deck.title_ja), createElement("p", "", deck.description_ja));
      const link = createElement("a", "jc-button is-primary", "Choose this deck");
      link.href = `?deck=${encodeURIComponent(deck.deck_id)}`;
      link.addEventListener("click", event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const url = new URL(window.location.href);
        url.searchParams.set("deck", deck.deck_id);
        window.history.pushState({}, "", url);
        selectDeck(deck.deck_id);
      });
      card.append(link);
      elements.pickerGrid.append(card);
    });
  }

  function validCardPayload(payload, fileName) {
    if (![1, 2, 3].includes(payload?.schema_version) || !Array.isArray(payload.cards)) throw new Error(`${fileName} has an unsupported schema.`);
    payload.cards.forEach(card => {
      if (!card?.card_id || !card?.display_de || !card?.japanese) throw new Error(`${fileName} contains an invalid card.`);
    });
    return payload.cards;
  }

  async function loadDeckCards(deck) {
    const responses = await Promise.all(deck.card_files.map(fileName => fetch(`${DATA_BASE}${fileName}`, { credentials: "same-origin", cache: "no-cache" })));
    responses.forEach((response, index) => {
      if (!response.ok) throw new Error(`${deck.card_files[index]} could not be loaded (${response.status}).`);
    });
    const payloads = await Promise.all(responses.map(response => response.json()));
    const allCards = payloads.flatMap((payload, index) => validCardPayload(payload, deck.card_files[index]));
    const allById = new Map(allCards.map(card => [card.card_id, card]));
    const orderedCards = deck.card_ids.map(cardId => allById.get(cardId));
    if (orderedCards.some(card => !card)) throw new Error(`Deck ${deck.deck_id} references a missing card.`);
    if (deck.translation_file) {
      const response = await fetch(DATA_BASE + deck.translation_file, { credentials: "same-origin", cache: "no-cache" });
      if (!response.ok) throw new Error("Flashcard translations could not be loaded.");
      const { cards: translations } = await response.json();
      state.cardsById = new Map(orderedCards.map(card => {
        const english = translations?.[card.card_id];
        if (!english?.meaning || !english.example || !english.grammar ||
            (card.usage_note_ja && !english.usage) || (card.practice_prompt_ja && !english.practice)) {
          throw new Error("A reviewed flashcard translation is missing.");
        }
        return [card.card_id, { ...card, english }];
      }));
      return;
    }
    state.cardsById = new Map(orderedCards.map(card => [card.card_id, card]));
  }

  function emptyProgress(cardId) {
    return {
      card_id: cardId,
      status: "unstarted",
      attempts: 0,
      known_count: 0,
      unsure_count: 0,
      again_count: 0,
      current_streak: 0,
      saved: false
    };
  }

  const featurePromises = new Map();

  function loadFeature(globalName, url) {
    if (window[globalName]) return Promise.resolve(window[globalName]);
    if (featurePromises.has(globalName)) return featurePromises.get(globalName);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.async = true;
      script.addEventListener("load", () => resolve(window[globalName]), { once: true });
      script.addEventListener("error", () => {
        featurePromises.delete(globalName);
        script.remove();
        reject(new Error("Flashcard inventory feature could not be loaded."));
      }, { once: true });
      document.head.append(script);
    });
    featurePromises.set(globalName, promise);
    return promise;
  }

  const mainPartsOfSpeech = new Set(["noun", "verb", "adjective", "adverb"]);
  const facetCache = new Map();

  function cardFacets(cardId) {
    if (facetCache.has(cardId)) return facetCache.get(cardId);
    const card = state.cardsById.get(cardId) || {};
    const pos = card.unit_type === "phrase" || card.part_of_speech === "phrase"
      ? "phrase"
      : mainPartsOfSpeech.has(card.part_of_speech) ? card.part_of_speech : "other";
    const facets = { level: card.primary_level, pos, scene: card.scene_tags || [] };
    facetCache.set(cardId, facets);
    return facets;
  }

  async function prepareStudyTargets(deck) {
    const feature = await loadFeature("JConnectFlashcardTargets", TARGETS_SCRIPT_URL);
    if (!state.targetController) {
      state.targetController = feature.create({
        root,
        storage,
        emptyProgress,
        selectedValue,
        translatedDirection: direction => state.currentDeck?.translation_file ? directionLabel(direction) : "",
        cardFacets
      });
    }
    await state.targetController.prepare(deck);
  }

  async function startInventorySession(cardIds) {
    if (!cardIds.length) return;
    state.session = createSession(cardIds, {
      direction: selectedValue("session-direction") || "de-ja",
      size: String(cardIds.length),
      order: "inventory-filter"
    });
    state.restoredSession = null;
    await storage.putSession(state.session);
    openStudy();
  }

  async function prepareInventory(deck) {
    if (!["cefr-level", "cefr-all"].includes(deck.deck_kind)) {
      state.inventoryController?.hide();
      elements.inventory.hidden = true;
      return;
    }
    const feature = await loadFeature("JConnectFlashcardInventory", INVENTORY_SCRIPT_URL);
    if (!feature?.create) throw new Error("Flashcard inventory feature is unavailable.");
    if (!state.inventoryController) {
      state.inventoryController = feature.create({
        root,
        storage,
        partOfSpeechLabels,
        formatCategory,
        formatGrammar,
        formatDate,
        safeCsvValue,
        downloadBlob,
        showToast,
        onProgressChange(progress) {
          state.targetController?.setProgress(progress);
        },
        startSession: startInventorySession
      });
    }
    await state.inventoryController.prepare(deck, state.cardsById);
  }

  function validRestoredSession(session, deck) {
    return Boolean(
      session
      && session.deck_id === deck.deck_id
      && Array.isArray(session.card_ids)
      && session.card_ids.length > 0
      && session.card_ids.every(cardId => state.cardsById.has(cardId))
      && Number.isInteger(session.last_session_position)
      && session.last_session_position >= 0
      && session.last_session_position < session.card_ids.length
      && session.ratings
      && typeof session.ratings === "object"
    );
  }

  async function selectDeck(deckId) {
    disableAutoSpeech();
    if (document.documentElement.lang === "ja" && deckId.endsWith("-en") &&
        state.decks.some(deck => deck.deck_id === deckId.slice(0, -3))) {
      deckId = deckId.slice(0, -3);
      const url = new URL(location.href);
      url.searchParams.set("deck", deckId);
      history.replaceState({}, "", url);
    }
    const deck = state.decks.find(candidate => candidate.deck_id === deckId);
    if (!deck) {
      elements.inventory.hidden = true;
      showOnly("picker");
      showToast("Deck not found. Choose one from the list.");
      return;
    }

    elements.loading.hidden = false;
    elements.loading.textContent = "Loading the selected deck.";
    elements.error.hidden = true;
    try {
      await loadDeckCards(deck);
      state.currentDeck = deck;
      directionOptions.forEach(({input, label, originalLabel}) => {
        label.textContent = deck.translation_file ? directionLabel(input.value) : originalLabel;
      });
      if (editionLink) {
        const paired = new URL(editionLink.href);
        paired.search = location.search;
        if (deck.source_deck_id) paired.searchParams.set("deck", deck.source_deck_id);
        editionLink.href = paired.href;
      }
      rememberDeck(deck.deck_id);
      elements.setupTitle.textContent = deck.title_ja;
      elements.setupDescription.textContent = deck.description_ja;
      // 総合教材のレベルは下の「レベル」欄で選ぶため、表示だけのバッジは出さない
      elements.setupBadges.replaceChildren(createBadges(deck, { showLevels: deck.deck_kind !== "cefr-all" }));
      elements.studyTitle.textContent = deck.title_ja;
      elements.studyBadges.replaceChildren(createBadges(deck));
      await prepareInventory(deck);

      const restored = await storage.getSession(deck.deck_id);
      state.restoredSession = validRestoredSession(restored, deck) && !restored.completed ? restored : null;
      if (state.restoredSession) {
        const position = state.restoredSession.last_session_position + 1;
        elements.resumeNote.textContent = `Paused session (card ${position} of ${state.restoredSession.card_ids.length}).`;
        elements.resumeNote.hidden = false;
        elements.resume.hidden = false;
        setSelectedValue("session-size", state.restoredSession.selected_session_size);
        setSelectedValue("session-order", state.restoredSession.selected_order);
        setSelectedValue("session-direction", state.restoredSession.selected_direction);
        setSelectedValue("session-target", state.restoredSession.selected_target || "all");
        setSelectedValue("session-level", state.restoredSession.selected_level || "all");
        setSelectedValue("session-pos", state.restoredSession.selected_pos || "all");
        setSelectedValue("session-scene", state.restoredSession.selected_scene || "all");
      } else {
        elements.resumeNote.hidden = true;
        elements.resume.hidden = true;
        setSelectedValue("session-target", "all");
        ["session-level", "session-pos", "session-scene"].forEach(name => setSelectedValue(name, "all"));
      }
      await prepareStudyTargets(deck);
      elements.loading.hidden = true;
      showOnly("setup");
      elements.setup.scrollIntoView({ block: "start" });
    } catch (error) {
      elements.inventory.hidden = true;
      showError("Couldn’t load this deck. Return to the deck list and try again.", error);
      showOnly("picker");
    }
  }

  function facetSelection() {
    const selection = state.targetController?.selectedFacets() || {};
    return {
      selected_level: selection.level || "all",
      selected_pos: selection.pos || "all",
      selected_scene: selection.scene || "all"
    };
  }

  function createSession(cardIds, options = {}) {
    const now = Date.now();
    return {
      schema_version: 1,
      deck_id: state.currentDeck.deck_id,
      card_ids: [...cardIds],
      ratings: {},
      last_session_position: 0,
      selected_direction: options.direction || selectedValue("session-direction") || "de-ja",
      selected_session_size: options.size || selectedValue("session-size") || "10",
      selected_order: options.order || selectedValue("session-order") || "ordered",
      selected_target: options.target || selectedValue("session-target") || "all",
      ...facetSelection(),
      started_at: new Date(now).toISOString(),
      last_activity_at: now,
      elapsed_ms: 0,
      completed: false,
      completed_at: null
    };
  }

  function selectedSessionCardIds() {
    const order = selectedValue("session-order") || "ordered";
    const sizeValue = selectedValue("session-size") || "10";
    const eligible = state.targetController?.cardIds() || [];
    const source = order === "shuffle" ? shuffle(eligible) : eligible;
    const size = sizeValue === "all" ? source.length : Math.min(Number(sizeValue), source.length);
    return source.slice(0, size);
  }

  async function startNewSession() {
    await state.targetController?.refresh();
    const cardIds = selectedSessionCardIds();
    if (!cardIds.length) {
      showToast("No cards match the selected study target.");
      return;
    }
    state.session = createSession(cardIds);
    state.restoredSession = null;
    await storage.putSession(state.session);
    openStudy();
  }

  async function resumeSession() {
    if (!state.restoredSession) return;
    state.session = {
      ...state.restoredSession,
      last_activity_at: Date.now()
    };
    await storage.putSession(state.session);
    openStudy();
  }

  function currentCard() {
    return state.cardsById.get(state.session?.card_ids[state.session.last_session_position]);
  }

  function setFlipped(flipped) {
    if (!flipped && state.activeSpeechButton === elements.speakExample) stopSpeech();
    state.isFlipped = flipped;
    elements.flip.classList.toggle("is-flipped", flipped);
    elements.flipControl.setAttribute("aria-pressed", flipped ? "true" : "false");
    elements.front.setAttribute("aria-hidden", flipped ? "true" : "false");
    elements.back.setAttribute("aria-hidden", flipped ? "false" : "true");
    elements.detailsToggle.disabled = !flipped;
    elements.ratingButtons.forEach(button => { button.disabled = state.isRating; });
    if (!flipped) setDetailsExpanded(false);
    updateExampleSpeechButton();
    const card = currentCard();
    if (card) {
      const face = flipped ? "Back" : "Front";
      const value = (flipped ? elements.answer : elements.prompt).textContent;
      elements.flipControl.setAttribute("aria-label", `${face}: ${value}. Click or press Enter or Space to show the ${flipped ? "Front" : "Back"}.`);
    }
  }

  function setDetailsExpanded(expanded) {
    elements.details.hidden = !expanded;
    elements.detailsToggle.setAttribute("aria-expanded", expanded ? "true" : "false");
    elements.detailsToggle.textContent = expanded ? "Hide example and notes" : "Show example and notes";
  }

  function renderCard() {
    stopSpeech();
    const card = currentCard();
    if (!card) {
      showError("Card not found in this session. Please select your deck again.");
      return;
    }
    const index = state.session.last_session_position;
    const total = state.session.card_ids.length;
    const percent = Math.round(((index + 1) / total) * 100);
    const deToJa = state.session.selected_direction === "de-ja";
    const category = formatCategory(card);
    const pageLanguage = document.documentElement.lang;
    const english = card.english;
    const meaning = english?.meaning || card.japanese;
    const translationLang = english ? "en" : "ja";
    const practice = english?.practice || card.practice_prompt_ja || "";
    elements.practice.hidden = !practice;
    elements.practicePrompt.textContent = practice;
    elements.practicePrompt.lang = translationLang;
    elements.practiceContext.textContent = practice ? card.example_de : "";
    elements.basisSummary.textContent = [card.primary_level, category].filter(Boolean).join(" · ");
    elements.prompt.textContent = deToJa ? card.display_de : meaning;
    elements.prompt.lang = deToJa ? "de" : translationLang;
    elements.answer.textContent = deToJa ? meaning : card.display_de;
    elements.answer.lang = deToJa ? translationLang : "de";
    elements.exampleDe.textContent = card.example_de || "The example sentence is awaiting editorial review.";
    elements.exampleDe.lang = card.example_de ? "de" : pageLanguage;
    elements.exampleJa.textContent = english?.example || card.example_ja || "This entry is available as a vocabulary reference with a source.";
    elements.exampleJa.lang = english || card.example_ja ? translationLang : pageLanguage;
    elements.speak.dataset.speechIdleLabel = `Read “${card.display_de}” aloud in German`;
    elements.speak.setAttribute("aria-label", elements.speak.dataset.speechIdleLabel);
    elements.speakExample.dataset.speechIdleLabel = card.example_de
      ? `Read the example “${card.example_de}” aloud in German`
      : "German example coming soon";
    elements.speakExample.setAttribute("aria-label", elements.speakExample.dataset.speechIdleLabel);
    elements.partOfSpeech.textContent = category || partOfSpeechLabels[card.part_of_speech] || card.part_of_speech;
    elements.grammar.textContent = formatGrammar(card);
    elements.grammar.lang = translationLang;
    elements.usageNote.textContent = english?.usage || card.usage_note_ja || "";
    elements.usageNote.lang = translationLang;
    elements.usageNote.hidden = elements.usageNoteLabel.hidden = !elements.usageNote.textContent;
    elements.position.textContent = `${index + 1} / ${total}`;
    elements.progressText.textContent = `${percent}%`;
    elements.progressBar.style.width = `${percent}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(percent));
    elements.directionLabel.textContent = directionLabel(state.session.selected_direction);
    elements.previous.disabled = index === 0;
    elements.next.disabled = index >= total - 1;
    setFlipped(false);
    if (state.autoSpeak && !document.hidden && !elements.study.hidden) speakCurrentCard();
  }

  function openStudy() {
    showOnly("study");
    renderCard();
    configureSpeech();
    elements.study.scrollIntoView({ block: "start" });
    window.setTimeout(() => {
      const active = document.activeElement;
      if (!active || active === document.body || active === elements.start) elements.flipControl.focus();
    }, 80);
  }

  function addActiveTime() {
    if (!state.session) return;
    const now = Date.now();
    const last = Number(state.session.last_activity_at || now);
    const delta = Math.max(0, Math.min(now - last, 10 * 60 * 1000));
    state.session.elapsed_ms = Number(state.session.elapsed_ms || 0) + delta;
    state.session.last_activity_at = now;
  }

  function nextReviewFor(rating, streak) {
    const intervals = rating === "known"
      ? [1, 3, 7, 14, 30]
      : rating === "unsure" ? [2] : [1];
    const days = rating === "known" ? intervals[Math.min(Math.max(streak - 1, 0), intervals.length - 1)] : intervals[0];
    return new Date(Date.now() + days * DAY_MS).toISOString();
  }

  async function updateCardProgress(cardId, rating) {
    const previous = await storage.getProgress(cardId) || emptyProgress(cardId);
    const currentStreak = rating === "known"
      ? Number(previous.current_streak || 0) + 1
      : rating === "unsure" ? Math.max(0, Number(previous.current_streak || 0) - 1) : 0;
    const progress = {
      ...previous,
      card_id: cardId,
      status: rating === "known" && currentStreak >= 3 ? "mastered" : "reviewing",
      attempts: Number(previous.attempts || 0) + 1,
      known_count: Number(previous.known_count || 0) + (rating === "known" ? 1 : 0),
      unsure_count: Number(previous.unsure_count || 0) + (rating === "unsure" ? 1 : 0),
      again_count: Number(previous.again_count || 0) + (rating === "again" ? 1 : 0),
      last_reviewed: new Date().toISOString(),
      next_review: nextReviewFor(rating, currentStreak),
      current_streak: currentStreak,
      last_result: rating,
      last_session_position: state.session.last_session_position,
      selected_direction: state.session.selected_direction,
      selected_session_size: state.session.selected_session_size
    };
    await storage.putProgress(progress);
    state.targetController?.setProgress(progress);
    state.inventoryController?.setProgress(progress);
  }

  function nextUnratedIndex() {
    const total = state.session.card_ids.length;
    for (let offset = 1; offset <= total; offset += 1) {
      const candidate = (state.session.last_session_position + offset) % total;
      if (!state.session.ratings[state.session.card_ids[candidate]]) return candidate;
    }
    return -1;
  }

  async function rateCurrentCard(rating) {
    if (!state.session || state.isRating || !ratingLabels[rating]) return;
    state.isRating = true;
    elements.ratingButtons.forEach(button => { button.disabled = true; });
    try {
      stopSpeech();
      const cardId = currentCard().card_id;
      addActiveTime();
      state.session.ratings[cardId] = rating;
      await updateCardProgress(cardId, rating);
      const nextIndex = nextUnratedIndex();
      if (nextIndex === -1) {
        state.session.completed = true;
        state.session.completed_at = new Date().toISOString();
        await storage.putSession(state.session);
        await renderResults();
        return;
      }
      state.session.last_session_position = nextIndex;
      await storage.putSession(state.session);
      renderCard();
      elements.flipControl.focus();
    } finally {
      state.isRating = false;
      if (!elements.study.hidden) elements.ratingButtons.forEach(button => { button.disabled = false; });
    }
  }

  async function moveCard(offset) {
    if (!state.session) return;
    const nextIndex = state.session.last_session_position + offset;
    if (nextIndex < 0 || nextIndex >= state.session.card_ids.length) return;
    addActiveTime();
    state.session.last_session_position = nextIndex;
    await storage.putSession(state.session);
    renderCard();
    elements.flipControl.focus();
  }

  async function pauseSession() {
    if (!state.session) return;
    disableAutoSpeech();
    addActiveTime();
    await storage.putSession(state.session);
    state.restoredSession = state.session;
    await state.targetController?.refresh();
    elements.resumeNote.textContent = `Paused session (card ${state.session.last_session_position + 1} of ${state.session.card_ids.length}).`;
    elements.resumeNote.hidden = false;
    elements.resume.hidden = false;
    showOnly("setup");
    showToast("Progress saved on this device. You can resume later.");
    elements.setup.scrollIntoView({ block: "start" });
  }

  function speechSupported(text = currentCard()?.display_de) {
    return window.JCGermanAudio.available(text);
  }

  function updateExampleSpeechButton() {
    const hasExample = Boolean(currentCard()?.example_de?.trim());
    const available = speechSupported(currentCard()?.example_de) && hasExample;
    elements.speakExample.hidden = !available;
    elements.speakExample.disabled = !available || !state.isFlipped;
    elements.speakExample.tabIndex = available && state.isFlipped ? 0 : -1;
  }

  function setSpeechButtonState(button, speaking) {
    button.classList.toggle("is-speaking", speaking);
    button.setAttribute("aria-pressed", speaking ? "true" : "false");
    if (button === elements.speak) button.lastElementChild.textContent = speaking ? "Stop word audio" : "Play word";
    const idleLabel = button.dataset.speechIdleLabel || "Read aloud in German";
    button.setAttribute("aria-label", speaking ? `${idleLabel} (stop)` : idleLabel);
  }

  function resetSpeechState() {
    [elements.speak, elements.speakExample].forEach(button => setSpeechButtonState(button, false));
    state.activeSpeechButton = null;
  }

  function stopSpeech() {
    resetSpeechState();
    window.JCGermanAudio.stop();
  }

  function configureSpeech() {
    const supported = speechSupported();
    elements.speak.hidden = !supported;
    elements.speechFallback.hidden = supported;
    elements.speak.disabled = elements.autoSpeak.disabled = !supported;
    if (!supported) disableAutoSpeech();
    updateExampleSpeechButton();
  }

  function disableAutoSpeech() {
    state.autoSpeak = elements.autoSpeak.checked = false;
    elements.autoSpeakStatus.textContent = "OFF";
    stopSpeech();
  }

  function speechFailed() {
    disableAutoSpeech();
    showToast("Couldn’t play the audio. Check the audio settings on your device.");
  }

  function speakGerman(text, button) {
    if (!text?.trim() || !speechSupported(text)) return;
    if (state.activeSpeechButton === button) {
      stopSpeech();
      showToast("Playback stopped.");
      return;
    }
    stopSpeech();
    state.activeSpeechButton = button;
    setSpeechButtonState(button, true);
    showToast("Audio requested.");
    window.JCGermanAudio.play(text, {
      ended() {
        resetSpeechState();
        showToast("Playback finished.");
      },
      failed(event) {
        resetSpeechState();
        if (["canceled", "interrupted"].includes(event?.error)) showToast("Playback stopped.");
        else speechFailed();
      }
    });
  }

  function speakCurrentCard() {
    const card = currentCard();
    if (card) speakGerman(card.display_de, elements.speak);
  }

  function speakCurrentExample() {
    const card = currentCard();
    if (state.isFlipped && card?.example_de) speakGerman(card.example_de, elements.speakExample);
  }

  function resultCounts() {
    const ratings = Object.values(state.session?.ratings || {});
    return {
      total: ratings.length,
      known: ratings.filter(value => value === "known").length,
      unsure: ratings.filter(value => value === "unsure").length,
      again: ratings.filter(value => value === "again").length
    };
  }

  function resultCards() {
    return Object.entries(state.session?.ratings || {})
      .map(([cardId, rating]) => ({ card: state.cardsById.get(cardId), rating }))
      .filter(entry => entry.card);
  }

  function appendResultStat(label, value) {
    const item = createElement("div", "flashcards-result-stat");
    item.append(createElement("span", "", label), createElement("strong", "", value));
    elements.resultStats.append(item);
  }

  async function renderResults() {
    const counts = resultCounts();
    const entries = resultCards();
    const mastery = counts.total ? Math.round((counts.known / counts.total) * 100) : 0;
    elements.resultStats.replaceChildren();
    appendResultStat("Retention", `${mastery}%`);
    appendResultStat("Learned", `${counts.known} / ${counts.total}`);
    appendResultStat("Needs review", `${counts.unsure + counts.again} cards`);
    appendResultStat("Study time", formatDuration(state.session.elapsed_ms));

    const groups = new Map();
    entries.forEach(({ card, rating }) => {
      const labels = [card.primary_level, ...(card.scene_tags || []).map(scene => sceneLabels[scene] || scene)];
      labels.forEach(label => {
        const current = groups.get(label) || { total: 0, known: 0 };
        current.total += 1;
        if (rating === "known") current.known += 1;
        groups.set(label, current);
      });
    });
    elements.breakdown.replaceChildren();
    [...groups.entries()].forEach(([label, values]) => {
      const item = createElement("li", "");
      const percent = values.total ? Math.round((values.known / values.total) * 100) : 0;
      item.append(createElement("span", "", label), createElement("strong", "", `${percent}%（${values.known}/${values.total}）`));
      elements.breakdown.append(item);
    });

    const weak = entries.filter(entry => entry.rating !== "known");
    elements.weakList.replaceChildren();
    if (!weak.length) {
      elements.weakList.append(createElement("li", "", "No difficult cards. You marked every card as learned."));
    } else {
      weak.forEach(({ card, rating }) => {
        const item = createElement("li", "");
        item.append(createElement("strong", "", card.display_de), createElement("span", "", `${card.english?.meaning || card.japanese} — ${ratingLabels[rating]}`));
        elements.weakList.append(item);
      });
    }
    elements.reviewWeak.disabled = weak.length === 0;
    showOnly("results");
    elements.results.scrollIntoView({ block: "start" });
    elements.results.focus?.();
  }

  async function startWeakReview() {
    const weakIds = resultCards().filter(entry => entry.rating !== "known").map(entry => entry.card.card_id);
    if (!weakIds.length) return;
    state.session = createSession(weakIds, {
      direction: state.session.selected_direction,
      size: String(weakIds.length),
      order: "ordered"
    });
    await storage.putSession(state.session);
    openStudy();
  }

  function safeCsvValue(value) {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }

  function downloadBlob(fileName, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function downloadCsv() {
    if (!state.session || !state.currentDeck) return;
    const progress = new Map((await storage.getAllProgress()).map(entry => [entry.card_id, entry]));
    const english = Boolean(state.currentDeck.translation_file);
    const columns = [
      "level", "deck", "german", english ? "english" : "japanese", "unit_type", "part_of_speech", "grammar_info",
      "example_de", english ? "example_en" : "example_ja", "usage_note", "result", "attempts", "known_count", "last_reviewed_at", "next_review_at"
    ];
    const rows = resultCards().map(({ card, rating }) => {
      const saved = progress.get(card.card_id) || {};
      return [
        card.primary_level,
        state.currentDeck.title_ja,
        card.display_de,
        card.english?.meaning || card.japanese,
        card.unit_type,
        card.part_of_speech,
        formatGrammar(card),
        card.example_de,
        card.english?.example || card.example_ja,
        card.english?.usage || card.usage_note_ja || "",
        rating,
        saved.attempts || 0,
        saved.known_count || 0,
        saved.last_reviewed || "",
        saved.next_review || ""
      ];
    });
    const csv = `\uFEFF${[columns, ...rows].map(row => row.map(safeCsvValue).join(",")).join("\r\n")}\r\n`;
    downloadBlob(`jconnect-${state.currentDeck.deck_id}-results.csv`, csv, "text/csv;charset=utf-8");
    showToast("Saved a UTF-8 CSV that you can open in Excel.");
  }

  async function downloadBackup() {
    const [progress, sessions] = await Promise.all([storage.getAllProgress(), storage.getAllSessions()]);
    const payload = {
      schema_version: BACKUP_SCHEMA_VERSION,
      source: "J-Connect Learn German flashcards",
      exported_at: new Date().toISOString(),
      progress,
      sessions
    };
    downloadBlob(
      `jconnect-flashcards-backup-${new Date().toISOString().slice(0, 10)}.json`,
      `${JSON.stringify(payload, null, 2)}\n`,
      "application/json;charset=utf-8"
    );
    showToast("Saved a JSON backup of your study history.");
  }

  function isFiniteNonNegative(value) {
    return Number.isFinite(Number(value)) && Number(value) >= 0;
  }

  function validateBackup(payload) {
    if (!payload || payload.schema_version !== BACKUP_SCHEMA_VERSION) throw new Error("Unsupported backup format.");
    if (!Array.isArray(payload.progress) || !Array.isArray(payload.sessions)) throw new Error("The backup is missing its progress or session list.");
    if (payload.progress.length > MAX_BACKUP_PROGRESS || payload.sessions.length > 500) throw new Error("This backup contains too many entries.");
    const validStatuses = new Set(["unstarted", "reviewing", "mastered"]);
    payload.progress.forEach(entry => {
      if (!entry || !CARD_ID_PATTERN.test(entry.card_id || "")) throw new Error("The backup contains an invalid card ID.");
      if (!validStatuses.has(entry.status)) throw new Error("The backup contains an invalid study status.");
      if (entry.saved !== undefined && typeof entry.saved !== "boolean") throw new Error("The backup contains an invalid saved status.");
      for (const key of ["attempts", "known_count", "unsure_count", "again_count", "current_streak"]) {
        if (!isFiniteNonNegative(entry[key])) throw new Error(`Invalid number: ${key}.`);
      }
    });
    const validDeckIds = new Set(state.decks.flatMap(deck => deck.translation_file ? [deck.deck_id] : [deck.deck_id, deck.deck_id + "-en"]));
    payload.sessions.forEach(session => {
      if (!session || !validDeckIds.has(session.deck_id)) throw new Error("The backup contains a session for an unknown deck.");
      if (!Array.isArray(session.card_ids) || !session.card_ids.length || session.card_ids.length > MAX_SESSION_CARDS) throw new Error("The session card list is invalid.");
      if (session.card_ids.some(cardId => !CARD_ID_PATTERN.test(cardId))) throw new Error("A session contains an invalid card ID.");
      if (!Number.isInteger(session.last_session_position) || session.last_session_position < 0 || session.last_session_position >= session.card_ids.length) throw new Error("Invalid resume position.");
      if (!session.ratings || typeof session.ratings !== "object" || Array.isArray(session.ratings)) throw new Error("Invalid rating data.");
      if (Object.values(session.ratings).some(value => !ratingLabels[value])) throw new Error("A rating value is invalid.");
    });
    return { progress: payload.progress, sessions: payload.sessions };
  }

  async function restoreBackup(file) {
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) throw new Error("The backup file exceeds the 30 MB limit.");
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      throw new Error("Couldn’t read this JSON file.");
    }
    const valid = validateBackup(parsed);
    await storage.replaceAll(valid);
    showToast("Study history restored. Refreshing the page.");
    window.setTimeout(() => window.location.reload(), 600);
  }

  async function resetAllProgress() {
    await storage.clearAll();
    state.session = null;
    state.restoredSession = null;
    state.inventoryController?.clearProgress();
    elements.resume.hidden = true;
    elements.resumeNote.hidden = true;
    setSelectedValue("session-target", "all");
    state.targetController?.clear();
    showToast("Deleted all study history on this device.");
    if (state.currentDeck) showOnly("setup");
    else showOnly("picker");
  }

  function openResetDialog() {
    if (typeof elements.resetDialog.showModal === "function") {
      elements.resetDialog.showModal();
      return;
    }
    if (window.confirm("Delete all study history on this device? This cannot be undone.")) resetAllProgress();
  }

  function bindEvents() {
    disableAutoSpeech();
    elements.autoSpeak.addEventListener("change", () => {
      if (!elements.autoSpeak.checked || !speechSupported() || elements.study.hidden || document.hidden) {
        disableAutoSpeech();
        return;
      }
      state.autoSpeak = true;
      elements.autoSpeakStatus.textContent = "ON";
      stopSpeech();
      speakCurrentCard();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) disableAutoSpeech();
    });
    window.addEventListener("pagehide", disableAutoSpeech);
    window.addEventListener("pageshow", event => (event.persisted || !state.autoSpeak) && disableAutoSpeech());
    elements.start.addEventListener("click", startNewSession);
    root.querySelectorAll('input[name="session-size"], input[name="session-order"], input[name="session-direction"], input[name="session-target"], input[name="session-level"], input[name="session-pos"], input[name="session-scene"]')
      .forEach(input => input.addEventListener("change", () => state.targetController?.render()));
    elements.resume.addEventListener("click", resumeSession);
    elements.chooseAnother.addEventListener("click", () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("deck");
      window.history.pushState({}, "", url);
      elements.inventory.hidden = true;
      showOnly("picker");
      elements.picker.scrollIntoView({ block: "start" });
    });
    elements.flip.addEventListener("click", event => {
      if (event.target.closest("#flashcardsSpeakExample")) return;
      setFlipped(!state.isFlipped);
    });
    elements.detailsToggle.addEventListener("click", () => setDetailsExpanded(elements.detailsToggle.getAttribute("aria-expanded") !== "true"));
    elements.ratingButtons.forEach(button => button.addEventListener("click", () => rateCurrentCard(button.dataset.rating)));
    elements.previous.addEventListener("click", () => moveCard(-1));
    elements.next.addEventListener("click", () => moveCard(1));
    elements.endSession.addEventListener("click", pauseSession);
    elements.speak.addEventListener("click", speakCurrentCard);
    elements.speakExample.addEventListener("click", event => {
      event.stopPropagation();
      speakCurrentExample();
    });
    elements.reviewWeak.addEventListener("click", startWeakReview);
    elements.restart.addEventListener("click", startNewSession);
    elements.downloadCsv.addEventListener("click", downloadCsv);
    elements.backup.addEventListener("click", downloadBackup);
    elements.restore.addEventListener("change", async () => {
      try {
        await restoreBackup(elements.restore.files?.[0]);
      } catch (error) {
        showToast(error.message || "Couldn’t restore the backup.");
      } finally {
        elements.restore.value = "";
      }
    });
    elements.reset.addEventListener("click", openResetDialog);
    elements.confirmReset.addEventListener("click", resetAllProgress);
    window.addEventListener("popstate", () => {
      const deckId = new URL(window.location.href).searchParams.get("deck");
      if (deckId) selectDeck(deckId);
      else {
        elements.inventory.hidden = true;
        showOnly("picker");
      }
    });
    document.addEventListener("keydown", event => {
      if (elements.study.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      const isTextEntry = target?.closest("input, select, textarea, [contenteditable='true']");
      if (isTextEntry) return;
      if (["1", "2", "3"].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) rateCurrentCard({ 1: "again", 2: "unsure", 3: "known" }[event.key]);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveCard(-1);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        moveCard(1);
        return;
      }
      const interactive = target?.closest("button, a");
      if (interactive) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setFlipped(!state.isFlipped);
      }
    });
  }

  function resolveDeckCardIds(decks) {
    const byId = new Map(decks.map(deck => [deck.deck_id, deck]));
    decks.forEach(deck => {
      if (!Array.isArray(deck.card_ids) && Array.isArray(deck.card_ids_from_decks)) {
        deck.card_ids = deck.card_ids_from_decks.flatMap(deckId => byId.get(deckId)?.card_ids || []);
      }
    });
  }

  async function initialize() {
    if (!storage) {
      showError("This browser couldn’t initialise storage for study history.");
      return;
    }
    bindEvents();
    configureSpeech();
    try {
      const response = await fetch(DECKS_URL, { credentials: "same-origin", cache: "no-cache" });
      if (!response.ok) throw new Error(`Deck data request failed (${response.status}).`);
      const payload = await response.json();
      if (![1, 2, 3].includes(payload.schema_version) || !Array.isArray(payload.decks)) throw new Error("Unsupported deck data schema.");
      resolveDeckCardIds(payload.decks);
      const coverage = document.querySelector("#flashcardsVocabularyStatus");
      if (coverage && payload.level_counts) {
        const total = payload.total_card_count || Object.values(payload.level_counts).reduce((sum, value) => sum + value, 0);
        coverage.textContent = `${Object.entries(payload.level_counts).map(([level, count]) => `${level}: ${count.toLocaleString("en-GB")} entries`).join(" ／ ")}. Total: ${total.toLocaleString("en-GB")} entries.`;
      }
      state.payload = payload;
      state.decks = payload.decks;
      renderDeckPicker();
      elements.loading.hidden = true;
      const requestedDeck = new URL(window.location.href).searchParams.get("deck");
      if (requestedDeck) await selectDeck(requestedDeck);
      else showOnly("picker");
    } catch (error) {
      showError("Couldn’t load deck information. Check your connection and reload.", error);
    }
  }

  initialize();
})();
