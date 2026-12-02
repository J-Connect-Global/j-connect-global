// Shared three-mode article and resource list presentation.
window.JConnectListViews = {
  normalize(mode, fallback = 'grid') {
    return ['grid', 'list', 'compact'].includes(mode) ? mode : fallback;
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
  bind(toggle, container, initial = 'grid', onChange) {
    const buttons = [...toggle.querySelectorAll('[data-view-mode]')];
    const select = mode => {
      this.apply(container, mode, buttons);
      onChange?.(mode);
    };
    buttons.forEach(button => button.addEventListener('click', () => {
      toggle.dataset.viewChanged = 'true';
      select(button.dataset.viewMode);
    }));
    select(this.normalize(initial));
    return select;
  }
};
