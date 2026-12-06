document.addEventListener('DOMContentLoaded', function () {
  var categoryMenus = Array.prototype.slice.call(document.querySelectorAll('.header-category-menu'));
  var languageMenus = Array.prototype.slice.call(document.querySelectorAll('.header-language-menu'));
  if (categoryMenus.length) {
    categoryMenus.forEach(function (menu) {
      menu.addEventListener('focusout', function (event) {
        if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
      });
    });

    document.addEventListener('click', function (event) {
      categoryMenus.forEach(function (menu) {
        if (!menu.contains(event.target)) menu.removeAttribute('open');
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      categoryMenus.forEach(function (menu) {
        if (!menu.open) return;
        if (menu.contains(document.activeElement)) menu.querySelector('summary').focus();
        menu.open = false;
      });
    });
  }

  if (languageMenus.length) {
    document.addEventListener('click', function (event) {
      languageMenus.forEach(function (menu) {
        if (!menu.contains(event.target)) menu.removeAttribute('open');
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      languageMenus.forEach(function (menu) {
        menu.removeAttribute('open');
      });
    });
  }

  function initializeSectionGuide(guideSelector) {
    var guideLinks = Array.prototype.slice.call(document.querySelectorAll(guideSelector));
    if (!guideLinks.length || !('IntersectionObserver' in window)) return;

    var linkById = new Map(guideLinks.map(function (link) {
      var href = link.getAttribute('href') || '';
      return [href.charAt(0) === '#' ? href.slice(1) : '', link];
    }).filter(function (entry) {
      return entry[0];
    }));
    var sections = Array.from(linkById.keys()).map(function (id) {
      return document.getElementById(id);
    }).filter(Boolean);
    if (!sections.length) return;

    function setActiveGuideLink(id) {
      guideLinks.forEach(function (link) {
        link.classList.toggle('is-active', link === linkById.get(id));
      });
    }

    function updateActiveGuideLink() {
      var activationLine = window.innerHeight * 0.45;
      var current = sections[0];

      sections.forEach(function (section) {
        if (section.getBoundingClientRect().top <= activationLine) {
          current = section;
        }
      });

      setActiveGuideLink(current.id);
    }

    var observer = new IntersectionObserver(function () {
      updateActiveGuideLink();
    }, {
      rootMargin: '-20% 0px -55% 0px',
      threshold: [0.1, 0.35, 0.6]
    });

    sections.forEach(function (section) {
      observer.observe(section);
    });
    window.addEventListener('scroll', updateActiveGuideLink, { passive: true });
    window.addEventListener('resize', updateActiveGuideLink);
    updateActiveGuideLink();
  }

  initializeSectionGuide('.living-page-guide a');

  var eventsHub = document.querySelector('[data-events-hub]');
  if (eventsHub && eventsHub.querySelector('[data-events-search], [data-events-filter]')) {
    var eventsSearch = eventsHub.querySelector('[data-events-search]');
    var eventsSort = eventsHub.querySelector('[data-events-sort]');
    var eventsGrid = eventsHub.querySelector('#eventArticleGrid');
    var eventsEmpty = eventsHub.querySelector('[data-events-empty]');
    var eventsCards = Array.prototype.slice.call(eventsHub.querySelectorAll('[data-events-card]'));
    var eventsFilterButtons = Array.prototype.slice.call(eventsHub.querySelectorAll('[data-events-filter]'));
    var activeEventsFilter = 'all';
    var eventsFilterMap = {
      culture: ['日本文化', '文化', '映画'],
      seasonal: ['季節', '冬', 'クリスマス'],
      family: ['家族', '家族向け', '子連れ'],
      weekend: ['週末', 'おでかけ', 'マーケット'],
      nrw: ['NRW'],
      duesseldorf: ['Düsseldorf']
    };

    function eventsCardText(card) {
      return [
        card.dataset.search,
        card.dataset.title,
        card.dataset.summary,
        card.dataset.category,
        card.dataset.location,
        card.dataset.tags
      ].join(' ').toLowerCase();
    }

    function eventsFilterText(card) {
      return [
        card.dataset.filter,
        card.dataset.category,
        card.dataset.location,
        card.dataset.tags
      ].join(' ').toLowerCase();
    }

    function eventsMatchesFilter(card) {
      if (activeEventsFilter === 'all') return true;
      var terms = eventsFilterMap[activeEventsFilter] || [activeEventsFilter];
      var text = eventsFilterText(card);
      return terms.some(function (term) {
        return text.indexOf(String(term).toLowerCase()) !== -1;
      });
    }

    function eventsCompareCards(a, b) {
      var sortValue = eventsSort ? eventsSort.value : 'newest';

      if (sortValue === 'title') {
        return (a.dataset.title || '').localeCompare(b.dataset.title || '', 'ja');
      }

      if (sortValue === 'location') {
        return (a.dataset.location || '').localeCompare(b.dataset.location || '', 'ja')
          || (a.dataset.title || '').localeCompare(b.dataset.title || '', 'ja');
      }

      return String(b.dataset.published || '').localeCompare(String(a.dataset.published || ''))
        || (a.dataset.title || '').localeCompare(b.dataset.title || '', 'ja');
    }

    function updateEventsHub() {
      var query = eventsSearch ? eventsSearch.value.trim().toLowerCase() : '';
      var visibleCount = 0;

      eventsCards.sort(eventsCompareCards).forEach(function (card) {
        if (eventsGrid) eventsGrid.appendChild(card);

        var matchesSearch = !query || eventsCardText(card).indexOf(query) !== -1;
        var isVisible = matchesSearch && eventsMatchesFilter(card);
        card.hidden = !isVisible;
        if (isVisible) visibleCount += 1;
      });

      if (eventsEmpty) eventsEmpty.hidden = visibleCount !== 0;
    }

    eventsFilterButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        activeEventsFilter = button.getAttribute('data-events-filter') || 'all';
        eventsFilterButtons.forEach(function (item) {
          var isActive = item === button;
          item.classList.toggle('is-active', isActive);
          item.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
        updateEventsHub();
      });
    });

    if (eventsSearch) eventsSearch.addEventListener('input', updateEventsHub);
    if (eventsSort) eventsSort.addEventListener('change', updateEventsHub);
    updateEventsHub();
  }

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.article-sidebar-toc a[href^="#"]'));
  if (!tocLinks.length) return;

  var linksById = tocLinks.reduce(function (map, link) {
    var id = decodeURIComponent(link.getAttribute('href').slice(1));
    if (id) map[id] = link;
    return map;
  }, {});

  var headings = Object.keys(linksById)
    .map(function (id) {
      return document.getElementById(id);
    })
    .filter(Boolean);

  if (!headings.length) return;

  function setActiveLink(id) {
    tocLinks.forEach(function (link) {
      var isActive = link === linksById[id];
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function activeHeadingId(passedIds) {
    var activeIndex = 0;
    headings.forEach(function (heading, index) {
      if (passedIds.has(heading.id)) activeIndex = index;
    });
    return headings[activeIndex].id;
  }

  setActiveLink(headings[0].id);

  if ('IntersectionObserver' in window) {
    var passedIds = new Set();
    var observer;
    var lastMargin = '';
    var frame = 0;

    function observeHeadings() {
      frame = 0;
      var pageHeight = document.documentElement.scrollHeight;
      var activationLine = Math.min(130, window.innerHeight - 1);
      var rootMargin = pageHeight + 'px 0px ' + (activationLine - window.innerHeight) + 'px 0px';
      if (rootMargin === lastMargin) return;
      lastMargin = rootMargin;
      if (observer) observer.disconnect();
      passedIds.clear();

      // Observe every heading above the reading line, including after a jump.
      observer = new IntersectionObserver(function (entries, sourceObserver) {
        if (sourceObserver !== observer) return;
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            passedIds.add(entry.target.id);
          } else {
            passedIds.delete(entry.target.id);
          }
        });
        setActiveLink(activeHeadingId(passedIds));
      }, { rootMargin: rootMargin, threshold: 0 });

      headings.forEach(function (heading) {
        observer.observe(heading);
      });
    }

    function queueObserver() {
      if (!frame) frame = window.requestAnimationFrame(observeHeadings);
    }

    observeHeadings();
    window.addEventListener('resize', queueObserver);
    if ('ResizeObserver' in window) {
      new ResizeObserver(queueObserver).observe(document.body);
    }
  }
});

// スマホでは、長い絞り込み欄をたたんで一覧を先に見せる。キーワード欄は出したままにする。
(function () {
  if (!window.matchMedia) return;
  var mobile = window.matchMedia('(max-width: 759px)');
  var selector = '.filters.panel, .filters > .filter-panel, aside.filter-bar, .news-events-filter-pane';
  var panels = [];
  var counter = 0;

  function isHead(node) {
    return /^H[2-4]$/.test(node.tagName) || node.matches('.panel-title-row, .filter-panel-heading');
  }

  function keepsOpen(node) {
    return isHead(node) || node.classList.contains('jc-filter-toggle') ||
      Boolean(node.querySelector('input[type="search"], input[type="text"]')) || node.matches('input[type="search"], input[type="text"]');
  }

  function activeCount(panel) {
    var count = 0;
    panel.querySelectorAll('select').forEach(function (select) { if (select.selectedIndex > 0) count += 1; });
    panel.querySelectorAll('input[type="checkbox"]:checked').forEach(function () { count += 1; });
    panel.querySelectorAll('.active, .is-active, [aria-pressed="true"]').forEach(function (chip) {
      if (chip.matches('.reset-btn, .reset-button, .jc-filter-toggle') || !chip.parentElement) return;
      if (chip.parentElement.firstElementChild !== chip) count += 1;
    });
    return count;
  }

  function label(entry) {
    var count = activeCount(entry.panel);
    var open = !entry.panel.classList.contains('jc-filter-collapsed');
    entry.toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    entry.toggle.textContent = document.documentElement.lang === 'en'
      ? (open ? 'Hide filters' : 'Show filters' + (count ? ' (' + count + ' selected)' : ''))
      : (open ? '絞り込み条件を閉じる' : '絞り込み条件を開く' + (count ? '（' + count + '件を選択中）' : ''));
  }

  function setup(panel) {
    var children = Array.prototype.slice.call(panel.children);
    if (!children.some(function (child) { return !keepsOpen(child); })) return;
    if (!panel.id) panel.id = 'jcFilterPanel' + (++counter);
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'jc-filter-toggle';
    toggle.setAttribute('aria-controls', panel.id);
    var head = children.filter(isHead)[0];
    if (head) head.insertAdjacentElement('afterend', toggle); else panel.insertBefore(toggle, panel.firstChild);
    var entry = { panel: panel, toggle: toggle };
    toggle.addEventListener('click', function () {
      panel.classList.toggle('jc-filter-collapsed');
      label(entry);
    });
    ['click', 'change'].forEach(function (type) {
      panel.addEventListener(type, function (event) {
        if (event.target === toggle) return;
        window.setTimeout(function () { label(entry); }, 0);
      });
    });
    panels.push(entry);
  }

  function apply() {
    panels.forEach(function (entry) {
      entry.toggle.hidden = !mobile.matches;
      entry.panel.classList.toggle('jc-filter-collapsed', mobile.matches);
      entry.panel.classList.add('jc-filter-collapsible');
      label(entry);
    });
  }

  function init() {
    document.querySelectorAll(selector).forEach(setup);
    apply();
    if (mobile.addEventListener) mobile.addEventListener('change', apply); else if (mobile.addListener) mobile.addListener(apply);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  // 一覧の表示切替がある画面では、スマホは写真の小さいリスト表示から始める。
  window.addEventListener('load', function () {
    if (!mobile.matches) return;
    document.querySelectorAll('[data-view-mode="list"]').forEach(function (button) {
      var active = button.classList.contains('is-active') || button.classList.contains('active') || button.getAttribute('aria-pressed') === 'true';
      if (!active && !button.disabled && !button.closest('[data-jc-view-target], [data-view-changed]')) button.click();
    });
  });
})();

// スマホでは長い記事一覧を最初の12件だけ出し、「もっと見る」で12件ずつ足す。
// 絞り込みや並べ替えで一覧が変わったら、また12件から数え直す。
(function () {
  if (!window.matchMedia || !window.MutationObserver) return;
  var mobile = window.matchMedia('(max-width: 759px)');
  var STEP = 12;

  function setupList(list) {
    var shown = STEP;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'jc-show-more';
    button.hidden = true;
    list.insertAdjacentElement('afterend', button);

    function items() {
      return Array.prototype.filter.call(list.children, function (child) {
        return child.matches('article, [data-news-card], [data-living-card]');
      });
    }

    function apply() {
      var all = items();
      var eligible = all.filter(function (item) { return !item.hidden; });
      var limit = mobile.matches ? shown : Infinity;
      all.forEach(function (item) { item.classList.remove('jc-more-hidden'); });
      eligible.forEach(function (item, index) { if (index >= limit) item.classList.add('jc-more-hidden'); });
      var rest = eligible.length - Math.min(limit, eligible.length);
      button.hidden = rest <= 0;
      button.textContent = 'もっと見る（残り' + rest + '件）';
    }

    button.addEventListener('click', function () {
      var firstNew = items().filter(function (item) { return !item.hidden; })[shown];
      shown += STEP;
      apply();
      if (firstNew && firstNew.querySelector('a[href]')) firstNew.querySelector('a[href]').focus({ preventScroll: true });
    });
    new MutationObserver(function (mutations) {
      var changed = mutations.some(function (m) { return m.type === 'childList' ? m.target === list : m.target.parentElement === list; });
      if (changed) { shown = STEP; apply(); }
    }).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    if (mobile.addEventListener) mobile.addEventListener('change', apply); else if (mobile.addListener) mobile.addListener(apply);
    apply();
  }

  function init() {
    document.querySelectorAll('.news-events-grid').forEach(setupList);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
