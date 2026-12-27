import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { parseFrontMatter } from "../sync-content-frontmatter.mjs";
import {
  activateDarkMode,
  activeCommunityPosts,
  activeJobs,
  communityFixture,
  assertCommunityCards,
  assertDirectoryModalKeyboard,
  assertArticleHeroFrame,
  assertNoHorizontalOverflow,
  assertNoIndex,
  assertNoRuntimeDiagnostics,
  assertPublicJobs,
  assertRouteReady,
  assertSharedLayout,
  assertNoPublicJobs,
  assertWcagTextContrast,
  eatFixture,
  fixtureCommunityDetailPath,
  fixtureCommunityPost,
  fixtureCommunityPostId,
  fixtureNoImageCommunityPost,
  fixturePhotoCommunityPost,
  installRuntimeDiagnostics,
  jobsFixture,
  medicalFixture,
  openDataRoute,
  openRoute,
  shoppingFixture,
  stubDriveImages
} from "./support.mjs";

test.beforeEach(async ({ page }) => {
  installRuntimeDiagnostics(page);
});

test.afterEach(async ({ page }) => {
  await assertNoRuntimeDiagnostics(page);
});

test("domain root and index alias replace history with the fixed Germany Japanese destination", async ({ page, request }) => {
  const rootResponse = await request.get("/");
  const indexResponse = await request.get("/index.html");
  expect(rootResponse.status()).toBe(200);
  expect(indexResponse.status()).toBe(200);
  const rootHtml = await rootResponse.text();
  expect(await indexResponse.text()).toBe(rootHtml);
  expect(rootHtml).toMatch(/<meta\b(?=[^>]*http-equiv="refresh")(?=[^>]*content="0; url=https:\/\/j-connect-global\.com\/germany\/ja\/")[^>]*>/i);
  expect(rootHtml).toContain('window.location.replace(destination + suffix);');
  expect(rootHtml).toContain('<link rel="canonical" href="https://j-connect-global.com/germany/ja/">');
  expect(rootHtml).toContain('<meta name="robots" content="index, follow">');
  expect(rootHtml).toContain('<a href="/germany/ja/">こちらからドイツ向け日本語版を開いてください。</a>');
  expect(rootHtml).not.toMatch(/\bnoindex\b/i);
  expect(rootHtml).not.toContain('href="https://j-connect-global.com/" hreflang=');

  await page.route("https://j-connect-global.com/germany/ja/**", (route) => {
    if (route.request().resourceType() !== "document") return route.abort();
    return route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: "<!doctype html><html lang=\"ja\"><head><title>Redirect destination</title></head><body><main><h1>Germany</h1></main></body></html>"
    });
  });

  await page.goto("/germany/ja/?history=before", { waitUntil: "load" });
  const redirectInput = "?next=https%3A%2F%2Fevil.example%2Foutside&lang=de#fixed-fragment";
  await page.goto(`/${redirectInput}`, { waitUntil: "load" });
  let finalUrl = new URL(page.url());
  expect(finalUrl.origin).toBe("https://j-connect-global.com");
  expect(finalUrl.pathname).toBe("/germany/ja/");
  expect(finalUrl.search).toBe("?next=https%3A%2F%2Fevil.example%2Foutside&lang=de");
  expect(finalUrl.hash).toBe("#fixed-fragment");

  await page.goBack({ waitUntil: "load" });
  finalUrl = new URL(page.url());
  expect(finalUrl.pathname).toBe("/germany/ja/");
  expect(finalUrl.search).toBe("?history=before");

  await page.goto(`/index.html${redirectInput}`, { waitUntil: "load" });
  finalUrl = new URL(page.url());
  expect(finalUrl.origin).toBe("https://j-connect-global.com");
  expect(finalUrl.pathname).toBe("/germany/ja/");
  expect(finalUrl.search).toBe("?next=https%3A%2F%2Fevil.example%2Foutside&lang=de");
  expect(finalUrl.hash).toBe("#fixed-fragment");
});

test("Cookie consent exposes keyboard-safe dialog and focus behavior", async ({ page }) => {
  await openRoute(page, "/germany/ja/");
  const banner = page.getByRole("dialog", { name: "Cookie設定" });
  const accept = page.getByRole("button", { name: "同意する" });
  const decline = page.getByRole("button", { name: "拒否する" });
  await expect(banner).toBeVisible();
  await expect(banner).toHaveAttribute("aria-modal", "false");
  await expect(accept).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(decline).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(banner).toBeVisible();
  await expect(page.locator("main")).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem("jconnect_cookie_consent"))).toBeNull();
  await accept.click();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("jconnect_cookie_consent"))).toBe("accepted");
  await expect(page.locator("main")).toBeFocused();
});

test("Article TOC uses observer state and tables expose scroll instructions", async ({ page }) => {
  await openRoute(page, "/germany/ja/learn-german/appointment-phrase/");
  const tableRegion = page.getByRole("region", { name: "記事内の情報表（横スクロール可能）" }).first();
  const hintId = await tableRegion.getAttribute("aria-describedby");
  expect(hintId).toBeTruthy();
  await expect(page.locator(`#${hintId}`)).toContainText("左右の矢印キー");
  await tableRegion.focus();
  await expect(tableRegion).toBeFocused();

  const tocLinks = page.locator('.article-sidebar-toc a[href^="#"]');
  await expect(tocLinks.first()).toHaveAttribute("aria-current", "location");
  const lastHref = await tocLinks.last().getAttribute("href");
  expect(lastHref).toMatch(/^#/);
  await page.locator(lastHref).evaluate((heading) => heading.scrollIntoView({ block: "start" }));
  await expect(tocLinks.last()).toHaveAttribute("aria-current", "location");
  await assertRouteReady(page);
});

test("Learn German phrases use readable type and unclipped compact controls", async ({ page }) => {
  await openRoute(page, "/germany/ja/learn-german/");

  const toolbar = page.locator('[data-phrase-search]');
  await expect(toolbar.locator('select')).toHaveCount(1);
  await expect(toolbar.locator('#phrasePeriodFilter')).toBeVisible();
  await expect(page.locator('[data-phrase-options]')).not.toHaveAttribute('open', '');
  await expect(toolbar.locator('[data-view-mode="list"]')).toHaveAttribute('aria-pressed', 'true');
  const firstCard = page.locator('#learningArticleGrid [data-learn-article-card]:visible').first();
  await expect(firstCard.locator('.life-card-copy h3')).toBeVisible();
  expect(await firstCard.evaluate(card => {
    const title = card.querySelector('h3').getBoundingClientRect();
    const photo = card.querySelector('.life-media').getBoundingClientRect();
    return photo.right <= title.left;
  })).toBe(true);

  const articles = page.locator('#learningArticleGrid [data-learn-article-card]');
  const total = await articles.count();
  const firstDate = await firstCard.locator('time').getAttribute('datetime');
  await page.clock.setFixedTime(new Date(firstDate + 'T12:00:00Z'));
  await toolbar.locator('#phrasePeriodFilter').selectOption('7');
  const recent = await page.locator('#learningArticleGrid [data-learn-article-card]:visible').count();
  expect(recent).toBeGreaterThan(0);
  expect(recent).toBeLessThan(total);
  await expect(page.locator('#articleFilterStatus')).toHaveText(`${total}件中${recent}件を表示しています`);
  await toolbar.locator('[data-view-mode="compact"]').click();
  await expect(firstCard.locator('time')).toBeVisible();
  await expect(firstCard.locator('.life-list-category')).toBeVisible();
  await expect(firstCard.locator('.life-media')).toBeHidden();

  await openRoute(page, "/germany/ja/learn-german/pharmacy-prescription-phrases/");
  const typeMetrics = await page.locator(".article-body code").first().evaluate((element) => {
    const style = getComputedStyle(element);
    const parentStyle = getComputedStyle(element.parentElement);
    return {
      family: style.fontFamily,
      parentFamily: parentStyle.fontFamily,
      size: style.fontSize,
      parentSize: parentStyle.fontSize,
      weight: Number.parseInt(style.fontWeight, 10)
    };
  });
  expect(typeMetrics.family).toBe(typeMetrics.parentFamily);
  expect(typeMetrics.size).toBe(typeMetrics.parentSize);
  expect(typeMetrics.weight).toBeGreaterThanOrEqual(600);
  await expect(page.getByText("Können Sie die Dosierung bitte auf die Packung schreiben?", { exact: true })).toHaveClass(/article-quote-line/);
  await expect(page.locator(".article-body")).not.toContainText("<br>");
  await assertRouteReady(page);
});

test("home renders no more than four active Jobs and can activate dark mode", async ({ page }) => {
  await openDataRoute(page, "/germany/ja/", [
    "/assets/data/community/posts.json",
    "/assets/data/jobs/jobs.json"
  ]);
  await expect(page.locator("main h1")).toBeVisible();
  expect(jobsFixture.items.length).toBeGreaterThan(0);
  await expect(page.locator("#homeJobsCards [data-job-id]")).toHaveCount(Math.min(jobsFixture.items.length, 4));
  await expect(page.locator("#homeJobsCards .portal3-fallback-actions")).toHaveCount(0);
  await activateDarkMode(page);
  await assertWcagTextContrast(page, "body", "dark-mode body text");
  await assertWcagTextContrast(page, "#living .home-primary", "dark-mode primary action");
  await assertSharedLayout(page);
  await assertRouteReady(page);
});

test("home aligns community and job lists side by side and stacks them on mobile", async ({ page }) => {
  await stubDriveImages(page);
  for (const language of ["ja", "en"]) {
    await openDataRoute(page, `/germany/${language}/`, [
      "/assets/data/community/posts.json",
      "/assets/data/jobs/jobs.json"
    ]);
    for (const width of [1440, 768, 701]) {
      await page.setViewportSize({ width, height: 900 });
      const { communityFirst, communityLast, jobsFirst, jobsLast, note } = await page.locator(".home-services").evaluate((services) => {
        const bounds = (selector) => services.querySelector(selector).getBoundingClientRect().toJSON();
        return {
          communityFirst: bounds("#homeCommunityCards > a:first-of-type"),
          communityLast: bounds("#homeCommunityCards > a:last-of-type"),
          jobsFirst: bounds("#homeJobsCards > a:first-of-type"),
          jobsLast: bounds("#homeJobsCards > a:last-of-type"),
          note: bounds("#jobs .home-trust"),
        };
      });
      expect(communityFirst.right).toBeLessThan(jobsFirst.left);
      expect(Math.abs(communityFirst.top - jobsFirst.top)).toBeLessThan(1);
      expect(Math.abs(communityLast.bottom - jobsLast.bottom)).toBeLessThan(1);
      expect(note.top).toBeGreaterThan(jobsLast.bottom);
    }

    await page.setViewportSize({ width: 390, height: 900 });
    const community = page.locator("#homeCommunityMini");
    const jobs = page.locator("#homeJobsMini");
    await expect(community).toBeVisible();
    await expect(jobs).toBeVisible();
    await expect(page.locator("#homeCommunityCards")).toBeHidden();
    await expect(page.locator("#homeJobsCards")).toBeHidden();
    const communityList = await community.boundingBox();
    const jobsList = await jobs.boundingBox();
    expect(jobsList.y).toBeGreaterThan(communityList.y + communityList.height);
    expect(jobsList.x).toBe(communityList.x);
    await assertNoHorizontalOverflow(page);
  }
});

test("crawler-first snapshots remain readable and canonical without JavaScript", async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    javaScriptEnabled: false,
    locale: "ja-JP",
    viewport: { width: 1440, height: 1000 }
  });
  const page = await context.newPage();
  await stubDriveImages(page);
  try {
    await page.goto("/germany/ja/", { waitUntil: "load" });
    await expect(page.locator("#homeJobsCards [data-public-snapshot-item='jobs']")).toHaveCount(Math.min(activeJobs.length, 4));
    await expect(page.locator("#homeCommunityCards [data-public-snapshot-item='community']")).toHaveCount(Math.min(activeCommunityPosts.length, 5));
    await expect(page.locator("#homeJobsCards")).not.toContainText("読み込んでいます");
    await expect(page.locator("#homeCommunityCards")).not.toContainText("読み込んでいます");

    await page.goto("/germany/ja/jobs/", { waitUntil: "load" });
    const jobCards = page.locator("#cards [data-public-snapshot-item='jobs']");
    await expect(jobCards).toHaveCount(activeJobs.length);
    await expect(page.locator("#cards")).not.toContainText("読み込んでいます");
    await expect(jobCards.first().locator("a[href]")).toHaveAttribute("href", activeJobs[0].detail_url);
    await assertNoHorizontalOverflow(page);

    await page.goto("/germany/ja/community/", { waitUntil: "load" });
    const communityCards = page.locator("#cards [data-public-snapshot-item='community']");
    await expect(communityCards).toHaveCount(activeCommunityPosts.length);
    await expect(page.locator("#cards")).not.toContainText("読み込んでいます");
    await expect(communityCards.first().locator(".card-link")).toHaveAttribute("href", activeCommunityPosts[0].detail_url);
    await communityCards.first().locator(".card-link").click();
    await expect(page).toHaveURL(new RegExp(`${activeCommunityPosts[0].detail_url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    await expect(page.locator(".public-detail-page h1")).toHaveText(activeCommunityPosts[0].title);
  } finally {
    await context.close();
  }
});

test("public JSON failures retain the generated snapshots", async ({ page }) => {
  await page.route("https://script.google.com/**", (route) => route.abort());
  await page.route("**/assets/data/community/posts.json", (route) => route.abort());
  await page.route("**/assets/data/jobs/jobs.json", (route) => route.abort());

  await openRoute(page, "/germany/ja/");
  await expect(page.locator("#homeJobsCards [data-public-snapshot-item='jobs']")).toHaveCount(Math.min(activeJobs.length, 4));
  await expect(page.locator("#homeCommunityCards [data-public-snapshot-item='community']")).toHaveCount(Math.min(activeCommunityPosts.length, 5));

  await openRoute(page, "/germany/ja/jobs/");
  await expect(page.locator("#cards [data-public-snapshot-item='jobs']")).toHaveCount(activeJobs.length);
  await expect(page.locator("#resultsSummary")).toHaveText("保存済みの公開データを表示中");
  await expect(page.locator("#emptyBox")).toBeHidden();

  await openRoute(page, "/germany/ja/community/");
  await expect(page.locator("#cards [data-public-snapshot-item='community']")).toHaveCount(activeCommunityPosts.length);
  await expect(page.locator("#resultText")).toHaveText("保存済みの公開データを表示中");
  await expect(page.locator("#emptyState")).toBeHidden();
});

test("Jobs runtime does not restore an expired public-data record", async ({ page }) => {
  const expired = {
    ...activeJobs[0],
    id: "expired-runtime-fixture",
    job_id: "expired-runtime-fixture",
    detail_url: "/germany/ja/jobs/expired-runtime-fixture/",
    expires_at: "2026-07-01T00:00:00.000Z",
    updated_at: "2026-07-28T00:00:00.000Z"
  };
  await page.route("**/assets/data/jobs/jobs.json", (route) => route.fulfill({
    body: JSON.stringify({
      ...jobsFixture,
      count: jobsFixture.items.length + 1,
      items: [...jobsFixture.items, expired]
    }),
    contentType: "application/json",
    status: 200
  }));
  await openDataRoute(page, "/germany/ja/jobs/", "/assets/data/jobs/jobs.json");
  await assertPublicJobs(page, activeJobs);
  await expect(page.locator('[data-id="expired-runtime-fixture"]')).toHaveCount(0);
});

test("Home shows a post published after the last static sync and drops a hidden one", async ({ page }) => {
  await stubDriveImages(page);
  const fresh = {
    ...activeCommunityPosts[0],
    id: "post_home-live-only",
    post_id: "post_home-live-only",
    title: "同期前にホームへ出る新しい投稿",
    detail_url: undefined,
    created_at: "2099-01-01T12:00:00Z",
    published_at: "2099-01-01T12:00:00Z",
    updated_at: "2099-01-01T12:00:00Z"
  };
  const hidden = activeCommunityPosts[0];
  let liveReads = 0;
  await page.route("https://script.google.com/**", (route) => {
    liveReads += 1;
    return route.fulfill({
      json: { ok: true, items: [fresh, ...activeCommunityPosts.slice(1)] },
      headers: { "Access-Control-Allow-Origin": "*" }
    });
  });
  await openRoute(page, "/germany/ja/");
  await expect(page.locator("#homeCommunityMini")).toContainText("同期前にホームへ出る新しい投稿");
  await expect(page.locator("#homeCommunityCards")).toContainText("同期前にホームへ出る新しい投稿");
  await expect(page.locator(`#homeCommunityCards a[data-post-id="${hidden.id || hidden.post_id}"]`)).toHaveCount(0);
  expect(liveReads).toBeGreaterThan(0);
  await assertRouteReady(page);
});

test("Home uses modern responsive hero and bounded Community thumbnail delivery", async ({ page }) => {
  const imageRequests = [];
  const driveRequests = [];
  page.on("request", (request) => {
    if (request.resourceType() !== "image") return;
    imageRequests.push(request.url());
    if (request.url().startsWith("https://drive.google.com/thumbnail")) driveRequests.push(request.url());
  });
  await page.route("https://drive.google.com/**", (route) => route.fulfill({
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#829ab1"/></svg>',
    contentType: "image/svg+xml",
    status: 200
  }));

  expect(fixturePhotoCommunityPost, "a Community fixture with a real image is required").toBeTruthy();
  expect(fixtureNoImageCommunityPost, "an image-less Community fixture is required").toBeTruthy();
  const homeFixture = {
    ...communityFixture,
    count: 2,
    items: [fixturePhotoCommunityPost, fixtureNoImageCommunityPost]
  };
  await page.route("**/assets/data/community/posts.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify(homeFixture)
  }));
  await page.route("https://script.google.com/**", (route) => route.fulfill({
    json: { ok: true, items: homeFixture.items },
    headers: { "Access-Control-Allow-Origin": "*" }
  }));
  await openDataRoute(page, "/germany/ja/", [
    "/assets/data/community/posts.json",
    "/assets/data/jobs/jobs.json"
  ]);

  const hero = page.locator(".home-seasonal img");
  await expect(hero).toBeVisible();
  await expect(hero).toHaveAttribute("fetchpriority", "high");
  await expect(hero).toHaveAttribute("srcset", /480w.*768w/);
  const loadedHero = await hero.evaluate(img => ({ url: img.currentSrc, width: img.naturalWidth }));
  expect(loadedHero.width).toBeGreaterThan(768);
  expect(imageRequests.filter(url => url === loadedHero.url)).toHaveLength(1);

  const photoId = String(fixturePhotoCommunityPost.post_id || fixturePhotoCommunityPost.id);
  const noImageId = String(fixtureNoImageCommunityPost.post_id || fixtureNoImageCommunityPost.id);
  const photoImages = page.locator(`[data-post-id="${photoId}"] img`);
  await expect(photoImages).toHaveCount(2);
  const [miniImage, cardImage] = await photoImages.all();
  await expect(miniImage).toHaveAttribute("src", /https:\/\/drive\.google\.com\/thumbnail/);
  await expect(miniImage).toHaveAttribute("src", /[?&]sz=w128(?:&|$)/);
  await expect(cardImage).toHaveAttribute("src", /https:\/\/drive\.google\.com\/thumbnail/);
  await expect(cardImage).toHaveAttribute("src", /[?&]sz=w480(?:&|$)/);
  for (const image of [miniImage, cardImage]) {
    await expect(image).toHaveAttribute("src", /https:\/\/drive\.google\.com\/thumbnail/);
    await expect(image).not.toHaveAttribute("src", /[?&]sz=w1200(?:&|$)/);
    await expect(image).toHaveAttribute("loading", "lazy");
    await expect(image).toHaveAttribute("decoding", "async");
    await expect(image).toHaveAttribute("width", /\d+/);
    await expect(image).toHaveAttribute("height", /\d+/);
  }
  const noImageImages = page.locator(`[data-post-id="${noImageId}"] img`);
  await expect(noImageImages).toHaveCount(2);
  for (const image of await noImageImages.all()) {
    await expect(image).toHaveAttribute("src", /\/assets\/img\/placeholders\/jconnect-default-card\.webp$/);
  }
  await cardImage.scrollIntoViewIfNeeded();
  await expect.poll(() => driveRequests.some(url => /[?&]sz=w480(?:&|$)/.test(url))).toBe(true);
  const uniqueDriveRequests = [...new Set(driveRequests)];
  expect(uniqueDriveRequests.length).toBeGreaterThanOrEqual(1);
  expect(uniqueDriveRequests.length).toBeLessThanOrEqual(activeCommunityPosts.length * 2);
  expect(uniqueDriveRequests).toEqual(expect.arrayContaining([
    expect.stringMatching(/[?&]sz=w480(?:&|$)/)
  ]));
  for (const requestUrl of uniqueDriveRequests) {
    expect(requestUrl).toMatch(/[?&]sz=w(?:128|480)(?:&|$)/);
    expect(requestUrl).not.toMatch(/[?&]sz=w1200(?:&|$)/);
  }
  await assertRouteReady(page);
});

test("Home keeps contrast, intrinsic images, and the footer readable in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 1000 });
  await page.route("https://drive.google.com/**", (route) => route.fulfill({
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#829ab1"/></svg>',
    contentType: "image/svg+xml",
    status: 200
  }));
  await openDataRoute(page, "/germany/ja/", [
    "/assets/data/community/posts.json",
    "/assets/data/jobs/jobs.json"
  ]);

  const ribbon = page.locator(".header-navigation .header-nav");
  await expect(ribbon.locator("a")).toHaveCount(6);
  await expect(ribbon.locator('a[aria-current="page"]')).toHaveAccessibleName("ホーム");
  await expect(page.locator(".home-crumb, .header-quick-nav")).toHaveCount(0);
  await expect(page.locator(".home-brand-film")).toHaveAttribute("href", "/germany/ja/about/#brand-film");

  await expect(page.locator('link[href*="fonts.googleapis.com"]')).toHaveCount(0);
  await expect(page.locator('link[href*="jconnect-ui.css"]')).toHaveCount(0);
  await expect(page.locator('link[href*="social-share.css"]')).toHaveCount(0);
  await expect(page.locator('script[src*="social-share.js"]')).toHaveCount(0);
  await expect(page.locator("#cookie-banner")).toBeVisible();
  for (const image of await page.locator(".brand-logo, .footer-logo").all()) {
    await expect(image).toHaveAttribute("width", /\d+/);
    await expect(image).toHaveAttribute("height", /\d+/);
  }
  await expect(page.locator('#jobs .home-service-links a[href="/germany/ja/jobs/"]')).toHaveAccessibleName(/求人を探す/);

  const contrastTargets = [
    [".home-brand-film small", "brand film duration"],
    [".home-card-copy small", "content card metadata"],
    [".home-news-item time", "news date"],
    ["#living .home-primary", "living article action"],
    ["#homeJobsCards .portal3-job-card small", "job metadata"],
    ["#homeJobsCards .portal3-job-card em", "job emphasis"],
    [".home-services .home-trust", "job information note"]
  ];
  for (const [selector, label] of contrastTargets) await assertWcagTextContrast(page, selector, `light-mode ${label}`);

  const footerLight = await page.locator(".footer-left").evaluate((element) => {
    const copy = element.querySelector(".footer-copy");
    const relationship = element.querySelector(".footer-relationship");
    const footer = element.closest(".page-footer");
    return {
      copyWidth: copy?.getBoundingClientRect().width || 0,
      relationshipHeight: relationship?.getBoundingClientRect().height || 0,
      footerWidth: footer?.clientWidth || 0,
      footerScrollWidth: footer?.scrollWidth || 0
    };
  });
  expect(footerLight.copyWidth).toBeGreaterThanOrEqual(180);
  expect(footerLight.relationshipHeight).toBeLessThanOrEqual(52);
  expect(footerLight.footerScrollWidth).toBeLessThanOrEqual(footerLight.footerWidth);

  await activateDarkMode(page);
  for (const [selector, label] of contrastTargets) await assertWcagTextContrast(page, selector, `dark-mode ${label}`);
  await assertRouteReady(page);
});

test("Community detail modal uses a text-first layout without photos", async ({ page }) => {
  await page.route("https://drive.google.com/**", (route) => route.fulfill({
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#829ab1"/></svg>',
    contentType: "image/svg+xml",
    status: 200
  }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDataRoute(page, "/germany/ja/community/", "/assets/data/community/posts.json");
  expect(fixturePhotoCommunityPost).toBeTruthy();
  expect(fixtureNoImageCommunityPost).toBeTruthy();
  const noImageId = String(fixtureNoImageCommunityPost.post_id || fixtureNoImageCommunityPost.id);
  const photoId = String(fixturePhotoCommunityPost.post_id || fixturePhotoCommunityPost.id);
  const modal = page.locator("#detailModal");
  const openPost = async (id) => {
    await page.evaluate((postId) => { location.hash = "#post-" + encodeURIComponent(postId); }, id);
    await expect(modal).toBeVisible();
  };
  await openPost(noImageId);
  await expect(modal.locator(".detail-layout")).toHaveClass(/no-image/);
  await expect(modal.locator(".detail-gallery")).toHaveCount(0);
  await expect(modal.locator(".detail-content")).toBeVisible();
  await expect(modal.locator(".detail-layout")).toHaveCSS("display", "block");
  const desktopWidths = await modal.locator(".detail-layout").evaluate((layout) => ({
    layout: layout.clientWidth,
    content: layout.querySelector(".detail-content").getBoundingClientRect().width
  }));
  expect(desktopWidths.content).toBeGreaterThanOrEqual(desktopWidths.layout - 2);
  await expect(modal.locator("[data-cm-dynamic]")).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await openPost(photoId);
  await expect(modal.locator(".detail-gallery")).toBeVisible();
  await expect(modal.locator(".detail-main-image img")).toBeVisible();
  await expect(modal.locator(".detail-layout")).not.toHaveClass(/no-image/);
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await openPost(noImageId);
  await expect(modal.locator(".detail-gallery")).toHaveCount(0);
  await expect(modal.locator(".modal-close")).toBeVisible();
  expect(await modal.locator(".modal-card").evaluate((card) => card.scrollWidth <= card.clientWidth + 2)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
});

test("Community cards open a preview and the details link opens the generated page", async ({ page }) => {
  await page.route("https://drive.google.com/**", (route) => route.fulfill({
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#829ab1"/></svg>',
    contentType: "image/svg+xml",
    status: 200
  }));
  await openDataRoute(page, "/germany/ja/community/", "/assets/data/community/posts.json");
  await assertCommunityCards(page);
  await expect(page.locator("#resultText")).toContainText(`${activeCommunityPosts.length}件中 ${activeCommunityPosts.length}件を表示`);

  expect(fixturePhotoCommunityPost, "a Community fixture with a real image is required").toBeTruthy();
  expect(fixtureNoImageCommunityPost, "an image-less Community fixture is required").toBeTruthy();
  const photoPostId = String(fixturePhotoCommunityPost.post_id || fixturePhotoCommunityPost.id);
  const noImagePostId = String(fixtureNoImageCommunityPost.post_id || fixtureNoImageCommunityPost.id);
  const placeholderPath = "/assets/img/placeholders/jconnect-default-card.webp";
  const photoCard = page.locator(`#cards [data-post-id="${photoPostId}"]`);
  const noImageCard = page.locator(`#cards [data-post-id="${noImagePostId}"]`);
  const photoSrc = await photoCard.locator("img").getAttribute("src");
  await expect(photoCard).toHaveAttribute("data-photo-count", /^[1-9]\d*$/);
  expect(photoSrc).toContain("https://drive.google.com/thumbnail");
  expect(photoSrc).toMatch(/[?&]sz=w1200(?:&|$)/);
  expect(photoSrc).not.toContain(placeholderPath);
  await expect(noImageCard).toHaveAttribute("data-photo-count", "0");
  await expect(noImageCard.locator("img")).toHaveAttribute("src", placeholderPath);

  const opener = photoCard.locator(".card-link");
  await expect(opener).toHaveAttribute("href", new RegExp(`${fixturePhotoCommunityPost.detail_url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await opener.focus();
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");
  const modal = page.locator("#detailModal");
  await expect(modal).toBeVisible();
  await expect(modal.locator("#detailTitle")).toHaveText(fixturePhotoCommunityPost.title);
  await expect(page).toHaveURL(/\/community\/#post-/);
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page).toHaveURL(/\/community\/$/);
  const detailLink = photoCard.locator(".detail-open-link");
  await expect(detailLink).toHaveAttribute("target", "_blank");
  const detailHref = await detailLink.getAttribute("href");
  await page.goto(detailHref);
  await expect(page.locator(".public-detail-page h1")).toHaveText(fixturePhotoCommunityPost.title);
  await expect(page.locator(".public-detail-gallery img").first()).toHaveAttribute("src", photoSrc);
  await expect(page.getByRole("button", {name:"非公開で連絡する", exact:true})).toHaveCount(0);
  await expect(page.locator("[data-cm-form]")).toBeVisible();
  await expect(page.locator(`a[href="/germany/ja/community/report/?post_id=${encodeURIComponent(photoPostId)}"]`)).toBeVisible();
  const galleryTrigger = page.locator("[data-lightbox-open]").first();
  const lightbox = page.locator("[data-public-lightbox]");
  await galleryTrigger.focus();
  await galleryTrigger.click();
  await expect(lightbox).toBeVisible();
  await expect(page.locator("body")).toHaveClass(/public-lightbox-open/);
  await expect(lightbox.locator("[data-lightbox-close]")).toBeFocused();
  await expect(lightbox.locator("[data-lightbox-image]")).toHaveAttribute("src", photoSrc);
  await expect(lightbox.locator("[data-lightbox-caption]")).toContainText("1 / ");
  await page.keyboard.press("Shift+Tab");
  expect(await lightbox.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  if (await page.locator("[data-lightbox-open]").count() > 1) {
    await lightbox.locator("[data-lightbox-next]").click();
    await expect(lightbox.locator("[data-lightbox-caption]")).toContainText("2 / ");
    await page.keyboard.press("ArrowLeft");
    await expect(lightbox.locator("[data-lightbox-caption]")).toContainText("1 / ");
  }
  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
  await expect(page.locator("body")).not.toHaveClass(/public-lightbox-open/);
  await expect(galleryTrigger).toBeFocused();
  await assertNoIndex(page);
  await activateDarkMode(page);
  await assertWcagTextContrast(page, ".public-detail-content", "Community detail dark-mode text");
  await assertRouteReady(page);
});

test("home Jobs fallback actions keep their intrinsic flex layout in light and dark themes", async ({ page }) => {
  await page.route("**/assets/data/jobs/jobs.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ ...jobsFixture, count: 0, items: [] })
  }));
  await openDataRoute(page, "/germany/ja/", [
    "/assets/data/community/posts.json",
    "/assets/data/jobs/jobs.json"
  ]);
  const actions = page.locator("#homeJobsCards .portal3-fallback-actions");
  await expect(actions).toBeVisible();
  const layout = await actions.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const parent = element.parentElement.getBoundingClientRect();
    const style = getComputedStyle(element);
    return { width: rect.width, height: rect.height, parentWidth: parent.width, display: style.display, direction: style.flexDirection };
  });
  expect(layout.display).toBe("flex");
  expect(layout.direction).toBe("row");
  expect(layout.width).toBeLessThan(layout.parentWidth);
  expect(layout.height).toBeGreaterThan(0);
  await activateDarkMode(page);
  await expect(actions).toBeVisible();
  await assertRouteReady(page);
});

test("Community posts awaiting a static page keep the full flyer and readable text", async ({ page }) => {
  const post = {
    id: "post_flyer", post_id: "post_flyer", status: "active", category1: "イベント", category2: "その他",
    city: "München", price: "無料", published_at: "2026-12-20T08:00:00Z",
    title: "【海外の大学生・大学院生向け】オンライン就職説明会と個別相談のお知らせ",
    body: "イベントの詳細です。\n\nhttps://example.com/" + "a".repeat(180),
    image_urls: ["/assets/images/flyer-test.svg"]
  };
  await page.route("**/assets/images/flyer-test.svg", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1000"><rect width="600" height="1000" fill="#dbeafe"/><rect y="960" width="600" height="40" fill="#07315f"/></svg>'
  }));
  await page.route("**/assets/data/community/posts.json*", route => route.fulfill({
    json: { ...communityFixture, count: 1, items: [post] }
  }));
  await openRoute(page, "/germany/ja/community/post/?id=post_flyer");
  const detail = page.locator("#detailMode");
  await expect(detail.locator("h1")).toHaveText(post.title);
  await expect(detail.locator(".detail-body")).toHaveText(post.body);
  await expect(detail).not.toContainText("元カテゴリ");
  await expect(detail.locator("[data-share-trigger]")).toHaveCount(1);
  const photo = detail.locator("[data-lightbox-open]");
  await expect(photo.locator("img")).toHaveCSS("object-fit", "contain");
  await expect(detail.locator("[data-cm-form]")).toBeVisible();
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await assertNoHorizontalOverflow(page);
    const heading = await detail.locator("h1").boundingBox();
    const image = await photo.boundingBox();
    expect(heading.y + heading.height).toBeLessThan(image.y);
    expect(image.height).toBeLessThan(width <= 760 ? 340 : 560);
  }
  await photo.click();
  const dialog = detail.locator("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("[data-lightbox-next]")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(photo).toBeFocused();
  post.image_urls = [];
  await page.reload();
  await expect(detail.locator("h1")).toHaveText(post.title);
  await expect(detail.locator(".public-detail-gallery")).toHaveCount(0);
  await assertNoHorizontalOverflow(page);
});

test("legacy Community detail safely redirects and the no-ID route remains the post form", async ({ page }) => {
  expect(fixtureCommunityPost, "an active Community detail fixture is required").toBeTruthy();
  const legacyPath = `/germany/ja/community/post/?id=${encodeURIComponent(fixtureCommunityPostId)}`;
  await openDataRoute(page, legacyPath, "/assets/data/community/posts.json");
  await expect(page).toHaveURL(new RegExp(`${fixtureCommunityDetailPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await expect(page.locator(".public-detail-page h1")).toHaveText(fixtureCommunityPost.title);
  const bodyExcerpt = String(fixtureCommunityPost.body || "").split(/\r?\n/).find(Boolean);
  if (bodyExcerpt) await expect(page.locator(".public-detail-page")).toContainText(bodyExcerpt);
  await assertNoIndex(page);
  await assertRouteReady(page);

  await openRoute(page, "/germany/ja/community/post/");
  await expect(page).toHaveTitle(/投稿フォーム/);
  await expect(page.locator("h1:visible")).toHaveCount(1);
  const previewButton = page.locator("#previewButton");
  const previewModal = page.locator("#postPreviewModal");
  await previewButton.focus();
  await page.keyboard.press("Enter");
  await expect(previewModal).toBeVisible();
  await expect(previewModal.locator(".modal-card")).toBeFocused();
  await expect(previewModal.locator(".preview-selected-image")).toHaveCount(0);
  await expect(previewModal.locator(".preview-default-image")).toHaveAttribute("src", "/assets/img/placeholders/jconnect-default-card.webp");
  await expect(previewModal.getByText("画像なし", { exact: true })).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await previewModal.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Tab");
  expect(await previewModal.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Shift+Tab");
  expect(await previewModal.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(previewModal).toBeHidden();
  await expect(previewButton).toBeFocused();

  await page.evaluate(() => {
    window.__jconnectRevokedObjectUrls = [];
    const originalRevokeObjectURL = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = function (url) {
      window.__jconnectRevokedObjectUrls.push(url);
      originalRevokeObjectURL(url);
    };
  });
  const imageUpload = page.locator("#imageUpload");
  await imageUpload.setInputFiles({
    name: "preview.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64")
  });
  const thumbnailUrl = await page.locator("#imagePreviewList img").getAttribute("src");
  expect(thumbnailUrl).toMatch(/^blob:/);
  await previewButton.click();
  await expect(previewModal).toBeVisible();
  await expect(previewModal.locator(".preview-selected-image img")).toHaveAttribute("src", /^blob:/);
  await expect(previewModal.locator(".preview-selected-image figcaption")).toHaveText("preview.png");
  const firstModalUrl = await previewModal.locator(".preview-selected-image img").getAttribute("src");
  await page.keyboard.press("Escape");
  await expect(previewModal).toBeHidden();
  expect(await page.evaluate((url) => window.__jconnectRevokedObjectUrls.includes(url), firstModalUrl)).toBe(true);

  await previewButton.click();
  const reopenedModalUrl = await previewModal.locator(".preview-selected-image img").getAttribute("src");
  expect(reopenedModalUrl).toMatch(/^blob:/);
  expect(reopenedModalUrl).not.toBe(firstModalUrl);
  await page.keyboard.press("Escape");

  const imageBuffer = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  await imageUpload.setInputFiles([
    { name: "preview-2.png", mimeType: "image/png", buffer: imageBuffer },
    { name: "preview-3.png", mimeType: "image/png", buffer: imageBuffer }
  ]);
  await expect(page.locator("#imagePreviewList img")).toHaveCount(3);
  await previewButton.click();
  await expect(previewModal.locator(".preview-selected-image img")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await page.locator("[data-remove-image]").first().click();
  await expect(page.locator("#imagePreviewList img")).toHaveCount(2);
  expect(await page.evaluate((url) => window.__jconnectRevokedObjectUrls.includes(url), thumbnailUrl)).toBe(true);

  await page.evaluate(() => addImageFiles([new File(["invalid"], "not-an-image.txt", { type: "text/plain" })]));
  await expect(page.locator("#messageBox")).toContainText("JPG / PNG / WebP形式");
  await expect(page.locator("#imagePreviewList img")).toHaveCount(2);
  await assertNoIndex(page);
  await assertRouteReady(page);

  await openDataRoute(page, "/germany/ja/community/post/?id=missing-public-id", "/assets/data/community/posts.json");
  await expect(page).toHaveURL(/\/germany\/ja\/community\/post\/\?id=missing-public-id$/);
  await expect(page.locator("h1:visible")).toHaveText("投稿が見つかりません");
  await assertNoIndex(page);
  await assertRouteReady(page);
});

test("Jobs list renders every active record and has no four-record cap", async ({ page }) => {
  const exemplar = jobsFixture.items[0];
  expect(exemplar, "a public Jobs fixture is required").toBeTruthy();
  const extendedJobs = [
    ...jobsFixture.items,
    { ...exemplar, id: "regression-active-job", job_id: "regression-active-job", title: "Regression active job", status: "active" }
  ];
  const extendedFixture = { ...jobsFixture, count: extendedJobs.length, items: extendedJobs };
  await page.route("**/assets/data/jobs/jobs.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify(extendedFixture)
  }));
  await openDataRoute(page, "/germany/ja/jobs/", "/assets/data/jobs/jobs.json");
  await assertPublicJobs(page, extendedJobs);
  await expect(page.locator("#cards")).not.toContainText(/分類できません|応募方法がありません|警告/);
  await expect(page.locator("#cards .jobs-card").first()).toContainText("支給期間は各求人で確認");
  await expect(page.locator("#cards .jobs-card").first()).toContainText("EUR");
  await expect(page.locator("#salaryFilterField")).toBeHidden();
  await expect(page.locator("#mainLayout")).not.toHaveClass(/jobs-empty-mode/);
  await assertRouteReady(page);
});

test("Jobs annual-salary filter is offered only for comparable annual data", async ({ page }) => {
  const annualJobs = jobsFixture.items.map((job, index) => ({
    ...job,
    id: `annual-salary-${index + 1}`,
    job_id: `annual-salary-${index + 1}`,
    salary_currency: "EUR",
    salary_unit: "YEAR",
    salary_min_eur: 40_000 + index * 5_000,
    salary_max_eur: 50_000 + index * 5_000
  }));
  await page.route("**/assets/data/jobs/jobs.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ ...jobsFixture, count: annualJobs.length, items: annualJobs })
  }));
  await openDataRoute(page, "/germany/ja/jobs/", "/assets/data/jobs/jobs.json");
  await expect(page.locator("#salaryFilterField")).toBeVisible();
  await expect(page.locator("#salaryRange")).toBeEnabled();
  await expect(page.locator("#salaryCurrentLabel")).toHaveText("すべて");
  await assertRouteReady(page);
});

test("generated Job detail stays readable and private in dark mode", async ({ page }) => {
  const exemplar = jobsFixture.items[0];
  expect(exemplar?.detail_url, "a stable public Jobs detail route is required").toBeTruthy();
  await openRoute(page, exemplar.detail_url);
  await expect(page.locator(".public-detail-content h1")).toHaveText(exemplar.position_title);
  await expect(page.locator(".public-detail-facts")).toContainText("支給期間は各求人で確認");
  await expect(page.locator('main article a[href^="mailto:"]')).toHaveCount(0);
  await activateDarkMode(page);
  await assertWcagTextContrast(page, ".public-detail-facts", "dark-mode Job facts");
  await assertRouteReady(page);
});

test("article hero frames preserve category-specific ratios and article alignment on desktop", async ({ page }) => {
  for (const [route, ratio] of [
    ["/germany/ja/living/hamburg-weekend-trip/", 3 / 2],
    ["/germany/ja/events/natsu-hikari-japan-festival-cologne/", 3 / 2],
    ["/germany/ja/learn-german/hospital-phrases/", 16 / 9]
  ]) {
    await openRoute(page, route);
    await assertArticleHeroFrame(page, { minRatio: ratio - 0.04, maxRatio: ratio + 0.04 });
    await assertRouteReady(page);
  }
});

test("articles expose public dates without internal review metadata", async ({ page }) => {
  const source = await readFile(new URL("../../content/living/hamburg-weekend-trip.md", import.meta.url), "utf8");
  const { updated_at: updatedAt } = parseFrontMatter(source);
  expect(updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await openRoute(page, "/germany/ja/living/hamburg-weekend-trip/");
  const edition = page.locator(".article-header--standard .article-edition");
  await expect(edition).toBeVisible();
  await expect(edition).toHaveText(`最終更新 ${updatedAt.slice(0, 7)}`);
  await expect(edition.locator('time')).toHaveCount(1);
  await expect(edition.locator('time')).toHaveAttribute('datetime', updatedAt);
  await expect(page.locator('.article-freshness')).toHaveCount(0);
  await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute('content', '2026-06-29');
  await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute('content', updatedAt);
  const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(schemas.join('')).toMatch(/"datePublished"\s*:\s*"2026-06-29"/);
  expect(schemas.join('')).toMatch(new RegExp('"dateModified"\\s*:\\s*"' + updatedAt + '"'));
  await expect(page.locator("body")).not.toContainText("最終確認");
  await expect(page.locator("body")).not.toContainText("次回確認");
  await activateDarkMode(page);
  await assertWcagTextContrast(page, ".article-header--standard .article-edition", "article edition in dark mode");
  await assertRouteReady(page);
});

test("root 404 is a noindex, theme-aware recovery page", async ({ page }) => {
  const response = await page.goto("/this-route-does-not-exist/", { waitUntil: "load" });
  expect(response, "missing route returned no main-document response").not.toBeNull();
  expect(response.status()).toBe(404);
  expect(response.headers()["content-type"]).toContain("text/html");
  await expect(page.locator("main h1")).toHaveText("ページが見つかりません");
  await assertNoIndex(page);
  await assertSharedLayout(page);

  const recoveryLinks = page.locator("main .not-found-links");
  for (const href of [
    "/germany/ja/",
    "/germany/ja/search/",
    "/germany/ja/community/",
    "/germany/ja/living/",
    "/germany/ja/jobs/",
    "/germany/ja/events/",
    "/germany/ja/learn-german/",
    "/germany/ja/contact/"
  ]) {
    await expect(recoveryLinks.locator(`a[href="${href}"]`)).toBeVisible();
  }
  const homeLink = recoveryLinks.locator('a[href="/germany/ja/"]').first();
  await homeLink.focus();
  await expect(homeLink).toBeFocused();

  await activateDarkMode(page);
  await assertWcagTextContrast(page, ".not-found-page .site-hero h1", "root 404 heading in dark mode");
  await assertWcagTextContrast(page, ".not-found-page .not-found-links .site-chip", "root 404 navigation in dark mode");
  await assertNoHorizontalOverflow(page);
});

test("site search loads its index only for a query and renders ranked results", async ({ page }) => {
  const indexRequests = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/assets/data/search-index.json") indexRequests.push(request.url());
  });

  await openRoute(page, "/germany/ja/search/");
  await expect(page.locator("#searchMeta")).toHaveText("カテゴリから探すか、キーワードで検索してください。");
  await expect(page.locator("#searchResults .site-chip").first()).toBeVisible();
  expect(indexRequests, "the category overview must not download the search index").toEqual([]);

  await openRoute(page, "/germany/ja/search/?q=Elterngeld");
  await expect(page.locator("#searchMeta")).toContainText("「Elterngeld」の検索結果:");
  await expect(page.locator('#searchResults a.search-result-card[href="/germany/ja/living/elterngeld-guide-germany/"]')).toBeVisible();
  await expect(page.locator("#searchInput")).toHaveValue("Elterngeld");
  expect(indexRequests).toHaveLength(1);
  await assertRouteReady(page);
});

test("site search explains a failed index download and keeps category links", async ({ page }) => {
  await page.route("**/assets/data/search-index.json", (route) => route.fulfill({ status: 503, body: "" }));
  await openRoute(page, "/germany/ja/search/?q=Elterngeld");
  await expect(page.locator("#searchMeta")).toHaveText("「Elterngeld」を検索できませんでした。通信状況を確認して、再読み込みしてください。");
  await expect(page.locator('#searchResults .site-chip[href="/germany/ja/living/"]')).toBeVisible();
  await assertNoHorizontalOverflow(page);
});

test("Jobs empty fallback remains actionable when the public data is empty", async ({ page }) => {
  await page.route("**/assets/data/jobs/jobs.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ ...jobsFixture, count: 0, items: [] })
  }));
  await openDataRoute(page, "/germany/ja/jobs/", "/assets/data/jobs/jobs.json");
  await assertNoPublicJobs(page);
  await expect(page.locator("#mainLayout")).toHaveClass(/jobs-empty-mode/);
  await assertRouteReady(page);
});

test("legacy Job detail with an absent ID remains safe and noindex", async ({ page }) => {
  await openDataRoute(page, "/germany/ja/jobs/detail/?id=2", "/assets/data/jobs/jobs.json");
  await expect(page).toHaveURL(/\/germany\/ja\/jobs\/detail\/\?id=2$/);
  await expect(page.locator("#jobDetail")).toContainText("求人が見つかりませんでした");
  await assertNoIndex(page);
  await activateDarkMode(page);
  await assertRouteReady(page);
});

test("Eat renders the committed fixture dataset", async ({ page }) => {
  expect(eatFixture.items.length).toBeGreaterThan(0);
  await openDataRoute(page, "/germany/ja/eat/", "/assets/data/eat/items.json");
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(eatFixture.items.length);
  await expect(page.locator("#resultsSummary")).toContainText(`全${eatFixture.items.length}件`);
  await expect(page.locator("#cards")).not.toContainText("★0.0");
  await expect(page.locator("#regionField")).toBeHidden();
  await expect(page.locator("#categoryField")).toBeHidden();
  await expect(page.locator("#ratingField")).toBeVisible();
  await expect(page.locator("#mapViewBtn")).toBeHidden();
  await expect(page.locator("#detailCategoryField")).toBeVisible();
  await expect(page.locator("#reviewField")).toBeVisible();
  await expect(page.locator("#priceField")).toBeVisible();
  await expect(page.locator("#cards [data-detail]")).toHaveCount(0);
  const expectedReviewedEat = eatFixture.items.filter((item) => Number(item.reviews_count) >= 1000).length;
  await page.locator('#reviewChipGroup [data-value="1000"]').click();
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(expectedReviewedEat);
  await page.locator('#reviewChipGroup [data-value=""]').click();
  const expectedHighlyRatedEat = eatFixture.items.filter((item) => Number(item.rating) >= 4.5).length;
  await page.locator('#starChipGroup [data-value="4.5"]').click();
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(expectedHighlyRatedEat);
  await page.locator('#starChipGroup [data-value=""]').click();
  const eatBranchGroups = new Map();
  for (const item of eatFixture.items) {
    if (!eatBranchGroups.has(item.name)) eatBranchGroups.set(item.name, []);
    eatBranchGroups.get(item.name).push(item);
  }
  const eatBranch = [...eatBranchGroups.values()].find((items) => new Set(items.map((item) => item.address)).size > 1)?.[0];
  expect(eatBranch, "an Eat same-name branch fixture is required").toBeTruthy();
  const eatBranchCard = page.locator(`[data-item-id="${eatBranch.slug || eatBranch.id}"]`);
  await expect(eatBranchCard).toContainText(eatBranch.street || eatBranch.address);
  await assertRouteReady(page);
});

test("Shopping renders the committed fixture dataset", async ({ page }) => {
  expect(shoppingFixture.items.length).toBeGreaterThan(0);
  await openDataRoute(page, "/germany/ja/shopping/", "/assets/data/shopping/items.json");
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(shoppingFixture.items.length);
  await expect(page.locator("#resultsSummary")).toContainText(`全${shoppingFixture.items.length}件`);
  await expect(page.locator("#cards")).not.toContainText("★0.0");
  await expect(page.locator("h1")).toContainText("デュッセルドルフ");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /デュッセルドルフ/);
  await expect(page.locator("#resultsSummary")).toContainText("Düsseldorfの公開データ");
  await expect(page.locator("#regionField")).toBeHidden();
  await expect(page.locator("#ratingField")).toBeVisible();
  await expect(page.locator("#priceField")).toBeHidden();
  await expect(page.locator("#mapViewBtn")).toBeHidden();
  await expect(page.locator("#categoryField")).toBeVisible();
  await expect(page.locator("#detailCategoryField")).toBeVisible();
  await expect(page.locator("#reviewField")).toBeVisible();
  await expect(page.locator("#cards [data-detail]")).toHaveCount(0);
  await page.locator('#categoryChipGroup [data-value="美容"]').click();
  await expect(page.locator("#detailCategoryField")).toBeHidden();
  await expect(page.locator("#detailCategoryChipGroup")).not.toContainText("その他・未分類");
  await page.locator('#categoryChipGroup [data-value=""]').click();
  const expectedReviewedShopping = shoppingFixture.items.filter((item) => Number(item.reviews_count) >= 1000).length;
  await page.locator('#reviewChipGroup [data-value="1000"]').click();
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(expectedReviewedShopping);
  await page.locator('#reviewChipGroup [data-value=""]').click();
  const expectedHighlyRatedShopping = shoppingFixture.items.filter((item) => Number(item.rating) >= 4.5).length;
  await page.locator('#starChipGroup [data-value="4.5"]').click();
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(expectedHighlyRatedShopping);
  await page.locator('#starChipGroup [data-value=""]').click();
  await assertRouteReady(page);
});

test("Directory capabilities appear automatically at the documented coverage boundary", async ({ page }) => {
  await page.route("https://*.tile.openstreetmap.org/**", (route) => route.fulfill({
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#dbe6f2"/></svg>',
    contentType: "image/svg+xml",
    status: 200
  }));
  const items = Array.from({ length: 10 }, (_, index) => {
    const hasRepresentativeValue = index < 6;
    return {
      id: `capability-${index + 1}`,
      slug: `capability-${index + 1}`,
      status: "active",
      name: `Capability ${index + 1}`,
      title: `Capability ${index + 1}`,
      category: index < 5 ? "Restaurant" : "Cafe",
      category1: index < 5 ? "Restaurant" : "Cafe",
      detail_category: index % 2 ? "Sushi" : "Ramen",
      category2: index % 2 ? "Sushi" : "Ramen",
      region: index < 5 ? "Berlin" : "Hamburg",
      city: index < 5 ? "Berlin" : "Hamburg",
      address: `Test street ${index + 1}, Germany`,
      price: hasRepresentativeValue ? (index % 2 ? "€10–20" : "€20–30") : "",
      rating: hasRepresentativeValue ? 4.4 : null,
      reviews_count: 100 + index,
      latitude: hasRepresentativeValue ? 51.2 + index / 100 : null,
      longitude: hasRepresentativeValue ? 6.7 + index / 100 : null,
      phone: index === 0 ? "+49 211 123456" : "",
      opening_hours: "",
      language_support: "",
      short_description: "",
      description: "",
      detail_comment: "",
      official_url: "",
      website: "",
      map_url: ""
    };
  });
  const capabilityFixture = {
    ...eatFixture,
    count: items.length,
    items,
    validation: {
      ...eatFixture.validation,
      source_count: items.length,
      explicitly_active_count: items.length,
      eligible_count: items.length,
      generated_count: items.length,
      intentionally_empty: false
    }
  };
  await page.route("**/assets/data/eat/items.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify(capabilityFixture)
  }));
  await openDataRoute(page, "/germany/ja/eat/", "/assets/data/eat/items.json");
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(items.length);
  for (const selector of [
    "#regionField",
    "#categoryField",
    "#detailCategoryField",
    "#ratingField",
    "#reviewField",
    "#priceField",
    "#mapViewBtn"
  ]) await expect(page.locator(selector)).toBeVisible();
  await expect(page.locator("#mapCoverageNote")).toContainText("6 件 / 全 10 件");
  await expect(page.locator("#cards [data-detail]")).toHaveCount(1);
  await page.locator('#regionChipGroup [data-value="Berlin"]').click();
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(5);
  await page.locator('#regionChipGroup [data-value=""]').click();
  await expect(page.locator("#cards [data-item-id]")).toHaveCount(items.length);
  await assertDirectoryModalKeyboard(page);
  await page.locator("#mapViewBtn").click();
  await expect(page.locator("#mapCoverageNote")).toBeVisible();
  await expect(page.locator('script[data-jconnect-leaflet="script"]')).toHaveCount(1);
  await expect(page.locator("#map.leaflet-container")).toBeVisible();
  await assertRouteReady(page);
});

test("Medical renders reviewed listings while keeping low-coverage controls gated", async ({ page }) => {
  expect(medicalFixture.items).toHaveLength(23);
  expect(medicalFixture.validation?.intentionally_empty).toBe(false);
  await openDataRoute(page, "/germany/ja/medical/", "/assets/data/medical/items.json");
  await expect(page.locator("#main-content.medical-official-guide")).toBeVisible();
  await expect(page.locator("#main-content")).toContainText("生命に関わる緊急時");
  await expect(page.locator("#main-content")).toContainText("112");
  await expect(page.locator("#main-content")).toContainText("116117");
  await expect(page.locator('#main-content a[href="https://gesund.bund.de/wege-im-gesundheitswesen/erwachsenenleben/notfaelle/erste-hilfe"]')).toHaveCount(1);
  await expect(page.locator('#main-content a[href="https://www.116117.de/de/englisch.php"]')).toHaveCount(1);
  await expect(page.locator('#main-content a[href="https://arztsuche.116117.de/"]')).toHaveCount(1);
  await expect(page.locator('#main-content a[href="https://www.abda.de/apotheke-in-deutschland/was-apotheken-leisten/immer-erreichbar-sein/apotheken-finden/"]')).toHaveCount(1);
  await expect(page.locator('#main-content a[href="https://www.aponet.de/notdienstsuche/0"]')).toHaveCount(1);
  await expect(page.locator("#medicalDirectory")).toBeVisible();
  await expect(page.locator("#cards .jc-result-card")).toHaveCount(23);
  await expect(page.locator(".view-toggle-wrap")).toBeVisible();
  await expect(page.locator(".filters")).toBeVisible();
  await expect(page.locator("#regionField")).toBeVisible();
  await expect(page.locator("#categoryField")).toBeVisible();
  await expect(page.locator("#detailCategoryField")).toBeHidden();
  await expect(page.locator("#ratingField")).toBeHidden();
  await expect(page.locator("#languageField")).toBeHidden();
  await expect(page.locator("#mapViewBtn")).toBeHidden();
  await expect(page.locator("#mapPanel")).toHaveAttribute("hidden", "");
  await expect(page.locator("#statusBox")).toBeHidden();
  await expect(page.locator("#cards [data-detail]")).toHaveCount(0);
  await activateDarkMode(page);
  await assertRouteReady(page);

  const modalFixture = {
    ...medicalFixture,
    count: 1,
    items: [{
      id: "medical-modal-fixture",
      name_ja: "モーダル確認用医療機関",
      category: "病院",
      detail_category: "総合病院",
      region: "Berlin",
      description: "キーボード操作確認用のローカルテストデータです。",
      phone: "+49 30 123456"
    }],
    validation: {
      ...medicalFixture.validation,
      eligible_count: 1,
      generated_count: 1,
      intentionally_empty: false
    }
  };
  await page.route("**/assets/data/medical/items.json", (route) => route.fulfill({
    body: JSON.stringify(modalFixture),
    contentType: "application/json",
    status: 200
  }));
  await openDataRoute(page, "/germany/ja/medical/", "/assets/data/medical/items.json");
  await expect(page.locator("#cards .jc-result-card")).toHaveCount(1);
  await expect(page.locator("#medicalDirectory")).toBeVisible();
  await expect(page.locator("#main-content.medical-official-guide")).toBeVisible();
  await expect(page.locator(".view-toggle-wrap")).toBeVisible();
  await expect(page.locator(".filters")).toBeVisible();
  await assertDirectoryModalKeyboard(page);
  await assertRouteReady(page);
});

test("legal trust pages expose the operator clearly in light and dark modes", async ({ page }) => {
  await openRoute(page, "/germany/ja/impressum/");
  await expect(page.locator("main h1")).toHaveText("運営者情報");
  await expect(page.locator('main a[href="mailto:contact@j-connect-global.com"]')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('準備中');
  await assertRouteReady(page);

  await openRoute(page, "/germany/ja/privacy/");
  await expect(page.locator("main h1")).toHaveText("プライバシーポリシー");
  await expect(page.locator("main")).toContainText("Google Consent Mode");
  await expect(page.locator("main")).toContainText("拒否時は GA4 を読み込みません");
  await expect(page.locator('main a[href="/germany/ja/impressum/"]')).toBeVisible();
  await activateDarkMode(page);
  await assertWcagTextContrast(page, "main", "dark-mode privacy text");
  await assertRouteReady(page);

  await openRoute(page, "/germany/ja/contact/");
  await expect(page.locator(".form-privacy-notice a")).toHaveAttribute("href", "/germany/ja/privacy/");
  await assertRouteReady(page);
});

test("post and report completion utilities are distinct noindex pages with the shared layout", async ({ page }) => {
  await openRoute(page, "/germany/ja/community/complete/");
  await expect(page.locator("main h1")).toHaveText("投稿を掲載しました");
  const postCompletion = await page.locator("main").innerText();
  await assertNoIndex(page);
  await assertSharedLayout(page);
  await assertRouteReady(page);

  await openRoute(page, "/germany/ja/community/report/complete/");
  await expect(page.locator("main h1")).toHaveText("通報を受け付けました");
  const reportCompletion = await page.locator("main").innerText();
  expect(reportCompletion).not.toBe(postCompletion);
  await assertNoIndex(page);
  await assertSharedLayout(page);
  await assertRouteReady(page);
});

test("German conversation practice offers accessible dialogue, speech and mail copy", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("jconnect_cookie_consent", "denied");
    window.jconnectTestSpeech = [];
    window.jconnectTestSpeakers = [];
    window.jconnectTestVoices = [];
    window.jconnectTestRates = [];
    window.jconnectTestClipboard = "";
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      constructor(text) { this.text = text; }
    }});
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [{ lang: "de-DE", name: "Charon" }, { lang: "de-DE", name: "Kore" }], cancel: () => {},
      speak: utterance => {
        window.jconnectTestSpeech.push(utterance.text);
        window.jconnectTestVoices.push(utterance.voice?.name);
        window.jconnectTestRates.push(utterance.rate);
        const turn = document.querySelector('.learn-dialogue--photo .is-speaking');
        window.jconnectTestSpeakers.push(turn?.closest('.learn-dialogue--photo').dataset.activeSpeaker);
        setTimeout(() => utterance.onend?.(), 0);
      }
    }});
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async text => { window.jconnectTestClipboard = text; }
    }});
  });
  await openRoute(page, "/germany/ja/learn-german/hospital-phrases/");
  const practiceLinks = page.locator("[data-learn-tools]");
  await expect(practiceLinks).toHaveCount(2);
  for (const links of await practiceLinks.all()) {
    await expect(links.getByRole("link", { name: /AI会話練習/ })).toHaveAttribute("href", "/germany/ja/tools/conversation/");
    await expect(links.getByRole("link", { name: /ドイツ語単語カード/ })).toHaveAttribute("href", "/germany/ja/learn-german/flashcards/?deck=all-levels-4000");
  }
  await assertWcagTextContrast(page, ".learn-tool-card__title", "practice link title");
  await assertWcagTextContrast(page, ".learn-tool-card__detail", "practice link detail");
  const dialogues = page.locator(".learn-dialogue");
  await expect(dialogues).toHaveCount(6);
  const dialogue = dialogues.first();
  await expect(page.locator(".learn-dialogue--photo")).toHaveCount(6);
  await dialogue.scrollIntoViewIfNeeded();
  const other = await dialogue.locator('[data-character="other"]').boundingBox();
  const own = await dialogue.locator('[data-character="own"]').boundingBox();
  const script = await dialogue.locator('.learn-dialogue-script').boundingBox();
  expect(other.x + other.width).toBeLessThan(script.x);
  expect(script.x + script.width).toBeLessThan(own.x);
  await expect.poll(() => dialogue.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  await expect(dialogue.locator('[data-character="own"] img')).toHaveAttribute('src', /hospital-roleplay-caller-male\.webp$/);
  await expect(dialogue.locator('.learn-dialogue-turn.is-own [data-learn-de]').first()).toHaveAttribute('data-learn-voice', 'standard');
  await expect(dialogue.locator('.learn-dialogue-turn:not(.is-own) [data-learn-de]').first()).toHaveAttribute('data-learn-voice', 'dialogue');
  const consultation = page.locator('[data-roleplay-mode="in-person"]');
  await expect(consultation).toHaveCount(1);
  await expect(consultation.locator('[data-character="other"] img')).toHaveAttribute('src', /hospital-roleplay-doctor\.webp$/);
  await expect(consultation.locator('[data-character="own"] img')).toHaveAttribute('src', /hospital-roleplay-patient-male\.webp$/);
  const speed = dialogue.getByRole("slider", { name: "再生速度" });
  await expect(speed).toHaveValue("1");
  await speed.press("ArrowLeft");
  await speed.press("ArrowLeft");
  await expect(speed).toHaveValue("0.8");
  await expect(page.locator('.learn-playback-settings input[type="range"]')).toHaveValue("0.8");
  const sample = dialogue.locator('.learn-spoken-example').first();
  await sample.locator('summary').click();
  await expect(dialogue.locator('[data-learn-de]').first()).toHaveText('Arztpraxis Dr. Weber, guten Morgen.');
  await expect(sample.locator('p')).toHaveText('Arztpraxis [Name], guten Morgen.');
  await sample.getByRole('button', { name: 'テンプレートをコピー' }).click();
  await expect.poll(() => page.evaluate(() => window.jconnectTestClipboard)).toBe('Arztpraxis [Name], guten Morgen.');
  await sample.locator('summary').click();
  const translations = dialogue.locator("[data-learn-translation]");
  await expect(translations.first()).toBeVisible();
  await dialogue.getByRole("button", { name: "日本語を隠す" }).click();
  await expect(translations.first()).toBeHidden();
  await dialogue.getByRole("button", { name: "日本語を表示" }).click();
  await expect(translations.first()).toBeVisible();
  await dialogue.getByRole("button", { name: "会話を通して聞く" }).click();
  const expectedTurns = await dialogue.locator("[data-learn-de]").count();
  await expect.poll(() => page.evaluate(() => window.jconnectTestSpeech.length)).toBe(expectedTurns);
  await expect(dialogue.getByRole("button", { name: "会話を通して聞く" })).toHaveAttribute("aria-pressed", "false");
  const expectedSpeakers = await dialogue.locator('.learn-dialogue-turn').evaluateAll(turns => turns.map(turn => turn.classList.contains('is-own') ? 'own' : 'other'));
  expect(await page.evaluate(() => window.jconnectTestSpeakers)).toEqual(expectedSpeakers);
  expect(await page.evaluate(() => window.jconnectTestSpeech[0])).toBe('Arztpraxis Dr. Weber, guten Morgen.');
  expect(await page.evaluate(() => window.jconnectTestRates)).toEqual(expectedSpeakers.map(() => 0.8));
  expect(await page.evaluate(() => window.jconnectTestVoices)).toEqual(expectedSpeakers.map(role => role === "own" ? "Charon" : "Kore"));
  await expect(dialogue.locator('.is-speaking')).toHaveCount(0);
  await expect(page.locator('[data-active-speaker]')).toHaveCount(0);
  await dialogue.getByRole("button", { name: "ドイツ語をコピー" }).first().click();
  const firstGerman = await dialogue.locator("[data-learn-de]").first().textContent();
  await expect.poll(() => page.evaluate(() => window.jconnectTestClipboard)).toBe(firstGerman.trim());
  await assertNoHorizontalOverflow(page);
  await activateDarkMode(page);
  await assertWcagTextContrast(page, ".learn-dialogue-german", "German dialogue in dark mode");
  await assertWcagTextContrast(page, ".learn-dialogue-japanese", "Japanese dialogue in dark mode");
  await assertWcagTextContrast(page, ".learn-tool-card__title", "practice link title in dark mode");
  await assertWcagTextContrast(page, ".learn-tool-card__detail", "practice link detail in dark mode");
  await openRoute(page, "/germany/ja/learn-german/work-email-phrases/");
  await expect(page.locator("[data-learn-tools]")).toHaveCount(2);
  await expect(page.locator('.learn-playback-settings input[type="range"]')).toHaveValue("0.8");
  await expect(page.getByRole("button", { name: "メール文をコピー" })).toHaveCount(15);
  await page.getByRole("button", { name: "メール文をコピー" }).first().click();
  const copied = await page.evaluate(() => window.jconnectTestClipboard);
  expect(copied).toContain("Betreff:");
  expect(copied).toContain("Mit freundlichen Grüßen");
  await openRoute(page, "/germany/ja/learn-german/cafe-restaurant-phrases/");
  await expect(page.locator('.learn-dialogue--photo')).toHaveCount(2);
  const cafe = page.locator('.learn-dialogue--photo').first();
  await expect(cafe.locator('[data-character="other"] img')).toHaveAttribute('src', /roleplay-cafe-server\.webp$/);
  await expect(cafe.locator('[data-character="own"] img')).toHaveAttribute('src', /roleplay-customer-male\.webp$/);
  await expect(cafe.locator('.learn-dialogue-turn.is-own [data-learn-de]').first()).toHaveAttribute('data-learn-voice', 'standard');
  await expect(cafe.getByRole('slider', { name: '再生速度' })).toHaveValue('0.8');
});

test('German conversation library switches views and reuses every published dialogue', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    window.librarySpeech = [];
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class { constructor(text) { this.text = text; } } });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [{ lang: 'de-DE', name: 'Male' }, { lang: 'de-DE', name: 'Female' }],
      cancel: () => {}, speak: utterance => { window.librarySpeech.push(utterance.text); }
    }});
  });
  await openRoute(page, '/germany/ja/learn-german/conversations/');
  const library = page.locator('[data-conversation-library]');
  const cards = library.locator('[data-conversation-id]');
  const total = await cards.count();
  expect(total).toBeGreaterThanOrEqual(37);
  expect(await cards.locator('.conversation-library-cover').evaluateAll(images => new Set(images.map(image => image.getAttribute('src'))).size)).toBe(total);
  await expect(cards.locator('.conversation-library-card-source')).toHaveCount(total);
  await expect(library).toHaveAttribute('data-view', 'gallery');
  await expect(library.locator('[data-conversation-count]')).toHaveText(`${total} 件の会話`);
  const inventory = await page.evaluate(async () => {
    const entries = [...document.querySelectorAll('[data-conversation-id]')];
    const sources = [...new Set(entries.map(card => card.dataset.source))];
    const variants = await (await fetch('/assets/data/learn-german/conversation-variants.json')).json();
    return Promise.all(sources.map(async url => {
      const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), 'text/html');
      const dialogues = [...doc.querySelectorAll('.article-body [data-learn-dialogue]')];
      const references = entries.filter(card => card.dataset.source === url);
      return { complete: references.length === dialogues.length, valid: references.every(card => {
        const dialogue = dialogues[Number(card.dataset.index)];
        const source = new URL(card.querySelector('a').href);
        const heading = doc.getElementById(decodeURIComponent(source.hash.slice(1)));
        return dialogue && heading && dialogue.getAttribute('aria-label') === heading.textContent
          && dialogue.querySelectorAll('[data-learn-variant]').length === 3
          && variants[dialogue.dataset.learnVariantKey]?.length === 2
          && dialogue.querySelector('.learn-dialogue-source a').getAttribute('href') === card.querySelector('a').getAttribute('href');
      }) };
    }));
  });
  expect(inventory.every(item => item.complete && item.valid)).toBe(true);
  await library.locator('[data-conversation-category]').selectOption('medical');
  await library.locator('[data-conversation-level]').selectOption('A1');
  await library.locator('[data-conversation-search]').fill('専門医に紹介状');
  const match = cards.filter({ hasText: '専門医に紹介状について確認する' });
  await expect(match).toBeVisible();
  await expect(library.locator('[data-conversation-count]')).toHaveText('1 件の会話');
  await match.getByRole('button', { name: '聞く' }).click();
  await expect(match.getByRole('button', { name: '停止' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.librarySpeech.length)).toBe(1);
  await match.getByRole('button', { name: '停止' }).click();
  await match.getByRole('button', { name: '会話を開く' }).click();
  await expect(library).toHaveAttribute('data-view', 'player');
  await assertWcagTextContrast(page, '.conversation-library-card.is-selected .conversation-library-meta span:nth-child(2)', 'selected conversation category');
  await assertWcagTextContrast(page, '.conversation-library-card.is-selected p', 'selected conversation details');
  const dialogue = library.locator('[data-learn-dialogue]');
  await expect(dialogue).toBeVisible();
  await expect(dialogue).toHaveAttribute('aria-label', /専門医に紹介状/);
  await expect(dialogue.locator('[data-character]')).toHaveCount(2);
  await expect(dialogue.getByRole('tab')).toHaveCount(3);
  await expect(dialogue.locator('.learn-dialogue-source a')).toHaveAttribute('href', /hospital-phrases\/#/);
  await expect(library.locator('[data-player-source]')).toHaveAttribute('href', /hospital-phrases\/#/);
  await dialogue.getByRole('button', { name: '日本語を隠す' }).click();
  await expect(dialogue.locator('[data-learn-translation]').first()).toBeHidden();
  const second = dialogue.getByRole('tab').nth(1);
  const third = dialogue.getByRole('tab').nth(2);
  await second.click();
  await expect(second).toHaveAttribute('aria-selected', 'true');
  await expect(dialogue.locator('[data-learn-de]').first()).toHaveText('Guten Tag. Ich möchte einen Termin bei einem Facharzt vereinbaren.');
  await expect(dialogue.locator('[data-learn-translation]').first()).toBeHidden();
  await second.press('ArrowRight');
  await expect(third).toHaveAttribute('aria-selected', 'true');
  await expect(dialogue.locator('[data-learn-de]').first()).toHaveText('Guten Tag. Was kann ich für Sie tun?');
  await dialogue.getByRole('button', { name: '会話を通して聞く' }).click();
  await expect.poll(() => page.evaluate(() => window.librarySpeech.at(-1))).toBe('Guten Tag. Was kann ich für Sie tun?');
  await dialogue.getByRole('tab').first().click();
  await expect(dialogue.getByRole('button', { name: '会話を通して聞く' })).toHaveAttribute('aria-pressed', 'false');
  await dialogue.getByRole('slider', { name: '再生速度' }).evaluate(el => { el.value = '0.8'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await library.getByRole('button', { name: 'カード一覧', exact: true }).click();
  await expect(library).toHaveAttribute('data-view', 'gallery');
  await library.getByRole('button', { name: '学習ビュー' }).click();
  await expect(dialogue.getByRole('slider', { name: '再生速度' })).toHaveValue('0.8');
  await expect(dialogue.locator('[data-learn-translation]').first()).toBeHidden();
  await page.reload();
  await expect(library).toHaveAttribute('data-view', 'player');
  await expect(dialogue).toHaveAttribute('aria-label', /専門医に紹介状/);
  await expect(dialogue.getByRole('slider', { name: '再生速度' })).toHaveValue('0.8');
  await assertNoHorizontalOverflow(page);
  await library.locator('[data-conversation-search]').fill('no-matching-conversation-xyz');
  await expect(library.locator('[data-conversation-empty]')).toBeVisible();
  await expect(dialogue).toHaveCount(0);
});


test('German conversation automatically follows the current spoken turn without jumping on single-phrase playback', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class { constructor(text) { this.text = text; } } });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [{ lang: 'de-DE', name: 'Male' }, { lang: 'de-DE', name: 'Female' }],
      cancel: () => {}, speak: utterance => { window.currentDialogueUtterance = utterance; }
    }});
  });
  await openRoute(page, '/germany/ja/learn-german/conversations/');
  await page.locator('[data-conversation-search]').fill('初めて診療所に電話する');
  await page.locator('[data-conversation-id]:visible button[data-open-conversation]').click();
  const dialogue = page.locator('[data-conversation-player] [data-learn-dialogue]');
  const follow = dialogue.getByRole('button', { name: '自動スクロール' });
  await expect(follow).toHaveAttribute('aria-pressed', 'true');
  await dialogue.getByRole('button', { name: '会話を通して聞く' }).click();
  const initialY = await page.evaluate(() => scrollY);
  await page.evaluate(() => { for (let i = 0; i < 9; i++) window.currentDialogueUtterance.onend(); });
  await expect(dialogue.locator('.learn-dialogue-turn.is-speaking')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(initialY + 100);
  await expect.poll(() => dialogue.locator('.learn-dialogue-turn.is-speaking').evaluate(el => {
    const bounds = el.getBoundingClientRect(); return bounds.top >= 100 && bounds.bottom < innerHeight;
  })).toBe(true);
  await follow.click();
  await expect(follow).toHaveAttribute('aria-pressed', 'false');
  await dialogue.getByRole('button', { name: '読み上げを停止' }).first().click();
});

test('ordinary guides hide page-wide German speed controls in both languages', async ({ page }) => {
  for (const locale of ['ja', 'en']) {
    await openRoute(page, `/germany/${locale}/living/rent-apartment-germany/`);
    const article = page.locator('.article-body');
    await expect(article.locator('[data-learn-de]')).toHaveCount(5);
    await expect(article.locator('[data-learn-dialogue]')).toHaveCount(0);
    // Wait for the learning script to mount before asserting absence.
    await expect(article.locator('.learn-inline-actions button').first()).toBeVisible();
    await expect(article.locator('.learn-playback-settings')).toHaveCount(0);
    await expect(article.locator('.learn-playback-speed')).toHaveCount(0);
    await expect(article.getByRole('button', { name: locale === 'ja' ? 'ドイツ語をコピー' : "Copy German text", exact: true }).first()).toBeVisible();
    await expect(article.getByRole('button', { name: locale === 'ja' ? 'ドイツ語を聞く' : "Listen in German", exact: true }).first()).toBeVisible();
  }
});

test('illustrated guide keeps TOC outside the body on desktop and tablet in both languages', async ({ page }) => {
  for (const locale of ['ja', 'en']) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openRoute(page, `/germany/${locale}/living/germany-bread-guide/`);
    const main = page.locator('.illustrated-guide');
    const body = main.locator('.article-body');
    const desktopToc = main.locator('.article-sidebar .article-sidebar-toc');
    const mobileToc = main.locator('.article-mobile-toc');
    await expect(main.locator('.reader-contents')).toHaveCount(0);
    await expect(desktopToc.locator('.reader-toc-chapters > li > a')).toHaveCount(8);
    await expect(mobileToc.locator('a')).toHaveCount(8);
    await expect(desktopToc).toBeVisible();
    await expect(mobileToc).toBeHidden();
    const [bodyRect, tocRect] = await Promise.all([body.boundingBox(), desktopToc.boundingBox()]);
    expect(tocRect.x).toBeGreaterThan(bodyRect.x + bodyRect.width - 1);
    const heading = await body.locator('h2').first().boundingBox();
    const figure = await body.locator('.article-inline-figure').first().boundingBox();
    expect(figure.y - (heading.y + heading.height)).toBeLessThan(80);
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(desktopToc).toBeHidden();
    await expect(mobileToc).toBeVisible();
    await expect(mobileToc).not.toHaveAttribute('open', '');
    await mobileToc.locator('summary').click();
    await expect(mobileToc.locator('a').first()).toBeVisible();
    await expect(mobileToc.locator('a').last()).toBeVisible();
    await expect(main.locator('.reader-related')).toBeHidden();
    await expect(main.locator('.reader-related-footer')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  }
});

test('language article opening stays compact in both editions on desktop', async ({ page }) => {
  for (const locale of ['ja', 'en']) {
    await openRoute(page, `/germany/${locale}/learn-german/christmas-market-phrases/`);
    const opening = page.locator('.article-opening-context');
    const summary = opening.locator('.article-summary');
    await expect(summary).toBeVisible();
    await expect(summary).toHaveCSS('max-width', 'none');
    await expect(page.locator('.article-ai-notice, .article-freshness')).toHaveCount(0);
    await expect(page.locator('.article-header--standard .article-ai-link')).toBeVisible();
    const [openingBox, summaryBox] = await Promise.all([opening.boundingBox(), summary.boundingBox()]);
    expect(Math.abs(openingBox.width - summaryBox.width)).toBeLessThan(2);
    await expect(page.locator('[data-learn-tools="start"]')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  }
  await openRoute(page, '/germany/ja/living/rent-apartment-germany/');
  await expect(page.locator('.article-ai-notice, .article-freshness')).toHaveCount(0);
  await expect(page.locator('.article-header--standard .article-ai-link')).toBeVisible();
  for (const locale of ['ja', 'en']) {
    await openRoute(page, `/germany/${locale}/events/news/afd-first-state-premier-saxony-anhalt-2026/`);
    const article = page.locator('.article-content-shell');
    await expect(article.locator('.article-opening-context, .article-summary, .article-ai-notice, .article-freshness')).toHaveCount(0);
    const firstParagraph = article.locator('.article-body > p').first();
    await expect(firstParagraph).toBeVisible();
    const lead = (await firstParagraph.innerText()).trim();
    expect(lead.length).toBeGreaterThan(50);
    await expect(article.getByText(lead, { exact: true })).toHaveCount(1);
    await expect(article.locator('.article-header--standard .article-ai-link')).toBeVisible();
    await expect(article.locator('.article-hero-media figcaption')).toBeVisible();
    await expect(page.locator('.official-source-section')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  }
});

test('featured home cards keep their photo credit below the image', async ({ page }) => {
  for (const locale of ['ja', 'en']) {
    await openRoute(page, `/germany/${locale}/`);
    const section = page.locator('.home-featured');
    await section.scrollIntoViewIfNeeded();
    const cards = section.locator('.home-card');
    await expect(cards).toHaveCount(3);
    const images = section.locator('.home-card-media img');
    await expect(images).toHaveCount(3);
    await expect.poll(() => images.evaluateAll(nodes => nodes.every(img => img.complete && img.naturalWidth > 0))).toBe(true);
    const credit = section.locator('.home-photo-credit');
    const trigger = credit.locator('summary');
    await expect(trigger).toBeVisible();
    expect(await trigger.evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThan(0);
    await expect(credit).toHaveCSS('position', 'static');
    const imageBox = await images.last().boundingBox();
    const triggerBox = await trigger.boundingBox();
    expect(triggerBox.y).toBeGreaterThanOrEqual(imageBox.y + imageBox.height);
    const bounds = await cards.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().bottom));
    expect(Math.max(...bounds) - Math.min(...bounds)).toBeLessThan(2);
    await trigger.click();
    await expect(credit.locator('a').first()).toBeVisible();
    const expandedBox = await credit.locator('.article-photo-credit').boundingBox();
    expect(expandedBox.y).toBeGreaterThanOrEqual(imageBox.y + imageBox.height);
    await trigger.click();
    await expect(credit.locator('a').first()).toBeHidden();
    await assertNoHorizontalOverflow(page);
  }
});

for (const language of ["ja", "en"]) {
  test("Community keeps keyboard focus when live cards replace the snapshot after Escape (" + language + ")", async ({page}) => {
    await stubDriveImages(page);
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route(url => url.hostname === "script.google.com" && url.searchParams.get("action") === "getPosts", async route => {
      await pending;
      await route.fulfill({ json: { ok: true, items: communityFixture.items }, headers: { "Access-Control-Allow-Origin": "*" } });
    });
    try {
      await openDataRoute(page, "/germany/" + language + "/community/", "/assets/data/community/posts.json");
      const opener = page.locator('#cards [data-post-id="' + fixtureCommunityPostId + '"] .card-link');
      await expect(opener).toHaveAttribute("aria-haspopup", "dialog");
      await opener.press("Enter");
      await expect(page.locator("#detailModal")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(opener).toBeFocused();
      await opener.evaluate(link => link.setAttribute("data-before-refresh", "true"));
      release();
      await expect(page.locator("#cards [data-before-refresh]")).toHaveCount(0);
      await expect(opener).toBeFocused();
    } finally {
      release();
    }
  });
}
