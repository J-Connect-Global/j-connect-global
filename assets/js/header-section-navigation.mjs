export function initializeHeaderNavigation(edition) {
  // Load page-specific reader actions alongside section navigation.
  if (/\/(?:my|community|community\/post|living\/(?:travel|[a-z0-9-]+-(?:travel-guide|weekend-trip)|anmeldung-guide|elterngeld-guide-germany|birth-procedures-germany)|events\/(?:[^/]*christmas[^/]*|dresden-striezelmarkt-2026-guide))\/(?:index\.html)?$/.test(location.pathname)) {
    import('/assets/js/living-updates/start.js').catch(() => { /* Keep the original site usable offline. */ });
  }

  const editionRoot = '/germany/' + edition + '/';
  const en = edition === 'en';
  const menu = document.querySelector('.site-header .category-dropdown');
  const ribbon = [...document.querySelectorAll('.site-header .header-nav a')];
  const german = ribbon.find(link => link.pathname === editionRoot + 'learn-german/');
  if (german) {
    ribbon.splice(ribbon.indexOf(german), 1);
    ribbon.push(german);
    german.parentElement.append(german);
  }
  if (menu && ribbon.length) {
    const root = '/germany/' + edition + '/';
    const links = [...menu.querySelectorAll('a')];
    const tools = links.find(link => link.pathname === root + 'tools/');
    const about = links.find(link => link.pathname === root + 'about/');
    function decorate(link) {
      const emoji = link.querySelector('[aria-hidden]')?.cloneNode(true) || document.createElement('span');
      emoji.setAttribute('aria-hidden', 'true');
      if (!emoji.textContent) emoji.textContent = link === tools ? '✨' : 'ℹ️';
      const label = link.querySelector('[data-nav-label]')?.cloneNode(true) || document.createElement('span');
      if (!label.textContent) label.textContent = link.textContent.trim();
      const copy = link.cloneNode(false);
      copy.append(emoji, label);
      return copy;
    }
    menu.replaceChildren(...[tools, ...ribbon, about].filter(Boolean).map(decorate));
  }
  const subnav = document.querySelector('.header-subnav');
  if (!subnav) return;
  if (location.pathname === editionRoot + 'my/') {
    const home = ribbon.find(link => link.pathname === editionRoot);
    home?.classList.add('active');
    home?.setAttribute('aria-current', 'location');
  }
  for (const link of subnav.querySelectorAll('a')) {
    const target = new URL(link.href);
    if (target.pathname === editionRoot && target.searchParams.get('home') === 'weekly') {
      target.pathname += 'my/';
      target.search = '';
      link.textContent = 'My J-Connect';
    } else if (target.pathname === editionRoot && target.searchParams.get('home') === 'guide') {
      target.searchParams.set('home', 'appearance');
      link.textContent = en ? 'Appearance' : '見た目の設定';
    } else if (target.pathname === editionRoot + 'events/' && target.hash === '#news') {
      target.hash = '';
      if (!target.search) link.textContent = en ? 'All' : 'すべて';
    } else if (target.pathname === editionRoot + 'living/travel/') {
      target.pathname = editionRoot + 'living/';
      target.searchParams.set('category', '観光');
      link.textContent = en ? 'Travel & events' : '観光・イベント';
    } else if (target.pathname === editionRoot + 'living/' && target.hash === '#columns') {
      target.hash = '';
      if (target.searchParams.get('category') === '季節・文化') {
        link.textContent = en ? 'Culture & columns' : '文化・コラム';
      }
    }
    link.href = target.href;
  }
  updateCatalogueLinks(subnav, editionRoot, en);
  const sections = [...subnav.querySelectorAll('a')];
  if (sections.length) initializeSectionNavigation(sections);
  window.dispatchEvent(new Event('jconnect:header-filter'));
}

function updateCatalogueLinks(nav, root, english) {
  const links = [...nav.querySelectorAll('a')];
  const find = (path, key, value) => links.find(link => link.pathname === root + path &&
    new URL(link.href).searchParams.get(key)?.split(',').includes(value));
  function addAll(path) {
    const all = document.createElement('a');
    all.href = root + path;
    all.textContent = english ? 'All' : 'すべて';
    nav.prepend(all);
  }
  const housing = find('living/', 'category', '住まい');
  const money = find('living/', 'category', 'お金・税金');
  const child = find('living/', 'category', '家族・子育て');
  if (housing && money && child) {
    const combined = new URL(housing.href);
    combined.searchParams.set('category', [combined.searchParams.get('category'), new URL(money.href).searchParams.get('category')].join(','));
    housing.href = combined.href;
    housing.textContent = english ? 'Housing & money' : '住まい・家計';
    if (money.hasAttribute('aria-current')) housing.setAttribute('aria-current', 'location');
    money.remove();
    const childTarget = new URL(child.href);
    childTarget.searchParams.set('category', '家族・子育て');
    child.href = childTarget.href;
    child.textContent = english ? 'Parenting' : '子育て';
    addAll('living/');
  }
  const buying = find('community/', 'post_type', '買います');
  const giveaway = find('community/', 'post_type', '譲ります');
  const wanted = find('community/', 'post_type', '探しています');
  const meetups = find('community/', 'post_type', '友達募集');
  if (buying && giveaway && wanted && meetups) {
    giveaway.before(buying);
    const combined = new URL(meetups.href);
    combined.searchParams.set('post_type', ['探しています', '友達募集', 'イベント'].join(','));
    meetups.href = combined.href;
    meetups.textContent = english ? 'Meetups & requests' : '交流・募集';
    if (wanted.hasAttribute('aria-current')) meetups.setAttribute('aria-current', 'location');
    wanted.remove();
    addAll('community/');
  }

  const german = root + 'learn-german/';
  const audio = links.find(link => link.pathname === german + 'conversations/');
  const cards = links.find(link => link.pathname === german + 'flashcards/');
  const ai = links.find(link => link.pathname === root + 'tools/conversation/');
  const articles = links.find(link => link.pathname === german && link.hash === '#phrase-library');
  const roadmap = links.find(link => link.pathname === german && link.hash === '#learning-routes');
  if (audio && cards && ai && articles && roadmap) {
    const features = document.createElement('a');
    features.href = german;
    features.textContent = english ? 'Features' : '特集';
    roadmap.textContent = english ? 'Roadmap' : 'ロードマップ';
    nav.replaceChildren(features, articles, audio, ai, cards, roadmap);
  }
}

function initializeSectionNavigation(links) {
  const initialSection = links.find(link => link.hasAttribute('aria-current'));
  const root = document.querySelector('[data-category-navigation]');
  const heading = root?.querySelector('[data-category-heading]');
  const defaultHeading = heading?.textContent;
  const parameter = root?.dataset.categoryNavigation;
  const onPage = links.filter(link => link.pathname === location.pathname);
  const values = new Map(onPage.map(link => [link, new URL(link.href).searchParams.get(parameter)]));

  function updateSectionNavigation() {
    const current = new URL(location.href);
    const selected = current.searchParams.get(parameter);
    const nestedCommunityType = parameter === 'post_type' && ['レッスン', 'アルバイト'].includes(selected);
    const active = parameter
      ? onPage.find(link => values.get(link) && values.get(link) === selected)
        || onPage.find(link => selected && selected.split(',').every(type => values.get(link)?.split(',').includes(type)))
        || (nestedCommunityType && onPage.find(link => values.get(link)?.split(',').includes('探しています')))
        || (!selected && onPage.find(link => !values.get(link)))
      : onPage.find(link => {
          const filter = new URL(link.href).searchParams;
          return link.search && [...filter].every(([key, value]) => current.searchParams.get(key) === value);
        }) || onPage.find(link => link.hash && link.hash === current.hash)
          || onPage.find(link => !link.search && !link.hash) || initialSection;
    links.forEach(link => {
      link.classList.toggle('active', link === active);
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (heading) heading.textContent = selected && active ? active.textContent.trim() : defaultHeading;
  }

  if (parameter) {
    for (const link of onPage) {
      link.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        const url = new URL(location.href);
        const value = values.get(link);
        if (value) url.searchParams.set(parameter, value);
        else url.searchParams.delete(parameter);
        url.hash = '';
        if (parameter === 'post_type') url.searchParams.delete('community_type');
        if (parameter === 'news_category') {
          url.searchParams.delete('section');
          url.searchParams.delete('view');
        }
        const state = { ...history.state };
        if (parameter === 'category') {
          delete state.livingLimit;
          url.searchParams.delete('topic');
          url.searchParams.delete('archive');
        }
        if (url.href === location.href) return;
        history.pushState(state, '', url);
        window.dispatchEvent(new Event('jconnect:header-filter'));
      });
    }
  }

  updateSectionNavigation();
  window.addEventListener('popstate', updateSectionNavigation);
  window.addEventListener('hashchange', updateSectionNavigation);
  window.addEventListener('jconnect:header-filter', updateSectionNavigation);
}
