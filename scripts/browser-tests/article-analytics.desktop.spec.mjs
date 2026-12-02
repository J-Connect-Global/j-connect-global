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
