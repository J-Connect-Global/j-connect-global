// Group publisher links without changing the original targets or inline notes.
export function enhanceReader(reader, english) {
  for (const img of reader.querySelectorAll('.article-body a.article-inline-image-zoom picture img')) {
    if (img.closest('.guide-map') || /[-/]map[-.]|\.svg$/.test(img.src)) continue;
    const width = Number(img.getAttribute('width'));
    if (width > 0 && width < 960) {
      const link = img.closest('a');
      link.style.maxWidth = width + 'px';
      link.style.marginInline = 'auto';
    }
    // A single, fixed-width <source> wins over the density-aware img.srcset.
    // Only remove identical resize candidates, never a separate crop or format.
    const candidates = img.srcset.split(',').map(item => item.trim().split(/\s+/)[0]);
    for (const source of img.parentElement.querySelectorAll('source[media]')) {
      if (/-\d+w\.webp$/.test(source.srcset) && candidates.includes(source.srcset)) source.remove();
    }
  }

  function sourceGroup(link) {
    if (!link) return english ? 'Notes' : '補足';
    const host = link.hostname.replace(/^www\./, '');
    const page = location.pathname;
    if (page.includes('/germany-opera-ballet-classical-guide/')) {
      if (['operamrhein.de', 'oper.koeln'].includes(host)) return english ? 'Performance calendars' : '公演日程・予約';
      if (['theaterdo.de', 'semperoper.de'].includes(host)) return english ? 'Seats and prices' : '座席・料金';
      if (host === 'staatsoper.de') return english ? 'Booking dates' : '発売日・申込み';
    }
    if (page.includes('/nrw-winter-outlet-shopping/')) {
      if (link.pathname.includes('ochtrup')) return english ? 'Ochtrup' : 'オホトルプ';
      if (link.pathname.includes('roermond')) return english ? 'Roermond' : 'ルールモント';
      if (host === 'cityoutletbadmuenstereifel.com') return english ? 'Bad Münstereifel' : 'バート・ミュンスターアイフェル';
    }
    if (page.includes('/german-bread-culture/')) {
      if (['unesco.de', 'museumbrotundkunst.de'].includes(host)) return english ? 'Bread culture and history' : 'パンの文化と歴史';
      if (['verbraucherzentrale.bayern', 'deutsche-lebensmittelbuch-kommission.de'].includes(host)) return english ? 'Ingredients and labelling' : '原材料と表示';
      if (host === 'brotinstitut.de') return english ? 'Bread register' : 'パンの種類と登録簿';
    }
    if (page.includes('/nrw-family-day-trips/')) {
      if (['nrw-tourismus.de', 'stadtwerke-hilden.de'].includes(host)) return english ? 'Rainy days and swimming' : '雨の日・プール';
      if (['aquazoo-duesseldorf.de', 'neanderthal.de'].includes(host)) return english ? 'Museums' : '博物館・水族館';
      if (['irrland.de', 'kinderbauernhof-neuss.de'].includes(host)) return english ? 'Outdoor play' : '農園・外遊び';
    }
    if (page.includes('/duesseldorf-weekend-trips/')) {
      if (host === 'int.bahn.de') return english ? 'International trains from Germany' : 'ドイツ発の国際列車';
      if (['ns.nl', 'b-europe.com'].includes(host)) return english ? 'Netherlands and Belgium' : 'オランダ・ベルギー';
      if (['mobiliteit.lu', 'sncf-connect.com'].includes(host)) return english ? 'Luxembourg and France' : 'ルクセンブルク・フランス';
    }
    // Prefer the publisher already named in a bilingual source label. Keep
    // the complete accessible name when the card heading carries that prefix.
    const text = link.textContent.trim();
    const parts = text.match(/^(.{2,52}?)(?:｜|：|: | [•–—] )(.+)$/);
    if (parts && !link.childElementCount && !link.hasAttribute('aria-label') && !/^\d+$/.test(parts[1])) {
      link.setAttribute('aria-label', text);
      link.textContent = parts[2].trim();
      return parts[1].trim().replace(/^www\./, '');
    }
    return host || (english ? 'References' : '参考資料');
  }

  let section = reader.querySelector('section.official-source-section');
  const inline = [...reader.querySelectorAll('.article-body > h2[id^="公式情報"]')]
    .find(node => /^公式情報(?:-|と確認日|$)/.test(node.id));
  if (!section && !inline) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/css/reader-sources.css';
  document.head.append(css);
  section ??= document.createElement('section');
  section.classList.add('related-section', 'official-source-section', 'reader-sources');
  const original = section.querySelector(':scope > h3');
  const heading = inline || document.createElement('h2');
  if (!inline) heading.textContent = original?.textContent || (english ? 'Official information and sources' : '公式情報・参考ソース');
  original?.remove();

  // Preserve authored notes, anchors and checked dates. A reference chapter
  // sometimes precedes a conclusion, so stop at the next chapter or back link.
  const notes = document.createDocumentFragment();
  if (inline) {
    inline.classList.remove('official-source-section');
    while (inline.nextElementSibling?.matches('ul, p:not(:has(.article-back-link))')) {
      notes.append(inline.nextElementSibling);
    }
    for (const a of reader.querySelectorAll('.article-sidebar-toc-list a, .article-mobile-toc a')) {
      if (a.hash && decodeURIComponent(a.hash.slice(1)) === inline.id) {
        const item = a.closest('li');
        item?.parentElement.append(item);
      }
    }
  }
  const existing = new Set([...notes.querySelectorAll('a[href]')].map(link => link.href));
  const items = [...section.querySelectorAll(':scope > ul > li')];
  for (const item of items) {
    const link = item.querySelector('a[href]');
    if (!link || item.textContent.trim() !== link.textContent.trim()) continue;
    const generic = /^(公式情報を確認する|Visit the official event listing|(?:Check|Verify|View|See) (?:the )?official information)$/i.test(link.textContent.trim());
    const duplicate = items.some(other => other !== item && other.querySelector('a')?.href === link.href
      && other.textContent.trim() !== item.textContent.trim());
    if (existing.has(link.href) || (generic && duplicate)) item.remove();
  }
  section.prepend(heading, notes);
  for (const list of section.querySelectorAll(':scope > ul')) {
    const grid = document.createElement('div');
    grid.className = 'reader-source-grid';
    const groups = new Map();
    for (const item of [...list.children]) {
      const label = sourceGroup(item.querySelector('a[href]'));
      if (!groups.has(label)) {
        const card = document.createElement('div');
        const title = document.createElement('h3');
        title.textContent = label;
        const links = document.createElement('ul');
        card.append(title, links);
        grid.append(card);
        groups.set(label, links);
      }
      groups.get(label).append(item);
    }
    if (groups.size) list.replaceWith(grid);
    else list.remove();
  }
  const footer = reader.querySelector('.reader-related-footer');
  if (footer) footer.after(section);
  else reader.append(section);
}
