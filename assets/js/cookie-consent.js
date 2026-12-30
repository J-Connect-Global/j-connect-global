// J-Connect Cookie Consent
(function () {
  const GA_MEASUREMENT_ID = "G-BSKBFKQY19";
  const STORAGE_KEY = "jconnect_cookie_consent"; // accepted / denied
  const LEGACY_STORAGE_KEY = "ng_cookie_consent";
  const AD_METRICS_KEY = "jconnect_ad_metrics_consent_v1";
  const OWNER_OPTOUT_KEY = "jconnect_analytics_optout";

  // Browser-local opt-out; preserve the existing consent.
  const url = new URL(location.href);
  const choice = url.searchParams.get("jc_analytics");
  const cookieFlag = OWNER_OPTOUT_KEY + "=true";
  let analyticsOptOut = false;

  function excluded() {
    try {
      if (localStorage.getItem(OWNER_OPTOUT_KEY) === "true") return true;
    } catch (_) {}
    try {
      return document.cookie.split(";").some(pair => pair.trim() === cookieFlag);
    } catch (_) { return false; }
  }

  function persistExclusion(enabled) {
    try {
      if (!enabled) localStorage.removeItem(OWNER_OPTOUT_KEY);
      else if (localStorage.getItem(OWNER_OPTOUT_KEY) !== "true") {
        localStorage.setItem(OWNER_OPTOUT_KEY, "true");
      }
    } catch (_) {}
    try {
      const secure = location.protocol === "https:" ? "; Secure" : "";
      document.cookie = cookieFlag + "; Path=/; SameSite=Lax; Max-Age=" + (enabled ? 31536000 : 0) + secure;
    } catch (_) {}
  }

  function disableAnalytics() {
    analyticsOptOut = true;
    window["ga-disable-" + GA_MEASUREMENT_ID] = true;
    window.JCONNECT_GA_LOADED = false;
  }

  if (choice === "on") persistExclusion(false);
  if (choice === "off" || excluded()) {
    disableAnalytics();
    // Upgrade old preferences and repair either missing copy before consent runs.
    persistExclusion(true);
  }
  if (choice === "off" || choice === "on") {
    url.searchParams.delete("jc_analytics");
    try { history.replaceState(history.state, "", url); } catch (_) {}
  }

  // Stop active tabs and pages restored from the back/forward cache.
  // Re-enabling requires a fresh page so it always goes through consent.
  function syncExclusion() {
    if (!analyticsOptOut && excluded()) disableAnalytics();
  }
  window.addEventListener("storage", event => {
    if (event.key === OWNER_OPTOUT_KEY && event.newValue === "true") disableAnalytics();
  });
  window.addEventListener("pageshow", syncExclusion);
  document.addEventListener("visibilitychange", syncExclusion);
  const isJa = location.pathname === "/germany/ja" || location.pathname.startsWith("/germany/ja/");

  const isEditorialPage = () => /^\/germany\/(?:ja|en)\/(?:living|events)(?:\/|$)/.test(location.pathname)
    && document.querySelector("main[data-living-hub], main [data-living-hub], main [data-news-hub], main.reader-pilot .article-body");
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };

  function consentState(mode, analytics) {
    window.gtag("consent", mode, {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: analytics
    });
  }
  consentState("default", "denied");

  // GA4: 同意後のみ
  function loadGA() {
    syncExclusion();
    if (analyticsOptOut) return;
    if (!isJa && !isEditorialPage()) return;
    if (/^\/germany\/(?:ja|en)\/my(?:\/|$)/.test(location.pathname)) return;

    consentState("update", "granted");

    if (window.JCONNECT_GA_LOADED) return;
    window.JCONNECT_GA_LOADED = true;

    if (!document.querySelector('script[data-jconnect-ga4="true"]')) {
      const script = document.createElement("script");
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_MEASUREMENT_ID);
      script.async = true;
      script.dataset.jconnectGa4 = "true";
      document.head.appendChild(script);
    }

    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID, {
      ...(isEditorialPage() ? {
        page_location: location.origin + location.pathname,
        page_referrer: document.referrer ? new URL(document.referrer).origin : ""
      } : {}),
      anonymize_ip: true,
      allow_ad_personalization_signals: false,
      allow_google_signals: false
    });

    const articleAnalytics = document.createElement("script");
    articleAnalytics.src = "/assets/js/article-analytics.js";
    articleAnalytics.async = true;
    document.head.appendChild(articleAnalytics);
  }

  function denyGA() { consentState("update", "denied"); }

  function getConsent() {
    const consent = localStorage.getItem(STORAGE_KEY);
    const legacyConsent = localStorage.getItem(LEGACY_STORAGE_KEY);

    if (consent === null && legacyConsent !== null) {
      localStorage.setItem(STORAGE_KEY, legacyConsent);
      return legacyConsent;
    }

    return consent;
  }

  function createBanner() {
    const active = document.activeElement;
    const focusReturnTarget = active instanceof HTMLElement && active !== document.body
      && active !== document.documentElement ? active : null;
    const banner = document.createElement("div");
    banner.id = "cookie-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-modal", "false");
    banner.setAttribute("aria-labelledby", "cookie-consent-title");
    banner.setAttribute("aria-describedby", "cookie-consent-description");

    const english = document.documentElement.lang === "en";
    banner.innerHTML = `
<div class="cookie-inner">
<div class="cookie-text">
<h2 class="cookie-title" id="cookie-consent-title">${english ? 'Cookie preferences' : 'Cookie設定'}</h2>
<p id="cookie-consent-description">${english ? 'With your consent, cookies measure visits, article card and ad views/clicks, and reading depth to improve the site and report aggregate ad results.' : '同意後、Cookieで閲覧数、記事カードや広告の表示・クリック、本文の閲覧範囲を集計し、サイト改善と広告実績の報告に利用します。'}</p>
</div>
<div class="cookie-actions" role="group" aria-label="${english ? 'Cookie choices' : 'Cookieの選択'}">
<button id="cookie-accept" type="button">${english ? 'Accept' : '同意する'}</button>
<button id="cookie-decline" type="button">${english ? 'Decline' : '拒否する'}</button>
</div>
</div>
`;

    document.body.appendChild(banner);
    const acceptButton = banner.querySelector("#cookie-accept");
    const declineButton = banner.querySelector("#cookie-decline");

    function saveChoice(value) {
      for (const key of [STORAGE_KEY, LEGACY_STORAGE_KEY, AD_METRICS_KEY]) localStorage.setItem(key, value);
      if (value === "accepted") loadGA();
      else denyGA();
      removeBanner(focusReturnTarget);
    }
    acceptButton.onclick = () => saveChoice("accepted");
    declineButton.onclick = () => saveChoice("denied");

    banner.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      focusPageContent(focusReturnTarget);
    });

    window.requestAnimationFrame(() => acceptButton.focus());
  }

  function focusPageContent(preferredTarget) {
    if (preferredTarget?.isConnected) return preferredTarget.focus();
    const main = document.querySelector("main");
    if (!main) return;
    const hadTabindex = main.hasAttribute("tabindex");
    if (!hadTabindex) main.setAttribute("tabindex", "-1");
    main.focus({preventScroll: true});
    if (!hadTabindex) {
      main.addEventListener("blur", function () {
        main.removeAttribute("tabindex");
      }, { once: true });
    }
  }

  function removeBanner(focusReturnTarget) {
    const banner = document.getElementById("cookie-banner");
    if (banner) banner.remove();
    focusPageContent(focusReturnTarget);
  }

  function initCookieConsent() {
    const consent = getConsent();

    if (consent === "accepted") loadGA();
    else if (consent === null) createBanner();
    else denyGA();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initCookieConsent);
  else initCookieConsent();
})();
