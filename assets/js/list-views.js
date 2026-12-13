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

  window.JConnectListViews = {
    normalize(mode, fallback = 'grid') {
      return modes.includes(mode) ? mode : fallback;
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
