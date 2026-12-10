(() => {
  const reader = document.querySelector('.reader-pilot');
  const toc = reader?.querySelector('.article-sidebar-toc-list');
  if (!toc) return;

  const header = document.querySelector('.site-header');
  const related = reader.querySelector('.reader-side-column > .reader-related');
  const entries = [...toc.querySelectorAll('a[href^="#"]')].map(link => ({
    link,
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
  })).filter(entry => entry.heading);
  if (!entries.length) return;

  let current;
  let observer;
  let rootMargin;
  const passed = new Set();

  function select(entry) {
    if (entry === current) return;
    if (current) current.link.removeAttribute('aria-current');
    current = entry;
    const link = current.link;
    link.setAttribute('aria-current', 'location');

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

    if (!('IntersectionObserver' in window)) return;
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

  select(entries[0]);
  measure();
  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(measure);
    for (const element of [reader, header, related]) {
      if (element) resize.observe(element);
    }
  }
})();
