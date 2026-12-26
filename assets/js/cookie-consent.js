// ===============================
// J-Connect Cookie Consent
// ===============================

(function () {
  const GA_MEASUREMENT_ID = "G-BSKBFKQY19";
  const STORAGE_KEY = "jconnect_cookie_consent"; // accepted / denied
  const LEGACY_STORAGE_KEY = "ng_cookie_consent";
  const OWNER_OPTOUT_KEY = "jconnect_analytics_optout";

  // A browser-local preference, not an authentication or geographic rule.
  // The query switch forces navigation even from the same page. Remove it
  // before analytics initialization, preserving all other URL components.
  function readAnalyticsOptOut() {
    const url = new URL(location.href);
    const values = url.searchParams.getAll("jc_analytics");
    const choice = values.length === 1 ? values[0] : null;
    if (choice === "off" || choice === "on") {
      try {
        if (choice === "off") localStorage.setItem(OWNER_OPTOUT_KEY, "true");
        else localStorage.removeItem(OWNER_OPTOUT_KEY);
      } catch (_) {
        // Storage can be blocked; still honor an opt-out for this page.
        if (choice === "off") return true;
      }
      url.searchParams.delete("jc_analytics");
      try { history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch (_) {}
    }
    try { return localStorage.getItem(OWNER_OPTOUT_KEY) === "true"; }
    catch (_) { return false; }
  }
  const analyticsOptOut = readAnalyticsOptOut();
  if (analyticsOptOut) window["ga-disable-" + GA_MEASUREMENT_ID] = true;
  const IS_GERMANY_JA_PAGE = location.pathname === "/germany/ja" || location.pathname.indexOf("/germany/ja/") === 0;

  const isEditorialPage = () => /^\/germany\/(?:ja|en)\/(?:living|events)(?:\/|$)/.test(location.pathname)
    && document.querySelector("main[data-living-hub], main [data-living-hub], main [data-news-hub], main.reader-pilot .article-body");
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };

  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied"
  });

  // -------------------------------
  // GA4 Loader（同意後のみ実行）
  // -------------------------------
  function loadGA() {
    if (analyticsOptOut) return;
    if (!IS_GERMANY_JA_PAGE && !isEditorialPage()) return;
    if (/^\/germany\/(?:ja|en)\/my(?:\/|$)/.test(location.pathname)) return;

    window.gtag("consent", "update", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted"
    });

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

  function denyGA() {
    window.gtag("consent", "update", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied"
    });
  }

  function getConsent() {
    const consent = localStorage.getItem(STORAGE_KEY);
    const legacyConsent = localStorage.getItem(LEGACY_STORAGE_KEY);

    if (consent === null && legacyConsent !== null) {
      localStorage.setItem(STORAGE_KEY, legacyConsent);
      return legacyConsent;
    }

    return consent;
  }

  // -------------------------------
  // UI生成
  // -------------------------------
  function createBanner() {
    const focusReturnTarget = document.activeElement instanceof HTMLElement
      && document.activeElement !== document.body
      && document.activeElement !== document.documentElement
      ? document.activeElement
      : null;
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
          <p id="cookie-consent-description">${english ? 'With your permission, we use cookies to measure page visits, article card views and clicks, and how far readers scroll. This helps us improve J-Connect.' : 'このサイトでは、閲覧状況や記事カードの表示・クリック、本文の到達度を集計し、サイトを改善するためにCookieを使用しています。'}</p>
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

    acceptButton.onclick = function () {
      localStorage.setItem(STORAGE_KEY, "accepted");
      localStorage.setItem(LEGACY_STORAGE_KEY, "accepted");
      loadGA();
      removeBanner(focusReturnTarget);
    };

    declineButton.onclick = function () {
      localStorage.setItem(STORAGE_KEY, "denied");
      localStorage.setItem(LEGACY_STORAGE_KEY, "denied");
      denyGA();
      removeBanner(focusReturnTarget);
    };

    banner.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      focusPageContent(focusReturnTarget);
    });

    window.requestAnimationFrame(function () {
      acceptButton.focus();
    });
  }

  function focusPageContent(preferredTarget) {
    if (preferredTarget?.isConnected) {
      preferredTarget.focus();
      return;
    }
    const main = document.querySelector("main");
    if (!main) return;
    const hadTabindex = main.hasAttribute("tabindex");
    if (!hadTabindex) main.setAttribute("tabindex", "-1");
    main.focus();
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

    if (consent === "accepted") {
      loadGA();
    } else if (consent === null) {
      createBanner();
    } else {
      denyGA();
    }
  }

  // -------------------------------
  // 初期処理
  // -------------------------------
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCookieConsent);
  } else {
    initCookieConsent();
  }
})();
