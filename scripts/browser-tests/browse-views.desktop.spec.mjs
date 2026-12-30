import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow, openRoute } from "./support.mjs";

const travel = "/germany/ja/living/travel/";

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`travel displays every matching destination and supports three views at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openRoute(page, travel);
    const cards = page.locator("[data-destination]");
    const visible = page.locator("[data-destination]:visible");
    const count = await cards.count();
    expect(count).toBeGreaterThan(20);
    await expect(page.locator('#destination-results')).toHaveClass(/is-list-view/);
    await expect(visible).toHaveCount(count);
    await expect(page.locator("[data-destination-more], #travel-guides")).toHaveCount(0);

    const region = page.locator('select[name="region"]');
    for (const value of ["germany", "europe", "outside-europe"]) {
      await region.selectOption(value);
      const expected = await cards.evaluateAll((elements, selected) =>
        elements.filter(element => element.dataset.region.split(" ").includes(selected)).length, value);
      expect(expected).toBeGreaterThan(0);
      await expect(visible).toHaveCount(expected);
      await expect(page.locator("[data-destination-count]")).toHaveText(`${expected}件`);
    }

    const grid = page.locator("#destination-results");
    await page.locator('[data-view-mode="list"]').click();
    await expect(grid).toHaveClass(/is-list-view/);
    await expect(visible.first().locator("img")).toBeVisible();

    await page.locator('[data-view-mode="compact"]').click();
    await expect(grid).toHaveClass(/is-compact-view/);
    await expect(visible.first().locator("img")).toBeHidden();
    await page.reload();
    await expect(region).toHaveValue("outside-europe");
    await expect(page.locator('[data-view-mode="compact"]')).toHaveAttribute("aria-pressed", "true");

    await region.selectOption("");
    await page.locator('[data-view-mode="grid"]').click();
    await expect(visible).toHaveCount(count);
    await expect(visible.first().locator("img")).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });
}

test("all travel entry pages use a photo hero, instant region selection and shared list controls", async ({ page }) => {
  for (const slug of ["area", "weekend", "family", "relax"]) {
    await openRoute(page, `${travel}${slug}/`);
    await expect(page.locator(".travel-entry-hero img")).toBeVisible();
    await expect.poll(() => page.locator(".travel-entry-hero img").evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByText("先に決める3つの条件", { exact: true })).toHaveCount(0);
    await expect(page.locator("[data-view-mode]")).toHaveCount(3);
    await expect(page.locator('[name="region"]')).toBeVisible();
  }
});

test("Home plays the brand film in place at medium volume and stops when closed", async ({ page }) => {
  await openRoute(page, '/germany/ja/');
  const url = page.url();
  const trigger = page.getByRole('link', { name: /公式ブランドムービー.*40秒/ });
  await trigger.click();
  const dialog = page.locator('#home-brand-film-dialog');
  await expect(dialog).toBeVisible();
  expect(page.url()).toBe(url);
  const video = dialog.locator('video');
  expect(await video.evaluate(v => v.volume)).toBe(0.5);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await video.evaluate(v => v.paused)).toBe(true);
  await expect(trigger).toBeFocused();
});

test("Christmas follows the Home film controls and only appears with the shared final assets", async ({ page }) => {
  const files = ["../../assets/video/jc004-christmas-in-germany-720p.mp4", "../../assets/img/brand/jc004-christmas-in-germany-poster.webp"];
  const available = files.every(file => existsSync(new URL(file, import.meta.url)));
  const { seasonal } = JSON.parse(readFileSync(new URL("../../content/registry/home-features.json", import.meta.url), "utf8"));
  const selector = '[data-video-dialog="jc004-christmas-film-dialog"]';
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const route of ['/germany/ja/', '/germany/ja/events/cologne-christmas-markets-2026-guide/', '/germany/ja/learn-german/christmas-new-year-greetings/']) {
      await openRoute(page, route);
      const trigger = page.locator(selector);
      const home = route === '/germany/ja/';
      if (home) {
        const banner = page.locator('.home-seasonal a.home-banner');
        await expect(banner).toHaveAttribute('href', '/germany/ja/events/' + seasonal.slug + '/');
        await expect(banner.locator('strong')).toHaveText(seasonal.headline);
      }
      const showFilm = available && (!home || /christmas|advent/.test(seasonal.slug));
      await expect(trigger).toHaveCount(showFilm ? 1 : 0);
      if (!showFilm) continue;
      const url = page.url();
      await trigger.click();
      const dialog = page.locator('#jc004-christmas-film-dialog');
      const video = dialog.locator('video');
      await expect(dialog).toBeVisible();
      expect(page.url()).toBe(url);
      expect(await video.evaluate(v => v.volume)).toBe(0.5);
      expect(await video.evaluate(v => v.muted)).toBe(false);
      await expect.poll(() => video.evaluate(v => Math.round(v.duration))).toBe(40);
      await expect.poll(() => video.evaluate(v => v.currentTime)).toBeGreaterThan(0);
      await expect(dialog.getByText('40秒 · AI生成映像')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      expect(await video.evaluate(v => v.paused)).toBe(true);
      await expect(trigger).toBeFocused();
      await assertNoHorizontalOverflow(page);
    }
  }
  await openRoute(page, '/germany/ja/living/anmeldung-guide/');
  await expect(page.locator(selector)).toHaveCount(0);
});

test("travel articles highlight Living and Trips and retain original URLs", async ({ page }) => {
  await openRoute(page, '/germany/ja/living/');
  await expect(page.locator('.header-subnav a[aria-current]')).toHaveText('すべて');
  await expect(page.locator('[data-living-card][data-category="観光"]:visible').first()).toBeVisible();
  await expect(page.locator('[data-living-card]:not([data-category="観光"]):visible').first()).toBeVisible();
  await expect(page.locator('[data-living-results]')).toHaveClass(/is-list-view/);
  await openRoute(page, '/germany/ja/living/travel/');
  await expect(page.locator('.category-browse-sidebar')).toBeVisible();
  await expect(page.locator('[data-destination] a[href$="/namibia-travel-guide/"]')).toHaveCount(1);
  await openRoute(page, '/germany/ja/living/namibia-travel-guide/');
  await expect(page.locator('.header-nav a[aria-current]')).toHaveAccessibleName('暮らし');
  await expect(page.locator('.header-subnav a[aria-current]')).toHaveText('観光・イベント');
  await expect(page.locator('a.article-back-link')).toHaveAttribute('href', '/germany/ja/living/travel/');
  await openRoute(page, '/germany/ja/events/');
  await expect(page.locator('#eventArticleGrid')).toHaveClass(/is-list-view/);
  await openRoute(page, '/germany/ja/learn-german/');
  await expect(page.locator('#learningArticleGrid')).toHaveClass(/is-list-view/);
});

test("photo-free mode remains available for other article collections", async ({ page }) => {
  await openRoute(page, "/germany/ja/living/");
  await page.locator('[data-living-view="compact"]').click();
  await expect(page.locator("[data-living-results]")).toHaveClass(/is-compact-view/);
  await expect(page.locator("[data-living-card]:visible").first().locator("img")).toBeHidden();

  await openRoute(page, "/germany/ja/learn-german/");
  const toggle = page.locator('[data-view-target="learningArticleGrid"] [data-view-mode="compact"]');
  await toggle.click();
  await expect(page.locator("#learningArticleGrid")).toHaveClass(/is-compact-view/);
  await expect(page.locator("#learningArticleGrid a:visible").first().locator("img")).toBeHidden();

  await openRoute(page, "/germany/ja/search/?q=住民登録");
  await page.locator('[data-search-view-toggle] [data-view-mode="compact"]').click();
  await expect(page.locator(".search-result-list")).toHaveClass(/is-compact-view/);
  await expect(page.locator(".search-result-image:visible")).toHaveCount(0);
});
