import { expect, test } from "@playwright/test";
import {
  activateDarkMode,
  activeCommunityPosts,
  activeJobs,
  assertCommunityCards,
  assertArticleHeroFrame,
  assertNoHorizontalOverflow,
  assertNoIndex,
  assertNoRuntimeDiagnostics,
  assertPublicJobs,
  assertRouteReady,
  assertWcagTextContrast,
  fixtureCommunityDetailPath,
  fixtureCommunityPost,
  installRuntimeDiagnostics,
  openDataRoute,
  openRoute,
  stubDriveImages
} from "./support.mjs";

test.beforeEach(async ({ page }) => {
  installRuntimeDiagnostics(page);
});

test.afterEach(async ({ page }) => {
  await assertNoRuntimeDiagnostics(page);
});

test("mobile Home has no overflow and can activate dark mode", async ({ page }) => {
  await openDataRoute(page, "/germany/ja/", [
    "/assets/data/community/posts.json",
    "/assets/data/jobs/jobs.json"
  ]);
  await expect(page.locator("main h1")).toBeVisible();
  const nav = page.locator(".header-navigation .header-nav");
  await expect(nav.locator("a")).toHaveCount(6);
  await expect(nav).toHaveCSS("flex-wrap", "nowrap");
  if (page.viewportSize().width <= 500) {
    expect(await nav.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await expect(page.locator(".home-crumb, .header-quick-nav")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /公式ブランドムービー.*40秒/ })).toBeVisible();
  const hero = page.locator(".home-seasonal img");
  await expect(hero).toBeVisible();
  await expect(hero).toHaveAttribute("srcset", /480w.*768w/);
  await expect.poll(() => hero.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  const heroUrl = await hero.evaluate(img => img.currentSrc);
  await activateDarkMode(page);
  expect(await hero.evaluate(img => img.currentSrc)).toBe(heroUrl);
  const phone = page.viewportSize().width <= 700;
  await expect(page.locator(".home-featured .home-card:visible")).toHaveCount(3);
  await expect(page.locator(".home-news-item:visible")).toHaveCount(phone ? 2 : 3);
  await expect(page.locator("#living .home-primary")).toHaveAccessibleName("生活・手続きの記事一覧へ");
  for (const section of ["#community", "#living", "#jobs", "#news-events", "#travel", "#learn-german"]) {
    await page.locator(section).scrollIntoViewIfNeeded();
    await expect(page.locator(section + " h2")).toBeVisible();
  }
  await assertRouteReady(page);
});

test("the Dresden feature and its photo credit are visible on mobile in both editions", async ({ page }) => {
  for (const locale of ["ja", "en"]) {
    await openRoute(page, `/germany/${locale}/`);
    const feature = page.locator(".home-featured .home-card-credit-group").filter({
      has: page.locator('a[href$="/dresden-striezelmarkt-2026-guide/"]')
    });
    const card = feature.locator(".home-card");
    const image = card.locator("img");
    const credit = feature.locator(".home-photo-credit");
    const source = credit.getByRole("link", { name: /Wikimedia Commons/ });
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
    await expect.poll(() => image.evaluate(node =>
      node.complete && node.naturalWidth > 0 && node.currentSrc.includes("dresden-christmas-markets-real")
    )).toBe(true);
    await expect(source).toBeHidden();
    await credit.locator("summary").click();
    await expect(source).toBeVisible();
    await expect(credit.getByRole("link", { name: "CC BY-SA 3.0" })).toBeVisible();
    await expect(credit.locator(".article-photo-credit")).toHaveCSS("display", "block");
    const clearance = await feature.evaluate(node =>
      node.querySelector(".article-photo-credit").getBoundingClientRect().top -
      node.querySelector(".home-card").getBoundingClientRect().bottom
    );
    expect(clearance).toBeGreaterThanOrEqual(0);
    await assertNoHorizontalOverflow(page);
  }
});

test("article thumbnails omit AI badges while article image credits remain", async ({ page }) => {
  test.setTimeout(60_000);
  for (const route of [
    "/germany/ja/",
    "/germany/ja/living/",
    "/germany/ja/living/travel/",
    "/germany/ja/events/",
    "/germany/ja/learn-german/"
  ]) {
    await openRoute(page, route);
    await expect(page.locator(".home-image-label, .life-credit")).toHaveCount(0);
    await expect(page.locator(".edition-thumb-credit, .scene-photo-credit").filter({
      hasText: /AI生成|生成AI|AIイメージ/
    })).toHaveCount(0);
  }
  const featuredPhrase = page.locator("#scene-cards .scene-card").first();
  await expect(featuredPhrase).toHaveAttribute("href", "/germany/ja/learn-german/christmas-market-phrases/");
  await expect(featuredPhrase.locator(".scene-photo img")).toHaveAttribute("src", "/assets/img/events/gluehwein-christmas-market-guide.webp");
  const photoCredit = featuredPhrase.locator(".scene-copy .scene-photo-credit");
  await expect(photoCredit).toHaveText("Wikimedia Commons / Basotxerri / CC BY-SA 4.0");
  await expect(photoCredit).toBeVisible();
  await expect(featuredPhrase.locator(".scene-photo small")).toHaveCount(0);
  await openRoute(page, "/germany/ja/living/germany-bread-guide/");
  await expect(page.locator(".article-hero-media figcaption")).toContainText("AI生成");
});

for (const route of [
  "/germany/ja/living/germany-bread-guide/",
  "/germany/ja/living/health-insurance-guide/",
  "/germany/ja/events/news/germany-january-2027-changes/",
  "/germany/ja/learn-german/appointment-phrase/"
]) {
  test(`article table cells remain readable in both themes: ${route}`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("jconnect-theme", "light");
      localStorage.setItem("jconnect_cookie_consent", "denied");
    });
    await openRoute(page, route);
    const table = ".article-body .jc-info-table";
    const firstCell = `${table} tbody tr:first-child td:first-child`;
    const detailCell = `${table} tbody tr:first-child td:nth-child(2)`;
    for (const theme of ["light", "dark"]) {
      if (theme === "dark") await activateDarkMode(page);
      await assertWcagTextContrast(page, firstCell, `${theme} table heading`);
      await assertWcagTextContrast(page, detailCell, `${theme} table detail`);
      if (page.viewportSize().width <= 640) {
        await assertWcagTextContrast(page, detailCell, `${theme} mobile table label`, "::before");
      }
    }
    await assertNoHorizontalOverflow(page);
  });
}

test("mobile Community renders the active fixtures", async ({ page }) => {
  await openDataRoute(page, "/germany/ja/community/", "/assets/data/community/posts.json");
  await assertCommunityCards(page);
  const savedOnlyButton = page.locator("#mobileSavedButton");
  await expect(savedOnlyButton).toHaveAttribute("aria-pressed", "false");
  await expect(savedOnlyButton).toHaveAttribute("aria-label", "保存済みの投稿だけを表示");
  await savedOnlyButton.focus();
  await page.keyboard.press("Enter");
  await expect(savedOnlyButton).toHaveAttribute("aria-pressed", "true");
  await expect(savedOnlyButton).toHaveAttribute("aria-label", "保存済み投稿の絞り込みを解除");
  await page.keyboard.press("Enter");
  await expect(savedOnlyButton).toHaveAttribute("aria-pressed", "false");
  await assertCommunityCards(page);
  await assertRouteReady(page);
});

test("mobile Jobs renders all active records without overflow", async ({ page }) => {
  await openDataRoute(page, "/germany/ja/jobs/", "/assets/data/jobs/jobs.json");
  await assertPublicJobs(page);
  await assertRouteReady(page);
});

test("mobile crawler-first lists remain readable without JavaScript", async ({ browser }, testInfo) => {
  const width = testInfo.project.name === "tablet-chromium" ? 768 : 360;
  const height = testInfo.project.name === "tablet-chromium" ? 1024 : 800;
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    javaScriptEnabled: false,
    locale: "ja-JP",
    viewport: { width, height },
    hasTouch: true
  });
  const page = await context.newPage();
  await stubDriveImages(page);
  try {
    await page.goto("/germany/ja/jobs/", { waitUntil: "load" });
    await expect(page.locator("#cards [data-public-snapshot-item='jobs']")).toHaveCount(activeJobs.length);
    await expect(page.locator("#cards")).not.toContainText("読み込んでいます");
    await assertNoHorizontalOverflow(page);

    await page.goto("/germany/ja/community/", { waitUntil: "load" });
    await expect(page.locator("#cards [data-public-snapshot-item='community']")).toHaveCount(activeCommunityPosts.length);
    await expect(page.locator("#cards")).not.toContainText("読み込んでいます");
    await assertNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});

test("mobile article hero frame remains a readable 16:9 crop", async ({ page }) => {
  await openRoute(page, "/germany/ja/learn-german/hospital-phrases/");
  await assertArticleHeroFrame(page, { minRatio: 1.72, maxRatio: 1.84 });
  await assertRouteReady(page);
});

test("mobile English article reader tools retain the shared Japanese article identity", async ({ page }) => {
  const ja = "/germany/ja/living/health-insurance-guide/";
  const en = ja.replace("/ja/", "/en/");
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "denied"));
  // Reader toolbar, bookmark and checklist are entirely local. Never call the live AI API.
  await page.route(/https:\/\/script\.google(?:usercontent)?\.com\//, route => route.abort());

  await openRoute(page, en);
  const toolbar = page.locator(".jcr-article-actions");
  await expect(toolbar).toHaveCount(1);
  const bookmark = toolbar.getByRole("button", { name: "Save this article", exact: true });
  await expect(bookmark).toHaveAttribute("data-jcr-bookmark", ja);
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await expect(toolbar.getByRole("link", { name: /My J-Connect/ })).toHaveAttribute("href", "/germany/en/my/");
  await bookmark.tap();
  await expect(toolbar.getByRole("button", { name: "Remove from saved articles" })).toHaveAttribute("aria-pressed", "true");
  await expect(toolbar.getByRole("button", { name: /Add(?:ed)? to checklist/ })).toHaveCount(0);
  await page.evaluate(url => localStorage.setItem("jconnectMyTasksV1", JSON.stringify([{id: "article:"+url, title:"Existing checklist record", url, due:"", done:false}])), ja);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("jconnectLivingSavedArticles")))).toEqual([ja]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("jconnectMyTasksV1")).map(({ id, url }) => ({ id, url })))).toEqual([{ id: `article:${ja}`, url: ja }]);
  await assertNoHorizontalOverflow(page);

  await page.locator(".header-category-trigger").tap();
  const menu = page.locator(".category-dropdown");
  await expect(menu.locator('a[href="/germany/en/my/"]')).toHaveCount(0);
  await expect(menu.locator('a[href="/germany/ja/my/"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Profile · sign in',exact:true}).tap();
  await expect(page.locator('.jcr-profile-menu a[href="/germany/en/my/"]')).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await openRoute(page, ja);
  await expect(toolbar).toHaveCount(1);
  const jaBookmark = toolbar.getByRole("button", { name: "記事の保存を解除する" });
  await expect(jaBookmark).toHaveAttribute("aria-pressed", "true");
  await expect(toolbar.getByRole("button", { name: /チェックリストに追加/ })).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("jconnectMyTasksV1")).map(({id,url})=>({id,url})))).toEqual([{id:`article:${ja}`,url:ja}]);
  await jaBookmark.tap();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("jconnectLivingSavedArticles")))).toEqual([]);

  await openRoute(page, en);
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await assertNoHorizontalOverflow(page);
});

test("mobile root 404 keeps every recovery destination reachable without overflow", async ({ page }) => {
  const response = await page.goto("/mobile-missing-route/", { waitUntil: "load" });
  expect(response, "missing route returned no main-document response").not.toBeNull();
  expect(response.status()).toBe(404);
  await expect(page.locator("main h1")).toHaveText("ページが見つかりません");
  await assertNoIndex(page);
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
    await expect(page.locator(`main .not-found-links a[href="${href}"]`)).toBeVisible();
  }
  await assertNoHorizontalOverflow(page);
});

test("mobile Community detail renders the requested fixture", async ({ page }) => {
  expect(fixtureCommunityPost, "an active Community detail fixture is required").toBeTruthy();
  await openRoute(page, fixtureCommunityDetailPath);
  await expect(page.locator(".public-detail-page h1")).toHaveText(fixtureCommunityPost.title);
  const galleryTrigger = page.locator("[data-lightbox-open]").first();
  if (await galleryTrigger.isVisible()) {
    await galleryTrigger.focus();
    await galleryTrigger.tap();
    const lightbox = page.locator("[data-public-lightbox]");
    await expect(lightbox).toBeVisible();
    await expect(page.locator("body")).toHaveClass(/public-lightbox-open/);
    await page.keyboard.press("Escape");
    await expect(lightbox).toBeHidden();
    await expect(galleryTrigger).toBeFocused();
  }
  await assertNoIndex(page);
  await activateDarkMode(page);
  await assertRouteReady(page);
});

test("mobile missing legacy Job detail is readable and excluded from indexing", async ({ page }) => {
  await openDataRoute(page, "/germany/ja/jobs/detail/?id=2", "/assets/data/jobs/jobs.json");
  await expect(page.locator("#jobDetail")).toContainText("求人が見つかりませんでした");
  await assertNoIndex(page);
  await activateDarkMode(page);
  await assertRouteReady(page);
});

test("mobile legal disclosure remains readable in light and dark modes", async ({ page }) => {
  await openRoute(page, "/germany/ja/impressum/");
  await expect(page.locator("main")).toContainText("J-Connect Global");
  await expect(page.locator("main")).toContainText("contact@j-connect-global.com");
  await assertRouteReady(page);
  await activateDarkMode(page);
  await assertRouteReady(page);

  await openRoute(page, "/germany/ja/privacy/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("main h1")).toHaveText("プライバシーポリシー");
  await assertRouteReady(page);
});

test("phone news offers a period filter without a collapsible panel", async ({ page }) => {
  test.skip((page.viewportSize()?.width || 360) >= 760, "phone layout only");
  await openRoute(page, "/germany/ja/events/");
  await expect(page.locator("#newsSearch")).toBeVisible();
  await expect(page.locator("#newsCategoryFilter, #newsAreaFilter, #newsTypeFilter")).toHaveCount(0);
  const period = page.locator("#newsPeriodFilter");
  await expect(period).toBeVisible();
  await period.selectOption("30");
  await page.reload();
  await expect(period).toHaveValue("30");
  await assertNoHorizontalOverflow(page);
});

test("phone living guide switches among all three catalogue layouts and filters by keyword", async ({ page }) => {
  test.skip((page.viewportSize()?.width || 360) >= 760, "phone layout only");
  await openRoute(page, "/germany/ja/living/");
  const grid = page.locator(".living-column-grid");
  await expect(grid).toHaveClass(/is-list-view/);
  await page.locator('[data-living-view="grid"]').click();
  await expect(grid).toHaveClass(/is-grid-view/);
  await page.locator('[data-living-view="compact"]').click();
  await expect(grid).toHaveClass(/is-compact-view/);
  const cards = grid.locator(":scope > [data-living-card]");
  const visibleCards = grid.locator(":scope > [data-living-card]:visible");
  const count = await cards.count();
  expect(count).toBeGreaterThan(12);
  await expect(visibleCards).toHaveCount(count);
  await expect(page.locator('[data-living-count]')).toHaveText(`${count}件中${count}件を表示しています`);
  const search = page.locator('[data-living-hub] input[name="q"]');
  await search.fill("住民登録");
  const filteredCount = await visibleCards.count();
  expect(filteredCount).toBeGreaterThan(0);
  expect(filteredCount).toBeLessThan(count);
  await expect(page.locator('[data-living-count]')).toHaveText(`${count}件中${filteredCount}件を表示しています`);
  await page.locator('[data-living-view="list"]').click();
  await expect(grid).toHaveClass(/is-list-view/);
  await expect(visibleCards).toHaveCount(filteredCount);
  await assertNoHorizontalOverflow(page);
});

test("phone Community filters wrap instead of stacking one option per line", async ({ page }) => {
  test.skip((page.viewportSize()?.width || 360) >= 760, "phone layout only");
  await openDataRoute(page, "/germany/ja/community/", "/assets/data/community/posts.json");
  const toggle = page.locator("aside.filter-bar .jc-filter-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  const chips = page.locator("#statusRail .chip-button");
  const first = await chips.nth(0).boundingBox();
  const second = await chips.nth(1).boundingBox();
  expect(Math.abs(first.y - second.y)).toBeLessThan(4);
  await assertNoHorizontalOverflow(page);
});

test("German conversation cards remain readable in light and dark on mobile", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "denied"));
  await openRoute(page, "/germany/ja/learn-german/hospital-phrases/");
  const links = page.locator('[data-learn-tools="start"] .learn-tool-card');
  await expect(links).toHaveCount(2);
  const firstLink = await links.nth(0).boundingBox();
  const secondLink = await links.nth(1).boundingBox();
  if (page.viewportSize().width < 520) expect(secondLink.y).toBeGreaterThan(firstLink.y + firstLink.height - 1);
  else expect(secondLink.x).toBeGreaterThan(firstLink.x + firstLink.width - 1);
  await assertWcagTextContrast(page, ".learn-tool-card__detail", "light practice link detail");
  const dialogue = page.locator(".learn-dialogue").first();
  await dialogue.evaluate(element => window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - 120, behavior: "instant" }));
  await expect(dialogue.locator("[data-learn-translation]").first()).toBeVisible();
  const speed = dialogue.getByRole('slider', { name: '再生速度' });
  await expect(speed).toBeVisible();
  await speed.evaluate(el => { el.value = '0.7'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('.learn-playback-settings input[type="range"]')).toHaveValue('0.7');
  const other = await dialogue.locator('[data-character="other"]').boundingBox();
  const own = await dialogue.locator('[data-character="own"]').boundingBox();
  const script = await dialogue.locator('.learn-dialogue-script').boundingBox();
  expect(own.x).toBeGreaterThan(other.x + 80);
  expect(Math.abs(own.y - other.y)).toBeLessThan(3);
  if (page.viewportSize().width >= 768) {
    expect(other.x + other.width).toBeLessThan(script.x);
    expect(script.x + script.width).toBeLessThan(own.x);
  } else {
    expect(other.y + other.height).toBeLessThan(script.y);
  }
  await expect.poll(() => dialogue.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  await assertNoHorizontalOverflow(page);
  await assertWcagTextContrast(page, ".learn-dialogue-german", "light German conversation");
  await assertWcagTextContrast(page, ".learn-dialogue-japanese", "light Japanese conversation");
  await dialogue.getByRole("button", { name: "日本語を隠す" }).click();
  await expect(dialogue.locator("[data-learn-translation]").first()).toBeHidden();
  await dialogue.getByRole("button", { name: "日本語を表示" }).click();
  await activateDarkMode(page);
  await assertWcagTextContrast(page, ".learn-tool-card__detail", "dark practice link detail");
  await assertWcagTextContrast(page, ".learn-dialogue-german", "dark German conversation");
  await assertWcagTextContrast(page, ".learn-playback-speed", "dark playback speed");
  await assertWcagTextContrast(page, ".learn-dialogue-japanese", "dark Japanese conversation");
  await assertNoHorizontalOverflow(page);
  await assertRouteReady(page);
});

test('German conversation library has both responsive views', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await openRoute(page, '/germany/ja/learn-german/conversations/');
  const library = page.locator('[data-conversation-library]');
  await expect(library).toHaveAttribute('data-view', 'gallery');
  await assertNoHorizontalOverflow(page);
  const card = library.locator('[data-conversation-id]').first();
  await card.getByRole('button', { name: '会話を開く' }).click();
  await expect(library).toHaveAttribute('data-view', 'player');
  const dialogue = library.locator('[data-learn-dialogue]');
  await expect(dialogue).toBeVisible();
  await expect(dialogue.locator('[data-character]')).toHaveCount(2);
  await expect(dialogue.getByRole('tab')).toHaveCount(3);
  await dialogue.getByRole('tab').nth(2).click();
  await expect(dialogue.getByRole('tab').nth(2)).toHaveAttribute('aria-selected', 'true');
  await assertNoHorizontalOverflow(page);
  await dialogue.getByRole('button', { name: '日本語を隠す' }).click();
  await expect(dialogue.locator('[data-learn-translation]').first()).toBeHidden();
  await library.getByRole('button', { name: 'カード一覧に戻る' }).click();
  await expect(library).toHaveAttribute('data-view', 'gallery');
  await assertNoHorizontalOverflow(page);
});

test('ordinary guides hide page-wide German speed controls on mobile in both languages', async ({ page }) => {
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

test('illustrated guide keeps TOC outside the body on mobile in both languages', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "denied"));
  for (const locale of ['ja', 'en']) {
    
    await openRoute(page, `/germany/${locale}/living/germany-bread-guide/`);
    const main = page.locator('.illustrated-guide');
    const body = main.locator('.article-body');
    const desktopToc = main.locator('.article-sidebar .article-sidebar-toc');
    const mobileToc = main.locator('.article-mobile-toc');
    await expect(main.locator('.reader-contents')).toHaveCount(0);
    await expect(desktopToc.locator('.reader-toc-chapters > li > a')).toHaveCount(8);
    await expect(mobileToc.locator('a')).toHaveCount(8);
    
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

test('language article opening stays compact in both editions on mobile', async ({ page }) => {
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
