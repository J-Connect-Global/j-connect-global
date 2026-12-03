(() => {
  'use strict';
  const root = document.querySelector('[data-conversation-library]');
  if (!root || !window.JCLearnArticle) return;
  const cards = [...root.querySelectorAll('[data-conversation-id]')];
  const byId = new Map(cards.map(card => [card.dataset.conversationId, card]));
  const search = root.querySelector('[data-conversation-search]');
  const category = root.querySelector('[data-conversation-category]');
  const level = root.querySelector('[data-conversation-level]');
  const count = root.querySelector('[data-conversation-count]');
  const empty = root.querySelector('[data-conversation-empty]');
  const viewButtons = [...root.querySelectorAll('[data-view-button]')];
  const list = root.querySelector('.conversation-library-list');
  const playerContainer = root.querySelector('[data-player-container]');
  const player = root.querySelector('[data-conversation-player]');
  const title = root.querySelector('[data-player-title]');
  const meta = root.querySelector('[data-player-meta]');
  const source = root.querySelector('[data-player-source]');
  const status = root.querySelector('[data-player-status]');
  const storageKey = 'jconnect-conversation-library-view';
  const articleRequests = new Map();
  let selected;
  let mounted;
  let observer;
  let requestVersion = 0;
  let loading = false;
  let visibleCards = cards;
  let view = 'gallery';
  let alternateRequest;
  const alternateSearch = new Map();

  function loadAlternateSearch() {
    if (alternateRequest) return;
    alternateRequest = fetch("/assets/data/learn-german/conversation-variants-en.json?v=20261203")
      .then(response => {
        if (!response.ok) throw new Error('Conversation variants unavailable');
        return response.json();
      }).then(catalogue => {
        for (const [id, variants] of Object.entries(catalogue)) {
          alternateSearch.set(id, variants.flatMap(variant => [
            variant.title, ...variant.turns.flatMap(turn => [turn.de, turn.ja, turn.role])
          ]).join(' ').toLocaleLowerCase());
        }
        applyFilters();
      }).catch(() => { alternateRequest = undefined; });
  }

  function savedView() {
    try { return localStorage.getItem(storageKey); } catch { return null; }
  }
  function updateUrl(replace = false) {
    const url = new URL(location.href);
    url.searchParams.set('view', view);
    if (selected) url.searchParams.set('dialogue', selected.dataset.conversationId);
    else url.searchParams.delete('dialogue');
    const method = replace ? 'replaceState' : 'pushState';
    if (url.href !== location.href) history[method](null, '', url.href);
  }
  function clearPlayer() {
    requestVersion += 1;
    loading = false;
    observer?.disconnect();
    mounted?.destroy();
    mounted = undefined;
    player.replaceChildren();
    for (const card of cards) {
      const button = card.querySelector('[data-preview-conversation]');
      button.setAttribute('aria-pressed', 'false');
      button.querySelector('span').textContent = "Listen";
      button.disabled = false;
      card.removeAttribute('aria-busy');
    }
  }
  function fetchArticle(url) {
    if (!articleRequests.has(url)) {
      const request = fetch(url).then(response => {
        if (!response.ok) throw new Error('Article unavailable');
        return response.text();
      }).then(html => new DOMParser().parseFromString(html, 'text/html'));
      articleRequests.set(url, request);
      request.catch(() => articleRequests.delete(url));
    }
    return articleRequests.get(url);
  }
  function setStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function markSelected(card) {
    selected = card;
    for (const item of cards) {
      item.classList.toggle('is-selected', item === card);
      const link = item.querySelector('a');
      if (item === card) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (!card) {
      title.textContent = "Choose a conversation";
      meta.textContent = '';
      source.hidden = true;
      return;
    }
    title.textContent = card.querySelector('h2').textContent;
    meta.textContent = [...card.querySelector('.conversation-library-meta').children].map(el => el.textContent).join(' · ');
    source.href = card.querySelector('a').href;
    source.hidden = false;
  }
  function revealSelected() {
    if (view !== 'player' || !selected || selected.hidden) return;
    const item = selected.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    if (item.top < viewport.top) list.scrollTop -= viewport.top - item.top + 2;
    else if (item.bottom > viewport.bottom) list.scrollTop += item.bottom - viewport.bottom + 2;
  }
  async function select(card, { play = false } = {}) {
    if (card === selected && mounted) {
      if (play) player.querySelector('[data-learn-play-dialogue]')?.click();
      return;
    }
    if (card === selected && loading) return;
    clearPlayer();
    markSelected(card);
    revealSelected();
    if (!card) { setStatus(''); return; }
    const version = requestVersion;
    const preview = card.querySelector('[data-preview-conversation]');
    loading = true;
    card.setAttribute('aria-busy', 'true');
    preview.disabled = true;
    preview.querySelector('span').textContent = "Loading";
    setStatus("Loading the conversation…");
    try {
      const doc = await fetchArticle(card.dataset.source);
      if (version !== requestVersion) return;
      const dialogue = doc.querySelectorAll('.article-body [data-learn-dialogue]')[Number(card.dataset.index)];
      if (!dialogue) throw new Error('Dialogue unavailable');
      player.append(document.importNode(dialogue, true));
      mounted = window.JCLearnArticle.mount(player);
      const playback = player.querySelector('[data-learn-play-dialogue]');
      if (playback) {
        const sync = () => {
          const playing = playback.getAttribute('aria-pressed') === 'true';
          preview.setAttribute('aria-pressed', String(playing));
          preview.querySelector('span').textContent = playing ? "Stop" : "Listen";
        };
        observer = new MutationObserver(sync);
        observer.observe(playback, { attributes: true, attributeFilter: ['aria-pressed'] });
        if (play) playback.click();
        sync();
      } else {
        preview.querySelector('span').textContent = "Audio unavailable";
      }
      preview.disabled = !playback;
      setStatus('');
    } catch (error) {
      if (version !== requestVersion) return;
      setStatus("Could not load the conversation. Open the source article to try again.");
      preview.querySelector('span').textContent = "Try again";
      preview.disabled = false;
    } finally {
      if (version === requestVersion) {
        loading = false;
        card.removeAttribute('aria-busy');
      }
    }
  }
  function changeView(next, { write = true } = {}) {
    view = next === 'player' ? 'player' : 'gallery';
    root.dataset.view = view;
    playerContainer.hidden = view !== 'player';
    viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.viewButton === view)));
    if (view === 'player' && (!selected || !visibleCards.includes(selected))) select(visibleCards[0]);
    revealSelected();
    if (write) {
      try { localStorage.setItem(storageKey, view); } catch {}
      updateUrl();
    }
  }
  function applyFilters() {
    const terms = search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    if (terms.length) loadAlternateSearch();
    visibleCards = cards.filter(card => {
      const searchable = card.dataset.search.toLocaleLowerCase() + ' ' + (alternateSearch.get(card.dataset.conversationId) || '');
      const matches = (!category.value || card.dataset.category.split(' ').includes(category.value))
        && (!level.value || card.dataset.level.split(' ').includes(level.value))
        && terms.every(term => searchable.includes(term));
      card.hidden = !matches;
      return matches;
    });
    count.textContent = visibleCards.length === 1 ? "1 conversation" : visibleCards.length + " conversations";
    empty.hidden = visibleCards.length > 0;
    if (selected && !visibleCards.includes(selected)) {
      select(view === 'player' ? visibleCards[0] : undefined);
      updateUrl(true);
    } else if (view === 'player' && !selected && visibleCards.length) {
      select(visibleCards[0]);
      updateUrl(true);
    }
    revealSelected();
  }
  function openCard(card) {
    select(card);
    changeView('player');
    if (matchMedia('(max-width: 760px)').matches) {
      title.focus({ preventScroll: true });
      playerContainer.scrollIntoView({ block: 'start' });
    }
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    const requested = byId.get(params.get('dialogue'));
    if (requested && visibleCards.includes(requested)) select(requested);
    else if (params.get('view') === 'gallery' && selected) select(undefined);
    changeView(params.get('view') || savedView() || 'gallery', { write: false });
  }
  for (const control of [search, category, level, ...viewButtons, ...root.querySelectorAll('button[data-open-conversation], button[data-preview-conversation]')]) control.disabled = false;
  search.addEventListener('input', applyFilters);
  category.addEventListener('change', applyFilters);
  level.addEventListener('change', applyFilters);
  viewButtons.forEach(button => button.addEventListener('click', () => changeView(button.dataset.viewButton)));
  root.querySelector('[data-back-to-list]').addEventListener('click', () => {
    changeView('gallery');
    viewButtons[0].focus();
  });
  for (const card of cards) {
    card.querySelectorAll('[data-open-conversation]').forEach(control => control.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openCard(card);
    }));
    card.querySelector('[data-preview-conversation]').addEventListener('click', () => {
      select(card, { play: true });
      updateUrl(true);
    });
  }
  window.addEventListener('popstate', restore);
  restore();
})();
