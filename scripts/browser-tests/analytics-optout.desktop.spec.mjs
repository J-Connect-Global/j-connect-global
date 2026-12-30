import { expect, test } from "@playwright/test";

const gaScript = 'script[data-jconnect-ga4="true"]';
const articleScript = 'script[src="/assets/js/article-analytics.js"]';
const key = "jconnect_analytics_optout";

test.beforeEach(async ({ page }) => {
  await page.route("https://www.googletagmanager.com/**", route => route.fulfill({
    status: 200, contentType: "application/javascript", body: ""
  }));
  await page.route("https://*.google-analytics.com/**", route => route.abort());
});

async function expectExcluded(page) {
  await expect(page.locator(gaScript)).toHaveCount(0);
  await expect(page.locator(articleScript)).toHaveCount(0);
  expect(await page.evaluate(() => window["ga-disable-G-BSKBFKQY19"])).toBe(true);
  expect(await page.evaluate(() => (window.dataLayer || []).some(x => x[0] === "config" || x[0] === "event"))).toBe(false);
}

test("browser opt-out persists across JA and EN and can be reversed", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "accepted"));
  await page.goto("/germany/ja/?jc_analytics=off&probe=keep#anchor");
  expect(new URL(page.url()).search).toBe("?probe=keep");
  expect(new URL(page.url()).hash).toBe("#anchor");
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe("true");
  await expectExcluded(page);
  await page.reload();
  await expectExcluded(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/germany/en/living/");
  await expectExcluded(page);
  await page.goto("/germany/en/living/?jc_analytics=on");
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
  expect(new URL(page.url()).search).toBe("");
  await expect(page.locator(gaScript)).toHaveCount(1);
});

test("opt-out does not grant consent and a normal browser is unaffected", async ({ page }) => {
  await page.goto("/germany/ja/?jc_analytics=off");
  await page.locator("#cookie-accept").click();
  await expectExcluded(page);
  await page.evaluate(() => {
    localStorage.removeItem("jconnect_cookie_consent");
    localStorage.removeItem("ng_cookie_consent");
  });
  await page.goto("/germany/ja/?jc_analytics=on");
  await expect(page.locator("#cookie-banner")).toBeVisible();
  await expect(page.locator(gaScript)).toHaveCount(0);
  await page.locator("#cookie-accept").click();
  await expect(page.locator(gaScript)).toHaveCount(1);
});

test("legacy exclusion repairs either missing copy without changing consent", async ({ page, context }) => {
  await page.goto("/germany/ja/?jc_analytics=off");
  await page.locator("#cookie-accept").click();
  await context.clearCookies();
  await page.reload();
  await expectExcluded(page);
  expect((await context.cookies()).some(c => c.name === key && c.value === "true")).toBe(true);
  await page.evaluate(k => localStorage.removeItem(k), key);
  await page.goto("/germany/en/living/");
  await expectExcluded(page);
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe("true");
  await page.goto("/germany/ja/?jc_analytics=on");
  await page.reload();
  await expect(page.locator(gaScript)).toHaveCount(1);
});

test("opt-out stops a previously active tab", async ({ page, context }) => {
  await page.goto("/germany/ja/");
  await page.locator("#cookie-accept").click();
  await expect(page.locator(gaScript)).toHaveCount(1);
  const other = await context.newPage();
  await other.goto("/germany/ja/?jc_analytics=off");
  await expectExcluded(other);
  await expect.poll(() => page.evaluate(() =>
    window["ga-disable-G-BSKBFKQY19"] === true && window.JCONNECT_GA_LOADED === false
  )).toBe(true);
  await page.reload();
  await expectExcluded(page);
});
