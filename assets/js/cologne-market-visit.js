(() => {
  const map = document.querySelector('[data-cologne-map]');
  if (map) {
    const switches = map.querySelector('[data-map-switches]');
    const tabs = [...switches.querySelectorAll('[role="tab"]')];
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    const media = map.querySelector('[data-map-media]');

    function activate(tab) {
      for (const [index, control] of tabs.entries()) {
        const selected = control === tab;
        control.setAttribute('aria-selected', String(selected));
        control.tabIndex = selected ? 0 : -1;
        panels[index].hidden = !selected;
      }

      if (panels[1].hidden || media.firstElementChild) return;
      const frame = document.createElement('iframe');
      frame.title = media.getAttribute('aria-label');
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer';
      frame.allowFullscreen = true;
      const source = new URL(media.dataset.src);
      source.searchParams.set('hl', document.documentElement.lang);
      frame.src = source.href;
      media.append(frame);
    }

    switches.hidden = false;
    for (const [index, tab] of tabs.entries()) {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', event => {
        const targets = { ArrowLeft: tabs[1 - index], ArrowRight: tabs[1 - index], Home: tabs[0], End: tabs[1] };
        const target = targets[event.key];
        if (!target) return;
        event.preventDefault();
        target.focus();
        activate(target);
      });
    }
  }

  const video = document.querySelector('[data-cologne-video]');
  if (video) {
    const media = video.querySelector('[data-src]');

    function loadVideo() {
      const player = document.createElement('iframe');
      player.title = media.getAttribute('aria-label');
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.allow = 'encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.src = media.dataset.src;
      media.append(player);
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loadVideo();
      }, { rootMargin: '200px' });
      observer.observe(media);
    } else {
      loadVideo();
    }
  }
})();
