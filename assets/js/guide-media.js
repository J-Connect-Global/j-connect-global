(() => {
  const body = document.querySelector('.article-body');
  if (!body) return;
  const en = document.documentElement.lang === 'en';
  const { guideMedia: mapPath, guideMyMaps } = document.currentScript.dataset;
  const illustration = mapPath === 'travel-atlas' ? body.querySelector('.travel-atlas') : [...body.querySelectorAll('figure img')].find(img => img.getAttribute('src') === mapPath)?.closest('figure');
  let stops = [...body.querySelectorAll('a.article-heading-map')].map(link => ({
    name: document.getElementById(link.getAttribute('aria-describedby'))?.textContent.trim(),
    query: new URL(link.href).searchParams.get('query'),
    href: link.href
  })).filter(stop => stop.query && stop.name);

  // The long weekend guide already has a precise location link in every
  // destination section. Reuse those links rather than duplicating URLs.
  if (!stops.length && mapPath === 'travel-atlas') {
    stops = [...body.querySelectorAll('h3')].filter(h => h.querySelector('.travel-spot-number')).map(heading => {
      for (let next = heading.nextElementSibling; next && !next.matches('h2,h3'); next = next.nextElementSibling) {
        const link = next.querySelector('a[href^="https://www.google.com/maps/search/"]');
        if (link) return { name: heading.textContent.trim(), query: new URL(link.href).searchParams.get('query'), href: link.href };
      }
      return null;
    }).filter(stop => stop?.query);
  }

  function make(tag, className, parent, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    parent?.append(node);
    return node;
  }

  if (illustration && stops.length) {
    const map = make('div', 'cologne-market-map guide-map');
    illustration.before(map);
    const bar = make('div', 'cologne-map-switches', map);
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', en ? 'Map view' : '地図の表示切替');
    const panels = [make('div', '', map), make('div', 'cologne-map-google', map)];
    panels[0].append(illustration);
    const frameBox = make('div', 'guide-map-frame', panels[1]);
    const links = make('div', 'guide-map-links', panels[1]);
    const choose = make('select', '', links);
    choose.setAttribute('aria-label', en ? 'Choose a destination' : '地図で見る地点');
    stops.forEach(({ name }, i) => choose.add(new Option(name, String(i))));
    const external = make('a', '', links, en ? 'Open in Google Maps' : 'Google マップで開く');
    external.target = '_blank';
    external.rel = 'noopener noreferrer';
    function showMap(url, title) {
      const frame = document.createElement('iframe');
      frame.title = title;
      frame.referrerPolicy = 'no-referrer';
      frame.allowFullscreen = true;
      frame.src = url.href;
      frameBox.replaceChildren(frame);
    }
    function loadStop() {
      const stop = stops[choose.selectedIndex];
      external.href = stop.href;
      const url = new URL('https://www.google.com/maps');
      url.search = new URLSearchParams({ q: stop.query, hl: en ? 'en' : 'ja', z: '16', output: 'embed' });
      showMap(url, stop.name + ' · Google Maps');
    }
    choose.addEventListener('change', loadStop);
    const titles = en ? ['Illustrated map', 'Google Maps'] : ['イラストマップ', 'Google マップ'];
    const tabs = titles.map((title, i) => {
      const tab = make('button', '', bar, title);
      tab.type = 'button';
      tab.id = 'guide-tab-' + i;
      tab.setAttribute('role', 'tab');
      panels[i].id = 'guide-panel-' + i;
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', tab.id);
      tab.setAttribute('aria-controls', panels[i].id);
      tab.addEventListener('click', () => activate(i));
      tab.addEventListener('keydown', event => {
        const to = { ArrowRight: 1 - i, ArrowLeft: 1 - i, Home: cologneWalk ? 1 : 0, End: cologneWalk ? 0 : 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        tabs[to].focus();
        activate(to);
      });
      return tab;
    });
    function activate(index) {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
      // Third-party maps are requested only after the visitor selects this view.
      if (index && !frameBox.firstChild) loadStop();
    }
    const cologneWalk = mapPath.endsWith('/cologne-city-guide-guide-map-v2.webp') && stops.length === 7;
    if (cologneWalk) {
      // Keep the overview local until the reader requests an external map.
      const routes = make('div', 'guide-map-links', panels[1]);
      panels[1].prepend(routes);
      const addWalk = (first, last, label) => {
        const url = new URL('https://www.google.com/maps/dir/');
        url.search = new URLSearchParams({
          api: '1',
          travelmode: 'walking',
          origin: stops[first].query,
          destination: stops[last].query,
          waypoints: stops.slice(first + 1, last).map(stop => stop.query).join('|')
        });
        const link = make('a', '', routes, label);
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      };
      addWalk(0, 3, en ? '①–④ Station to Fischmarkt on foot' : '①〜④ 中央駅から魚市場まで歩く');
      addWalk(3, 6, en ? '④–⑦ Via Museum Ludwig to Deutz' : '④〜⑦ 美術館と橋を経てドイツ地区へ');
      const open = make('button', '', frameBox, en ? 'Show the selected stop on Google Maps' : '選んだ地点をGoogle マップで表示');
      open.type = 'button';
      open.addEventListener('click', loadStop);
      external.href = stops[0].href;
      panels[1].insertBefore(links, frameBox);
      bar.prepend(tabs[1]);
    }
    if (guideMyMaps) {
      const overview = new URL('https://www.google.com/maps/d/embed');
      overview.search = new URLSearchParams({ mid: guideMyMaps, hl: en ? 'en' : 'ja' });
      const viewer = new URL('https://www.google.com/maps/d/viewer');
      viewer.search = overview.search;
      const overviewLink = make('a', '', links, en ? 'Open all stops in Google My Maps' : 'Google マイマップで全地点を開く');
      overviewLink.href = viewer.href;
      overviewLink.target = '_blank';
      overviewLink.rel = 'noopener noreferrer';
      const overviewButton = make('button', '', links, en ? 'Show all stops on the map' : '全地点を地図で表示');
      overviewButton.type = 'button';
      overviewButton.addEventListener('click', () => showMap(overview, overviewLink.textContent));
      links.prepend(overviewButton, overviewLink);
    }
    activate(cologneWalk ? 1 : 0);
  }

  // Every image is already in the Markdown and the bilingual HTML. No separate
  // gallery request, hidden captions or placeholder images are required at rest.
  for (const group of body.querySelectorAll('.article-editorial-photo-gallery.article-link-grid')) {
    const [lead, ...others] = group.querySelectorAll(':scope > figure');
    if (!others.length || ![lead, ...others].every(f => f.querySelector('a.article-inline-image-zoom') && f.querySelector('figcaption'))) continue;
    // The viewer promotes the first grid cell to the full article width.
    // A single supporting photo also occupies a complete row.
    for (const figure of [lead, ...others]) {
      const img = figure.querySelector('a.article-inline-image-zoom img[srcset]');
      if (!img) continue;
      const columns = figure === lead ? 1 : Math.min(4, others.length);
      if (figure !== lead && columns === 1) {
        img.style.aspectRatio = `auto ${img.getAttribute('width')} / ${img.getAttribute('height')}`;
      }
      img.sizes = columns === 1
        ? '(max-width: 760px) calc(100vw - 24px), min(960px, 100vw)'
        : `auto, min(${Math.ceil(960 / columns)}px, ${100 / columns}vw)`;
    }
    group.dataset.guideGallery = '';
  }
})();
