(function (window) {
  const DEFAULT_IMAGE = "/assets/img/placeholders/jconnect-default-card.webp";
  const INVALID_IMAGE_VALUES = new Set(["", "#", "n/a", "null", "undefined"]);
  const SITE_NAME = window.JCONNECT_SITE_IDENTITY.serviceName;

  function cleanImageValue(value) {
    const text = String(value ?? "").trim();
    return INVALID_IMAGE_VALUES.has(text.toLowerCase()) ? "" : text;
  }

  function imageValues(value) {
    if (Array.isArray(value)) return value.flatMap(imageValues);
    if (value && typeof value === "object") return Object.values(value).flatMap(imageValues);
    if (typeof value === "string") {
      const text = cleanImageValue(value);
      if (!text) return [];
      if (/^\s*[\[{]/.test(text)) {
        try {
          return imageValues(JSON.parse(text));
        } catch {
          return [text];
        }
      }
      return text.split(/[\n,;]/).map(cleanImageValue).filter(Boolean);
    }
    return [];
  }

  function isValidImageValue(value) {
    return Boolean(cleanImageValue(value));
  }

  function resolveContentImage(item) {
    const source = item || {};
    const candidates = [
      source.company_logo_url,
      source.logo_url,
      source.image,
      source.image_url,
      source.imageUrl,
      source.image_url_1,
      source.hero_image,
      source.heroImage,
      source.thumbnail,
      source.thumbnail_url,
      source.og_image,
      source.images
    ];
    const image = candidates.flatMap(imageValues).find(isValidImageValue);
    return image || DEFAULT_IMAGE;
  }

  function contentImageAlt(item) {
    const title = cleanImageValue(item && (item.title || item._title || item.name || item.position_title || item.company_name));
    const usesFallback = resolveContentImage(item) === DEFAULT_IMAGE;
    if (document.documentElement.lang === "en") {
      return usesFallback ? `Illustration for ${title || SITE_NAME}` : `Image for ${title || SITE_NAME}`;
    }
    if (usesFallback) return title ? `${title} の案内用イメージ` : `${SITE_NAME} の案内用イメージ`;
    return title ? `${title} の画像` : `${SITE_NAME} のコンテンツ画像`;
  }

  function applyFallbackImage(img) {
    if (!img || img.dataset.jconnectFallbackBound === "true") return;
    if (!img.dataset.fallbackSrc) img.dataset.fallbackSrc = DEFAULT_IMAGE;
    img.dataset.jconnectFallbackBound = "true";
    img.addEventListener("error", function () {
      const fallback = this.dataset.fallbackSrc || DEFAULT_IMAGE;
      if (this.getAttribute("src") === fallback) return;
      this.src = fallback;
      this.classList.add("is-fallback-image");
    });
  }

  window.JCONNECT_IMAGE_FALLBACK = Object.freeze({
    DEFAULT_IMAGE,
    DEFAULT_IMAGE_ABSOLUTE: `https://j-connect-global.com${DEFAULT_IMAGE}`,
    resolveContentImage,
    contentImageAlt,
    applyFallbackImage,
    isValidImageValue
  });
})(window);

(function (window) {
  const COPY = Object.freeze(document.documentElement.lang === "en" ? {
    loading: Object.freeze({ title: "Loading", body: "Please wait while we load the listings." }),
    empty: Object.freeze({ title: "No listings yet", body: "New listings will appear here once they are published." }),
    "not-available": Object.freeze({ title: "Listings are being prepared", body: "You can use the guide while we prepare the listings." }),
    error: Object.freeze({ title: "Could not load the listings", body: "Try again later. Contact J-Connect if the problem persists." }),
    invalid: Object.freeze({ title: "Listing not found", body: "Check the link. The listing may no longer be public." }),
    inactive: Object.freeze({ title: "This listing is no longer available", body: "It may have closed, expired, been withdrawn or been removed." })
  } : {
    loading: Object.freeze({ title: "読み込み中です", body: "公開データを確認しています。しばらくお待ちください。" }),
    empty: Object.freeze({ title: "公開中の情報はありません", body: "公開できる情報が追加されると、ここに表示されます。" }),
    "not-available": Object.freeze({ title: "公開データを準備しています", body: "現在は基本ガイドをご利用ください。公開データは準備でき次第表示します。" }),
    error: Object.freeze({ title: "情報を読み込めませんでした", body: "時間をおいて再度お試しください。問題が続く場合は運営へお知らせください。" }),
    invalid: Object.freeze({ title: "情報が見つかりません", body: "URLが正しくないか、情報が公開されていません。" }),
    inactive: Object.freeze({ title: "現在は公開されていません", body: "募集終了、非公開、削除済み、または掲載期限終了の可能性があります。" })
  });

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function dataStateHtml(kind, options = {}) {
    const state = COPY[kind] || COPY.empty;
    const title = options.title || state.title;
    const body = options.body || state.body;
    const headingLevel = [1, 2, 3, 4].includes(Number(options.headingLevel)) ? Number(options.headingLevel) : 3;
    const actions = Array.isArray(options.actions) ? options.actions : [];
    const actionHtml = actions.map((action) => {
      const label = escapeHtml(action?.label || "");
      if (!label) return "";
      const className = action.primary ? "btn btn-primary" : "btn btn-secondary";
      const href = String(action?.href || "").trim();
      if (/^\/(?!\/)/.test(href) || /^https:\/\//i.test(href)) {
        return `<a class="${className}" href="${escapeHtml(href)}">${label}</a>`;
      }
      const dataAction = String(action.action || "").replace(/[^a-z0-9_-]/gi, "");
      return dataAction ? `<button class="${className}" type="button" data-state-action="${escapeHtml(dataAction)}">${label}</button>` : "";
    }).join("");
    return `<div class="jc-data-state jc-data-state--${escapeHtml(kind)}" data-state-kind="${escapeHtml(kind)}">
      <h${headingLevel} class="status-title">${escapeHtml(title)}</h${headingLevel}>
      <p>${escapeHtml(body)}</p>
      ${actionHtml ? `<div class="status-actions">${actionHtml}</div>` : ""}
    </div>`;
  }

  function renderDataState(container, kind, options) {
    if (!container) return null;
    container.innerHTML = dataStateHtml(kind, options);
    container.dataset.stateKind = kind;
    return container;
  }

  window.JCONNECT_UI = Object.freeze({
    DATA_STATE_COPY: COPY,
    dataStateHtml,
    renderDataState
  });
})(window);

window.JCONNECT_THEME = (function () {
  const STORAGE_KEY = "jconnect-theme";
  const THEMES = new Set(["light", "dark", "system"]);
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const english = document.documentElement.lang === "en";
  const DARK_LABEL = english ? "Switch to dark mode" : "ダークモードに切り替え";
  const LIGHT_LABEL = english ? "Switch to light mode" : "ライトモードに切り替え";

  function defaultTheme() {
    return "light";
  }

  function savedTheme() {
    try {
      const value = window.localStorage.getItem(STORAGE_KEY);
      return THEMES.has(value) ? value : "";
    } catch {
      return "";
    }
  }

  function currentTheme() {
    const value = document.documentElement.dataset.theme;
    return THEMES.has(value) ? value : savedTheme() || defaultTheme();
  }

  function updateButtons(theme) {
    const isDark = theme === "dark";
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      button.setAttribute("aria-pressed", String(isDark));
      button.setAttribute("aria-label", isDark ? LIGHT_LABEL : DARK_LABEL);
    });
  }

  function applyTheme(theme, persist) {
    const preference = THEMES.has(theme) ? theme : "light";
    const nextTheme = preference === "system" ? (systemTheme.matches ? "dark" : "light") : preference;
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, preference);
      } catch {
        /* localStorage can be unavailable in restrictive browser modes. */
      }
    }
    updateButtons(nextTheme);
    window.dispatchEvent(new Event('jcr-theme-changed'));
    return nextTheme;
  }

  function init() {
    applyTheme(savedTheme() || currentTheme(), false);
    systemTheme.addEventListener('change', () => { if(savedTheme()==='system') applyTheme('system',false); });
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      if (button.dataset.themeToggleBound === "true") return;
      button.dataset.themeToggleBound = "true";
      button.addEventListener("click", () => {
        applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
      });
    });
  }

  return Object.freeze({ init, applyTheme, currentTheme });
})();

document.addEventListener("DOMContentLoaded", () => {
  window.JCONNECT_THEME?.init();
  if (document.querySelector('.article-body,.article-hero-image')) {
    const zoom=import('/assets/js/article-image-lightbox.js').catch(()=>{});
    document.addEventListener('click',e=>{const a=e.target.closest?.('a.article-inline-image-zoom[target]');if(!a)return;e.preventDefault();a.removeAttribute('target');zoom.then(()=>a.click());},true);
  }

  document.querySelectorAll("img[data-fallback-src]").forEach((img) => {
    window.JCONNECT_IMAGE_FALLBACK?.applyFallbackImage(img);
  });
  const edition = location.pathname.startsWith('/germany/en/') ? 'en' : location.pathname.startsWith('/germany/ja/') ? 'ja' : '';
  if (!edition) return;
  const menu = document.querySelector('.site-header .category-dropdown');
  const ribbon = [...document.querySelectorAll('.site-header .header-nav a')];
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
  const sections = [...document.querySelectorAll('.header-subnav a')];
  if (sections.some(link => link.pathname === location.pathname && (link.search || link.hash))) {
    import('/assets/js/header-section-navigation.mjs').then(module => module.initializeSectionNavigation(sections));
  }
  if (!document.querySelector('.site-header .header-actions, [data-jc-ai-search], [data-jc-my], main .article-body')) return;
  const css = '/assets/css/jc-reader-tools.css?v=20261211-explanation-sources';
  if (!document.querySelector('link[href="' + css + '"]')) {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = css;
    document.head.append(link);
  }
  if (document.querySelector('script[data-jcr-script]')) return;
  const reader = document.createElement('script');
  reader.src = '/assets/js/' + (edition === 'en' ? 'en/' : '') + 'jc-reader-tools.js?v=20261211-explanation-sources';
  reader.setAttribute('data-jcr-script', '');
  reader.async = true;
  document.head.append(reader);
});
