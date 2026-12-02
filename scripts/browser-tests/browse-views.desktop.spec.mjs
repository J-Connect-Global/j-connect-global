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
