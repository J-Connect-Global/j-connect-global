// A single preference for every three-mode catalogue, including both editions.
(() => {
  const key = 'jconnect-list-view';
  const change = 'jconnect:list-view';
  const modes = ['grid', 'list', 'compact'];
  let preference = 'list';

  function readPreference() {
    try {
      const stored = localStorage.getItem(key);
      if (modes.includes(stored)) preference = stored;
    } catch { /* The preference still works within this page. */ }
    return preference;
  }

  // Compare calendar days in Berlin, including across daylight-saving changes.
  const berlinDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
  function markNew(grid) {
    const today = Date.parse(berlinDay.format(new Date()));
    for (const card of grid.querySelectorAll('[data-published]')) {
      const age = (today - Date.parse(card.dataset.published.slice(0, 10))) / 86400000;
      card.toggleAttribute('data-new', age >= 0 && age < 7);
    }
  }

  const fallback = '/assets/img/placeholders/jconnect-default-card.webp';
  function recoverImage(image) {
    if (image.getAttribute('src') === fallback) return;
    image.removeAttribute('srcset');
    image.src = fallback;
    image.classList.add('is-fallback-image');
  }
  function initializeCards(grid) {
    grid.addEventListener('error', event => {
      if (event.target instanceof HTMLImageElement) recoverImage(event.target);
    }, true);
    for (const image of grid.querySelectorAll('img')) {
      if (image.complete && !image.naturalWidth) recoverImage(image);
    }
    markNew(grid);
  }

  window.addEventListener('pageshow', event => {
    if (event.persisted) markNew(document);
  });

  // The shortcuts use exactly the same matching and results as typed queries.
  function topicFilters(input, topics, onReset) {
    const english = document.documentElement.lang === 'en';
    const bar = document.createElement('div');
    bar.className = 'catalogue-topics';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', english ? 'Filter by topic' : 'テーマで絞り込む');
    function add(label, action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', action);
      bar.append(button);
      return button;
    }
    const clear = add(english ? 'Clear filters' : '絞り込みを解除', () => {
      onReset();
      input.focus({ preventScroll: true });
    });
    clear.className = 'catalogue-clear';
    const pills = topics.map(pair => {
      const term = pair[english ? 1 : 0];
      const button = add(term, () => {
        input.value = input.value.trim() === term ? '' : term;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      return { button, term };
    });
    input.closest('.news-list-toolbar').after(bar);
    return (matches, filtered, hasResults) => {
      clear.hidden = !filtered || !hasResults;
      for (const { button, term } of pills) {
        button.hidden = !matches(term);
        button.setAttribute('aria-pressed', String(input.value.trim() === term));
      }
      bar.hidden = clear.hidden && pills.every(item => item.button.hidden);
    };
  }

  window.JConnectListViews = {
    topicFilters,
    initializeCards,
    markNew,
    normalize(mode, fallback = 'grid') {
      return modes.includes(mode) ? mode : fallback;
    },
    matchesPeriod(value, selected) {
      if (!selected || selected === 'all') return true;
      const date = new Date(value);
      if (!Number.isFinite(date.getTime())) return false;
      const days = Number(selected);
      if (!Number.isFinite(days)) return true;
      const now = new Date();
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const start = new Date(end);
      start.setDate(end.getDate() - days);
      const comparable = new Date(date.toISOString().slice(0, 10) + 'T00:00:00');
      return comparable >= start && comparable <= end;
    },
    resultCount(total, count) {
      return document.documentElement.lang === 'en'
        ? `Showing ${count} of ${total}`
        : `${total}件中${count}件を表示しています`;
    },
    getPreference: readPreference,
    setPreference(mode) {
      if (!modes.includes(mode)) return;
      preference = mode;
      try { localStorage.setItem(key, mode); } catch { /* Storage is optional. */ }
      window.dispatchEvent(new Event(change));
    },
    watchPreference(render) {
      const update = () => render(readPreference());
      const onStorage = event => {
        if (event.key !== key && event.key !== null) return;
        preference = this.normalize(event.newValue, 'list');
        update();
      };
      window.addEventListener(change, update);
      window.addEventListener('pageshow', update);
      window.addEventListener('storage', onStorage);
      update();
      return () => {
        window.removeEventListener(change, update);
        window.removeEventListener('pageshow', update);
        window.removeEventListener('storage', onStorage);
      };
    },
    setButtons(buttons, mode, valueFor = button => button.dataset.viewMode) {
      for (const button of buttons) {
        const active = valueFor(button) === mode;
        button.classList.toggle('is-active', active);
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      }
    },
    apply(container, mode, buttons, valueFor) {
      container.classList.toggle('is-grid-view', mode === 'grid');
      container.classList.toggle('is-list-view', mode !== 'grid');
      container.classList.toggle('is-compact-view', mode === 'compact');
      this.setButtons(buttons, mode, valueFor);
    },
    bind(toggle, container, onChange) {
      const buttons = [...toggle.querySelectorAll('[data-view-mode]')];
      buttons.forEach(button => button.addEventListener('click', () => this.setPreference(button.dataset.viewMode)));
      return this.watchPreference(mode => {
        this.apply(container, mode, buttons);
        onChange?.(mode);
      });
    }
  };
})();
