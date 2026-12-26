import { expect, test } from "@playwright/test";
import {
  assertNoHorizontalOverflow,
  assertNoRuntimeDiagnostics,
  installRuntimeDiagnostics,
  openRoute
} from "./support.mjs";

const representativeRoutes = [
  "aachen-day-trip",
  "bremen-weekend-trip",
  "cologne-city-guide",
  "duesseldorf-family-trip",
  "paris-weekend-trip"
];

const routeMedia = (slug, viewportWidth) => {
  const usesMobileSource = viewportWidth <= 600;
  const usesTabletSource = viewportWidth <= 960;
  return {
    locatorSrc: `/assets/images/living/${slug}-guide-map-v2.webp`,
    expectedSource: usesMobileSource
      ? `${slug}-guide-map-v2-480w.webp`
      : usesTabletSource
        ? `${slug}-guide-map-v2-768w.webp`
        : `${slug}-guide-map-v2.webp`,
    width: usesMobileSource ? 480 : usesTabletSource ? 768 : 1440,
    height: usesMobileSource ? 320 : usesTabletSource ? 512 : 960
  };
};

test.beforeEach(async ({ page }) => {
  installRuntimeDiagnostics(page);
});

test.afterEach(async ({ page }) => {
  await assertNoRuntimeDiagnostics(page);
});

for (const slug of representativeRoutes) {
  test(`${slug} selects the responsive route overview without overflow`, async ({ page }) => {
    await openRoute(page, `/germany/ja/living/${slug}/`);
    await expect(page.locator(".article-sidebar")).toBeHidden();
    await expect(page.locator(".article-mobile-toc")).toBeVisible();

    if (slug === "cologne-city-guide") {
      const maps = page.getByRole("tablist", { name: "地図の表示切替", exact: true });
      const google = maps.getByRole("tab", { name: "Google マップ", exact: true });
      const illustrated = maps.getByRole("tab", { name: "イラストマップ", exact: true });
      await expect(google).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("combobox", { name: "地図で見る地点" }).locator("option")).toHaveCount(7);
      await expect(page.locator(".guide-map iframe")).toHaveCount(0);
      await illustrated.click();
      await expect(illustrated).toHaveAttribute("aria-selected", "true");
      await expect(page.locator(".guide-map iframe")).toHaveCount(0);
    }

    const media = routeMedia(slug, page.viewportSize()?.width || 360);
    const routeImage = page.locator(`img[src="${media.locatorSrc}"]`);
    await routeImage.scrollIntoViewIfNeeded();
    await expect(routeImage).toBeVisible();
    await expect.poll(() => routeImage.evaluate((image) => image.currentSrc)).toContain(
      media.expectedSource
    );
    await expect.poll(() => routeImage.evaluate((image) => image.naturalWidth)).toBe(media.width);
    await expect.poll(() => routeImage.evaluate((image) => image.naturalHeight)).toBe(media.height);

    {
      const list = page.locator(".official-source-section ul").first();
      await list.scrollIntoViewIfNeeded();
      const paddingInlineStart = await list.evaluate((element) => (
        Number.parseFloat(getComputedStyle(element).paddingInlineStart)
      ));
      expect(paddingInlineStart).toBeGreaterThanOrEqual(20);
    }

    const related = page.locator(".reader-related-footer .reader-footer-card:visible");
    await related.first().scrollIntoViewIfNeeded();
    await expect(related.first()).toHaveAttribute("href", /^\/germany\/ja\//);
    await assertNoHorizontalOverflow(page);
  });
}
