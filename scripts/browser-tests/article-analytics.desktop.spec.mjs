import { expect, test } from "@playwright/test";

const articlePath = "/germany/ja/living/anmeldung-guide/";
const analyticsScript = "/assets/js/article-analytics.js";

async function events(page, name) {
  return page.evaluate(eventName => (window.dataLayer || [])
    .filter(entry => entry[0] === "event" && entry[1] === eventName)
    .map(entry => entry[2]), name);
}

test.beforeEach(async ({ page }) => {
  // Exercise the real consent loader and event queue without sending test traffic.
  await page.route("https://www.googletagmanager.com/**", route => route.fulfill({
    status: 200, contentType: "application/javascript", body: ""
  }));
  await page.route("https://*.google-analytics.com/**", route => route.abort());
});

test("article analytics stays off until consent and after rejection", async ({ page }) => {
  await page.goto(articlePath);
  await expect(page.getByRole("dialog", { name: "Cookie設定" })).toBeVisible();
  await expect(page.locator(`script[src="${analyticsScript}"]`)).toHaveCount(0);
  await page.getByRole("button", { name: "拒否する" }).click();
  await expect(page.locator(`script[src="${analyticsScript}"]`)).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await events(page, "jc_article_view")).toEqual([]);
  expect(await events(page, "jc_article_read_90")).toEqual([]);
});

test("article view and 90 percent body reach are recorded once after consent", async ({ page }) => {
  await page.goto(articlePath + "?test_query=do-not-collect");
  await page.getByRole("button", { name: "同意する" }).click();
  await expect.poll(() => events(page, "jc_article_view")).toHaveLength(1);
  expect((await events(page, "jc_article_view"))[0]).toMatchObject({
    article_path: articlePath,
    page_location: new URL(articlePath, page.url()).href,
    page_referrer: ""
  });
  expect(await events(page, "jc_article_read_90")).toEqual([]);
  await page.evaluate(() => {
    const body = document.querySelector("main .article-body");
    const rect = body.getBoundingClientRect();
    window.scrollTo(0, scrollY + rect.top + 0.93 * rect.height - innerHeight / 2);
  });
  await expect.poll(() => events(page, "jc_article_read_90")).toHaveLength(1);
  await page.evaluate(() => window.scrollBy(0, 100));
  expect(await events(page, "jc_article_read_90")).toHaveLength(1);
});

test("visible photo cards are counted once and clicks do not include search text", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "accepted"));
  await page.goto("/germany/ja/search/?q=Anmeldung");
  const card = page.locator("main a.search-result-card:has(img.search-result-image)").first();
  await expect(card).toBeVisible();
  const image = card.locator("img.search-result-image");
  await image.scrollIntoViewIfNeeded();
  const target = new URL(await card.getAttribute("href"), page.url()).pathname;
  await expect.poll(async () => (await events(page, "jc_article_card_impression"))
    .filter(event => event.article_path === target && event.card_placement === "site_search").length).toBe(1);
  const before = (await events(page, "jc_article_card_impression")).find(event => event.article_path === target);
  expect(before.page_location).toBe(new URL("/germany/ja/search/", page.url()).href);
  expect(before.thumbnail_path).toMatch(/^\/assets\/(?:img|images)\//);
  await card.evaluate(link => link.addEventListener("click", e => e.preventDefault()));
  await card.click();
  await card.click();
  await expect.poll(async () => (await events(page, "jc_article_card_click"))
    .filter(event => event.article_path === target).length).toBe(1);
  expect((await events(page, "jc_article_card_click")).find(event => event.article_path === target))
    .toMatchObject({ article_path: target, thumbnail_path: before.thumbnail_path, card_placement: "site_search" });
});

for (const lang of ['ja', 'en']) {
  for (const section of ['living','events']) {
    test(`Consented ${section} card CTR separates compact headings and images (${lang})`, async ({page}) => {
      await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'accepted'));
      const route = '/germany/' + lang + '/' + section + '/';
      await page.goto(route + '?probe=private-test');
      const card = page.locator(section === 'living' ? '[data-living-card]' : '#newsGrid [data-news-card]').first();
      const link = card.locator('a').first();
      const article_path = await link.evaluate(a => a.pathname);
      await link.evaluate(a => a.addEventListener('click', e => e.preventDefault()));
      const matching = async (action, where) => (await events(page, 'jc_article_card_' + action))
        .filter(row => row.article_path === article_path && row.card_placement === where);
      await card.scrollIntoViewIfNeeded();
      await expect.poll(() => matching('impression','category_list')).toHaveLength(1);
      await card.locator('button[data-jcr-bookmark]').click();
      expect(await events(page, 'jc_article_card_click')).toHaveLength(0);
      await link.click();
      await link.click();
      expect(await matching('click','category_list')).toHaveLength(1);
      await page.locator('.news-list-toolbar [data-living-view="compact"], .news-list-toolbar [data-view-mode="compact"]').click();
      await expect.poll(() => matching('impression','compact_list')).toHaveLength(1);
      await link.click();
      const clicks = await matching('click','compact_list');
      expect(clicks).toHaveLength(1);
      expect(clicks[0]).not.toHaveProperty('thumbnail_path');
      expect(clicks[0].page_location).toBe(new URL(route,page.url()).href);
      expect(await page.evaluate(() => JSON.stringify(window.dataLayer))).not.toContain('private-test');
    });
  }
}

test('English cards and related links respect consent and identify their position', async ({page}) => {
  await page.goto('/germany/en/living/');
  await page.locator('#cookie-decline').click();
  await expect(page.locator('script[data-jconnect-ga4]')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('jconnect_cookie_consent','accepted'));
  await page.goto('/germany/en/events/news/wohngeld-reform-2027/');
  await expect.poll(() => events(page,'jc_article_view')).toHaveLength(1);
  await page.setViewportSize({width:390,height:844});
  const related = page.locator('.reader-related-footer [data-reader-card]').first();
  await expect(related).toHaveAttribute('href','/germany/en/living/wohngeld-antrag-germany-2026/');
  await related.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await events(page,'jc_article_card_impression')).some(row =>
    row.card_placement === 'related_footer' && row.article_path === '/germany/en/living/wohngeld-antrag-germany-2026/')).toBe(true);
  await page.goto('/germany/en/my/');
  await expect(page.locator('script[data-jconnect-ga4]')).toHaveCount(0);
});
