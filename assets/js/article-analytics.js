// Consent-only GA4 events for public editorial articles and their photo cards.
(function () {
  const consentKey = "jconnect_cookie_consent";
  const articleRoute = /^\/germany\/ja\/(?:living\/[a-z0-9-]+|learn-german\/[a-z0-9-]+|events\/(?:news\/|columns\/)?[a-z0-9-]+)\/$/;
  const hubRoutes = new Set([
    "/germany/ja/living/travel/", "/germany/ja/living/routes/",
    "/germany/ja/events/news/", "/germany/ja/events/columns/",
    "/germany/ja/learn-german/resources/"
  ]);
  const thumbnailSelector = "img.home-card-image, img.article-card-image, img.edition-hero-image, img.search-result-image, .jcr-result img";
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
    return articleRoute.test(path) && !hubRoutes.has(path) ? path : "";
  }

  function publicImagePath(image) {
    // Keep distinct mobile/desktop art but group responsive sizes of the same art.
    const url = new URL(image.currentSrc || image.src, location.origin);
    if (url.origin !== location.origin || !/^\/assets\/(?:img|images)\//.test(url.pathname)) return "";
    if (image.classList.contains("is-fallback-image") || url.pathname.includes("/placeholders/")) return "";
    return url.pathname.replace(/-\d+w(?=\.webp$)/, "");
  }

  function cardDetails(image) {
    const aiResult = image.closest(".jcr-result");
    const link = image.closest("a[href]") || aiResult?.querySelector("a.jcr-result-title[href]");
    if (!link || !main.contains(link)) return null;
    const path = articlePath(link.href);
    const thumbnail = publicImagePath(image);
    if (!path || !thumbnail) return null;
    let placement = "category_list";
    if (aiResult) placement = "ai_search";
    else if (link.matches(".home-banner")) placement = "home_feature";
    else if (link.matches(".home-news-item")) placement = "home_news";
    else if (link.matches(".home-card")) placement = "home_card";
    else if (link.matches(".hub-hero-link")) placement = "category_feature";
    else if (link.matches(".search-result-card")) placement = "site_search";
    return { article_path: path, thumbnail_path: thumbnail, card_placement: placement };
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

  function imageRendered(image) {
    if (!image.isConnected || !image.complete || !image.naturalWidth) return false;
    if (image.checkVisibility && !image.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const rect = image.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(image).visibility === "visible";
  }

  function imageVisible(image) {
    if (!imageRendered(image)) return false;
    const rect = image.getBoundingClientRect();
    const width = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0));
    const height = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
    return width * height >= rect.width * rect.height * 0.5;
  }

  function cardKey(details) {
    return [details.article_path, details.thumbnail_path, details.card_placement].join("|");
  }

  function impression(image) {
    if (!imageVisible(image)) return;
    const details = cardDetails(image);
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

    function observeImages(node, callback) {
      if (!(node instanceof Element)) return;
      if (node.matches(thumbnailSelector)) callback(node);
      node.querySelectorAll(thumbnailSelector).forEach(callback);
    }

    observeImages(main, image => observer.observe(image));
    new MutationObserver(records => {
      for (const record of records) {
        record.removedNodes.forEach(node => observeImages(node, image => observer.unobserve(image)));
        record.addedNodes.forEach(node => observeImages(node, image => observer.observe(image)));
      }
    }).observe(main, { childList: true, subtree: true });

    // Lazy-loaded images can intersect before loading completes.
    main.addEventListener("load", e => {
      if (e.target instanceof Element && e.target.matches(thumbnailSelector)) impression(e.target);
    }, true);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") main.querySelectorAll(thumbnailSelector).forEach(impression);
    });
  }

  function trackClick(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!link || !main.contains(link)) return;
    const image = link.querySelector(thumbnailSelector) || link.closest(".jcr-result")?.querySelector("img");
    if (!image || !imageRendered(image)) return;
    const details = cardDetails(image);
    if (!details || details.article_path !== articlePath(link.href)) return;
    impression(image);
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
