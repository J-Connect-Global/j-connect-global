(async () => {
  const reader = document.querySelector('.reader-pilot');
  const toc = reader?.querySelector('.article-sidebar-toc-list');
  if (!reader) return;

  const english = document.documentElement.lang === 'en';

  if (!reader.querySelector('.cologne-sources') &&
      reader.querySelector('section.official-source-section, .article-body > h2[id^="公式情報"], a.article-inline-image-zoom picture source')) {
    try {
      const { enhanceReader } = await import('/assets/js/reader-sources.js');
      enhanceReader(reader, english);
    } catch {
      // The static sources and navigation still work if the module is unavailable.
    }
  }

  const header = document.querySelector('.site-header');
  const related = reader.querySelector('.reader-side-column > .reader-related');
  const entries = [...(toc?.querySelectorAll('a[href^="#"]') ?? [])].map(link => ({
    link,
    chapter: link.closest('.reader-toc-chapters > li').querySelector(':scope > a'),
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
  })).filter(entry => entry.heading);

  let current;
  let activeLink;
  let headingsOnly = false;
  let observer;
  let rootMargin;
  const passed = new Set();

  function select(entry, reveal = false) {
    current = entry;
    const link = headingsOnly ? entry.chapter : entry.link;
    if (link !== activeLink) {
      activeLink?.removeAttribute('aria-current');
      activeLink = link;
      link.setAttribute('aria-current', 'location');
    } else if (!reveal) {
      return;
    }

    // Scroll inside the TOC without moving the article or shifting focus.
    if (!toc.clientHeight) return;
    if (link.offsetTop < toc.scrollTop) toc.scrollTop = link.offsetTop - 4;
    const overflow = link.offsetTop + link.offsetHeight - toc.scrollTop - toc.clientHeight;
    if (overflow > 0) toc.scrollTop += overflow + 4;
  }

  function measure() {
    const top = (header?.offsetHeight ?? 0) + 12;
    const relatedHeight = related ? related.offsetHeight + 14 : 0;
    const available = window.innerHeight - top - relatedHeight - 16;
    reader.style.setProperty('--reader-top', top + 'px');
    // Keep the normal desktop rail together when a usable portion of the
    // TOC fits above the related cards. Short windows let the cards flow.
    reader.toggleAttribute('data-reader-sticky', available >= 145);
    reader.style.setProperty('--reader-toc-height', Math.max(145, available) + 'px');

    if (!entries.length || !('IntersectionObserver' in window)) return;
    const readingLine = top + 12;
    // Observe everything below the reading line so fast jumps also report
    // headings that move directly from below the viewport to above the line.
    const margin = `-${readingLine}px 0px ${document.documentElement.scrollHeight}px 0px`;
    if (margin === rootMargin) return;
    observer?.disconnect();
    rootMargin = margin;
    observer = new IntersectionObserver(changes => {
      for (const change of changes) {
        if (change.boundingClientRect.top < (change.rootBounds?.top ?? readingLine)) {
          passed.add(change.target);
        } else {
          passed.delete(change.target);
        }
      }
      select(entries.findLast(entry => passed.has(entry.heading)) ?? entries[0]);
    }, { rootMargin, threshold: 1 });
    for (const { heading } of entries) observer.observe(heading);
  }

  const subheadings = toc?.querySelectorAll('.reader-toc-chapters > li > ul');
  if (subheadings?.length) {
    const title = toc.previousElementSibling;
    const titleRow = document.createElement('div');
    titleRow.className = 'reader-toc-title-row';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'reader-toc-view-toggle';
    toggle.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M2 3h12M6 8h8M2 13h12"/><path class="reader-toc-icon-extension" d="M2 8h4"/></svg>';
    const headingsLabel = english ? 'Show main headings only' : '大見出しのみ表示';
    const allLabel = english ? 'Show all headings' : 'すべての見出しを表示';
    toc.id = 'reader-desktop-toc';
    toggle.setAttribute('aria-controls', toc.id);
    toggle.setAttribute('aria-label', headingsLabel);
    toggle.setAttribute('aria-pressed', 'false');
    toggle.title = headingsLabel;
    title.before(titleRow);
    titleRow.append(title, toggle);

    toggle.addEventListener('click', () => {
      headingsOnly = !headingsOnly;
      toggle.setAttribute('aria-pressed', String(headingsOnly));
      toggle.title = headingsOnly ? allLabel : headingsLabel;
      for (const list of subheadings) list.hidden = headingsOnly;
      select(current, true);
    });
  }

  if (entries.length) select(entries[0]);
  measure();
  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(measure);
    for (const element of [reader, header, related]) {
      if (element) resize.observe(element);
    }
  }
})();
