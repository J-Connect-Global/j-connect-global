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
    const icons = new Map([
      ['tools/','✨'], ['', '🏠'], ['living/','📋'], ['living/travel/','🧳'],
      ['events/','📰'], ['learn-german/','📚'], ['community/','💬'], ['jobs/','💼'], ['about/','ℹ️']
    ]);
    function decorate(link) {
      const emoji = document.createElement('span');
      emoji.setAttribute('aria-hidden', 'true');
      emoji.textContent = icons.get(link.pathname.slice(root.length)) || '•';
      const label = document.createElement('span');
      label.textContent = link.textContent.trim();
      const copy = link.cloneNode(false);
      copy.append(emoji, label);
      return copy;
    }
    menu.replaceChildren(...[tools, ...ribbon, about].filter(Boolean).map(decorate));
  }
  if (!document.querySelector('.site-header .header-actions, [data-jc-ai-search], [data-jc-my], main .article-body')) return;
  const css = '/assets/css/jc-reader-tools.css?v=20261204-otp-appearance';
  if (!document.querySelector('link[href="' + css + '"]')) {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = css;
    document.head.append(link);
  }
  if (document.querySelector('script[data-jcr-script]')) return;
  const reader = document.createElement('script');
  reader.src = '/assets/js/' + (edition === 'en' ? 'en/' : '') + 'jc-reader-tools.js?v=20261204-profile';
  reader.setAttribute('data-jcr-script', '');
  reader.async = true;
  document.head.append(reader);
});

// Keep article image enlargement on the current page; retain the href as a fallback.
(function () {
  'use strict';

  function initArticleLightbox() {
    const triggers = Array.from(document.querySelectorAll('a.article-inline-image-zoom[href]'));
    if (!triggers.length) return;
    const english = document.documentElement.lang === 'en';
    const copy = english ? {
      preview: 'Enlarge image', fit: 'Fit to screen', actual: 'Actual size', close: 'Close image',
      viewport: 'Scrollable image preview', loading: 'Loading image…', error: 'Could not load the image.'
    } : {
      preview: '画像を拡大', fit: '全体表示', actual: '原寸表示', close: '画像を閉じる',
      viewport: '拡大画像の表示領域', loading: '画像を読み込んでいます…', error: '画像を読み込めませんでした。'
    };
    // Even in older browsers without dialog support, the original link stays in this tab.
    triggers.forEach(link => {
      link.removeAttribute('target');
      link.title = copy.preview;
      link.setAttribute('aria-label', copy.preview + (link.querySelector('img')?.alt ? ': ' + link.querySelector('img').alt : ''));
    });
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function') return;
    dialog.id = 'jc-article-image-dialog';
    dialog.className = 'jc-article-lightbox';
    dialog.setAttribute('aria-label', copy.preview);

    const toolbar = document.createElement('div');
    toolbar.className = 'jc-article-lightbox-toolbar';
    const makeButton = (label, text = label) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.setAttribute('aria-label', label);
      button.title = label;
      return button;
    };
    const fit = makeButton(copy.fit);
    const actual = makeButton(copy.actual);
    const close = makeButton(copy.close, '×');
    close.className = 'jc-article-lightbox-close';
    toolbar.append(fit, actual, close);
    const viewport = document.createElement('div');
    viewport.className = 'jc-article-lightbox-viewport';
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', copy.viewport);
    viewport.tabIndex = 0;
    const canvas = document.createElement('div');
    canvas.className = 'jc-article-lightbox-canvas';
    const status = document.createElement('p');
    status.className = 'jc-article-lightbox-status';
    status.setAttribute('role', 'status');
    viewport.append(canvas);
    dialog.append(toolbar, viewport, status);
    document.body.append(dialog);

    let lastTrigger = null;
    let lastScroll = null;
    let currentImage = null;
    function setActualSize(enabled) {
      dialog.classList.toggle('is-actual-size', enabled);
      fit.setAttribute('aria-pressed', String(!enabled));
      actual.setAttribute('aria-pressed', String(enabled));
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
    }
    function openImage(link) {
      if (dialog.open) return true;
      const source = new URL(link.href, location.href);
      if (source.origin !== location.origin || !/^\/assets\/(?:img|images)\/.+\.(?:svg|webp|png|jpe?g)$/i.test(source.pathname)) return false;
      const image = document.createElement('img');
      image.alt = link.querySelector('img')?.alt || '';
      image.hidden = true;
      currentImage = image;
      canvas.replaceChildren(image);
      status.hidden = false;
      status.textContent = copy.loading;
      fit.disabled = actual.disabled = true;
      setActualSize(false);
      lastScroll = { left: window.scrollX, top: window.scrollY };
      try { dialog.showModal(); }
      catch { canvas.replaceChildren(); currentImage = null; lastScroll = null; return false; }
      lastTrigger = link;
      document.documentElement.classList.add('jc-article-lightbox-open');
      close.focus({ preventScroll: true });
      image.addEventListener('load', () => {
        if (currentImage !== image || !dialog.open) return;
        image.hidden = false;
        status.hidden = true;
        fit.disabled = actual.disabled = false;
      }, { once: true });
      image.addEventListener('error', () => {
        if (currentImage !== image || !dialog.open) return;
        status.textContent = copy.error;
      }, { once: true });
      // Do not use currentSrc: responsive thumbnails can be smaller than the original.
      image.src = source.href;
      return true;
    }
    triggers.forEach(link => {
      link.setAttribute('role', 'button');
      link.setAttribute('aria-haspopup', 'dialog');
      link.setAttribute('aria-controls', dialog.id);
      link.addEventListener('click', event => {
        if (!event.defaultPrevented && event.button === 0 && openImage(link)) event.preventDefault();
      });
      link.addEventListener('keydown', event => {
        if (event.key === ' ') { event.preventDefault(); link.click(); }
      });
    });
    fit.addEventListener('click', () => setActualSize(false));
    actual.addEventListener('click', () => setActualSize(true));
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      document.documentElement.classList.remove('jc-article-lightbox-open');
      currentImage = null;
      canvas.replaceChildren();
      if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
      if (lastScroll) window.scrollTo({ ...lastScroll, behavior: 'instant' });
      lastTrigger = null;
      lastScroll = null;
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initArticleLightbox);
  else initArticleLightbox();
})();
