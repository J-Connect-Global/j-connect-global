// Consent-only GA4 events for public editorial articles and their cards.
(function () {
  const consentKey = "jconnect_cookie_consent";
  const articleRoute = /^\/germany\/(?:ja|en)\/(?:living\/[a-z0-9-]+|learn-german\/[a-z0-9-]+|events\/(?:news\/|columns\/)?[a-z0-9-]+)\/$/;
  const hubRoutes = new Set([
    "/germany/ja/living/travel/", "/germany/ja/living/routes/",
    "/germany/ja/events/news/", "/germany/ja/events/columns/",
    "/germany/ja/learn-german/resources/"
  ]);
  const thumbnailSelector = "img.home-card-image, img.article-card-image, [data-living-card] .life-media img, img.edition-hero-image, img.search-result-image, .jcr-result img";
  const headingSelector = "[data-news-card] h3, [data-living-card] h3";
  const targetSelector = thumbnailSelector + ", " + headingSelector;
  const seen = new Set();
  const clicked = new Set();
  const main = document.querySelector("main");
  if (!main) return;

  function hasConsent() {
    try {
      return window.JCONNECT_GA_LOADED === true
        && localStorage.getItem(consentKey) === "accepted"
        && typeof window.gtag === "function";
    } catch {
      return false;
    }
  }

  function articlePath(href) {
    const url = new URL(href, location.origin);
    if (url.origin !== location.origin) return "";
    const path = url.pathname.endsWith("/") ? url.pathname : url.pathname + "/";
    return articleRoute.test(path) && !hubRoutes.has(path.replace("/germany/en/", "/germany/ja/")) ? path : "";
  }

  function publicImagePath(image) {
    // Keep distinct mobile/desktop art but group responsive sizes of the same art.
    const url = new URL(image.currentSrc || image.src, location.origin);
    const local = url.origin === location.origin && /^\/assets\/(?:img|images)\//.test(url.pathname);
    const mirror = url.origin === "https://jconnect-media-germany.pages.dev" && /^\/assets\/images\/(?:events|living)\/.+\.webp$/i.test(url.pathname);
    if (!local && !mirror) return "";
    if (image.classList.contains("is-fallback-image") || url.pathname.includes("/placeholders/")) return "";
    return url.pathname.replace(/-\d+w(?=\.webp$)/, "");
  }

  function cardDetails(target) {
    const compact = !!target.closest(".is-compact-view");
    const heading = target.matches(headingSelector);
    if (compact !== heading) return null;
    const aiResult = target.closest(".jcr-result");
    const link = target.closest("a[href]") || aiResult?.querySelector("a.jcr-result-title[href]")
      || target.closest("[data-news-card]")?.querySelector("a.news-card-link[href]");
    if (!link || !main.contains(link)) return null;
    const path = articlePath(link.href);
    const thumbnail = compact ? "" : publicImagePath(target);
    if (!path || (!compact && !thumbnail)) return null;
    let placement = "category_list";
    if (compact) placement = "compact_list";
    else if (link.matches(".reader-related-card")) placement = "related_sidebar";
    else if (link.matches(".reader-footer-card")) placement = link.closest(".reader-related-footer") ? "related_footer" : "related_inline";
    else if (aiResult) placement = "ai_search";
    else if (link.matches(".home-banner")) placement = "home_feature";
    else if (link.matches(".home-news-item")) placement = "home_news";
    else if (link.matches(".home-card")) placement = "home_card";
    else if (link.matches(".hub-hero-link")) placement = "category_feature";
    else if (link.matches(".search-result-card")) placement = "site_search";
    return { article_path: path, ...(thumbnail ? { thumbnail_path: thumbnail } : {}), card_placement: placement };
  }

  function event(name, params) {
    if (!hasConsent() || document.visibilityState !== "visible") return false;
    // Only public paths, never search text, query strings, form content or IDs.
    window.gtag("event", name, {
      ...params,
      page_location: location.origin + location.pathname,
      page_referrer: ""
    });
    return true;
  }

  function rendered(target) {
    if (!target.isConnected) return false;
    if (target instanceof HTMLImageElement && (!target.complete || !target.naturalWidth)) return false;
    if (target.checkVisibility && !target.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const rect = target.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(target).visibility === "visible";
  }

  function visible(target) {
    if (!rendered(target)) return false;
    const rect = target.getBoundingClientRect();
    const width = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0));
    const height = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
    return width * height >= rect.width * rect.height * 0.5;
  }

  function cardKey(details) {
    return [details.article_path, details.thumbnail_path, details.card_placement].join("|");
  }

  function impression(target) {
    if (!visible(target)) return;
    const details = cardDetails(target);
    if (!details) return;
    const key = cardKey(details);
    if (!seen.has(key) && event("jc_article_card_impression", details)) seen.add(key);
  }

  if (typeof IntersectionObserver === "function") {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) impression(entry.target);
      }
    }, { threshold: 0.5 });

    function observeTargets(node, callback) {
      if (!(node instanceof Element)) return;
      if (node.matches(targetSelector)) callback(node);
      node.querySelectorAll(targetSelector).forEach(callback);
    }

    observeTargets(main, target => observer.observe(target));
    new MutationObserver(records => {
      for (const record of records) {
        record.removedNodes.forEach(node => observeTargets(node, target => observer.unobserve(target)));
        record.addedNodes.forEach(node => observeTargets(node, target => observer.observe(target)));
      }
    }).observe(main, { childList: true, subtree: true });

    // A heading may stay in view when the user switches to the compact list.
    for (const grid of main.querySelectorAll("[data-living-results], #newsGrid")) {
      new MutationObserver(() => {
        if (grid.classList.contains("is-compact-view")) grid.querySelectorAll(headingSelector).forEach(impression);
      }).observe(grid, { attributes: true, attributeFilter: ["class"] });
    }

    // Lazy-loaded images can intersect before loading completes.
    main.addEventListener("load", e => {
      if (e.target instanceof Element && e.target.matches(targetSelector)) impression(e.target);
    }, true);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") main.querySelectorAll(targetSelector).forEach(impression);
    });
  }

  function trackClick(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!link || !main.contains(link)) return;
    const card = link.closest("[data-news-card], [data-living-card]");
    const target = card?.closest(".is-compact-view") ? card.querySelector("h3")
      : (card || link).querySelector(thumbnailSelector) || link.closest(".jcr-result")?.querySelector("img");
    if (!target || !rendered(target)) return;
    const details = cardDetails(target);
    if (!details || details.article_path !== articlePath(link.href)) return;
    impression(target);
    const key = cardKey(details);
    if (seen.has(key) && !clicked.has(key) && event("jc_article_card_click", details)) clicked.add(key);
  }

  main.addEventListener("click", trackClick, true);
  main.addEventListener("auxclick", trackClick, true);

  const article = main.querySelector(".article-body");
  const path = articlePath(location.href);
  if (!article || !path) return;

  let scheduled = false;
  let viewed = false;
  let reached = false;
  function checkDepth() {
    scheduled = false;
    if (reached || document.visibilityState !== "visible") return;
    if (!viewed) viewed = event("jc_article_view", { article_path: path });
    if (!viewed) return;
    const rect = article.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom >= 0 && rect.top + rect.height * 0.9 <= innerHeight) {
      reached = event("jc_article_read_90", { article_path: path });
    }
  }
  function scheduleDepth() {
    if (scheduled || reached) return;
    scheduled = true;
    requestAnimationFrame(checkDepth);
  }
  window.addEventListener("scroll", scheduleDepth, { passive: true });
  window.addEventListener("resize", scheduleDepth, { passive: true });
  document.addEventListener("visibilitychange", scheduleDepth);
  if (typeof ResizeObserver === "function") new ResizeObserver(scheduleDepth).observe(article);
  scheduleDepth();
})();
