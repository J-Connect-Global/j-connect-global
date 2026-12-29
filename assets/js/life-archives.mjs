export function mountLivingArchives(guides) {
  const links = document.querySelector('[data-life-archive-links]');
  const panel = document.querySelector('[data-life-archive-panel]');
  const english = document.documentElement.lang === 'en';
  const sections = new Map();
  let source;
  let requested;
  let loadedControls;

  function show(categories) {
    const group = categories.includes('観光') ? 'events' : categories.includes('季節・文化') ? 'columns' : '';
    const view = new URLSearchParams(location.search).get('archive');
    requested = view === group ? view : '';
    links.hidden = !group;
    for (const link of links.querySelectorAll('a')) {
      const current = link.dataset.lifeArchive ? requested === link.dataset.lifeArchive : !requested && group === link.dataset.archiveGuide;
      link.hidden = (link.dataset.lifeArchive || link.dataset.archiveGuide) !== group;
      if (current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    guides.hidden = Boolean(requested);
    panel.hidden = !requested;
    if (requested) showArchive(requested);
  }

  function showStatus(text, role, fallback) {
    const status = document.createElement('p');
    status.setAttribute('role', role);
    status.textContent = text;
    if (fallback) {
      const link = fallback.cloneNode(true);
      link.removeAttribute('aria-current');
      link.href = new URL('../events/#' + fallback.dataset.lifeArchive, location.href);
      status.append(' ', link);
    }
    panel.replaceChildren(status);
  }

  async function showArchive(view) {
    if (sections.has(view)) {
      if (panel.firstChild !== sections.get(view)) panel.replaceChildren(sections.get(view));
      await loadedControls;
      if (requested === view) window.dispatchEvent(new Event('jconnect:life-archive'));
      return;
    }
    const fallback = links.querySelector('[data-life-archive="' + view + '"]');
    showStatus(english ? 'Loading the list…' : '一覧を読み込んでいます…', 'status');
    try {
      source ??= fetch(new URL('../events/', location.href).pathname).then(response => {
        if (!response.ok) throw new Error('Archive unavailable');
        return response.text();
      }).then(html => new DOMParser().parseFromString(html, 'text/html')).catch(error => {
        source = undefined;
        throw error;
      });
      const archive = (await source).getElementById(view);
      if (!archive) throw new Error('Missing archive');
      if (requested !== view || sections.has(view)) return;
      const section = document.importNode(archive, true);
      section.id = 'living-archive-' + view;
      panel.replaceChildren(section);
      sections.set(view, section);
      if (!loadedControls) {
        for (const name of ['destination-hubs', 'category-lists']) {
          const style = document.createElement('link');
          style.rel = 'stylesheet';
          style.href = '/assets/css/' + name + '.css';
          document.head.append(style);
        }
        loadedControls = import('/assets/js/news.js');
      }
      await loadedControls;
      if (requested === view) window.dispatchEvent(new Event('jconnect:life-archive'));
    } catch {
      sections.delete(view);
      if (requested === view) showStatus(english ? 'The list is currently unavailable. Open the archive directly.' : '一覧を読み込めませんでした。既存の一覧を直接開けます。', 'alert', fallback);
    }
  }

  links.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    if (link.dataset.lifeArchive) url.searchParams.set('archive', link.dataset.lifeArchive);
    else url.searchParams.delete('archive');
    if (url.href !== location.href) history.pushState(history.state, '', url);
    window.dispatchEvent(new Event('jconnect:header-filter'));
  });
  return { show };
}
