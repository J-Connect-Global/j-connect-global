import { expect, test } from "@playwright/test";
import {
  activateDarkMode,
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

const routeMedia = (slug) => ({
  src: `/assets/images/living/${slug}-guide-map-v2.webp`,
  expectedSource: `${slug}-guide-map-v2.webp`,
  width: 1440,
  height: 960
});

test.beforeEach(async ({ page }) => {
  installRuntimeDiagnostics(page);
});

test.afterEach(async ({ page }) => {
  await assertNoRuntimeDiagnostics(page);
});

for (const slug of representativeRoutes) {
  test(`${slug} keeps its desktop route overview and utility lists readable`, async ({ page }) => {
    await openRoute(page, `/germany/ja/living/${slug}/`);
    await expect(page.locator(".article-sidebar")).toBeVisible();
    await expect(page.locator(".article-mobile-toc")).toBeHidden();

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

    const media = routeMedia(slug);
    const routeImage = page.locator(`img[src="${media.src}"]`);
    await routeImage.scrollIntoViewIfNeeded();
    await expect(routeImage).toBeVisible();
    await expect.poll(() => routeImage.evaluate((image) => image.currentSrc)).toContain(
      media.expectedSource
    );
    await expect.poll(() => routeImage.evaluate((image) => image.naturalWidth)).toBeGreaterThanOrEqual(800);
    await expect(routeImage).toHaveAttribute("width", String(media.width));
    await expect(routeImage).toHaveAttribute("height", String(media.height));

    {
      const list = page.locator(".official-source-section ul").first();
      await list.scrollIntoViewIfNeeded();
      const indentation = await list.evaluate((element) => {
        const firstItem = element.querySelector("li");
        return {
          paddingInlineStart: Number.parseFloat(getComputedStyle(element).paddingInlineStart),
          firstItemOffset: firstItem
            ? firstItem.getBoundingClientRect().left - element.getBoundingClientRect().left
            : 0
        };
      });
      expect(indentation.paddingInlineStart).toBeGreaterThanOrEqual(20);
      expect(indentation.firstItemOffset).toBeGreaterThanOrEqual(0);
    }

    if (slug === representativeRoutes[0]) {
      await activateDarkMode(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    }
    const related = page.locator(".reader-related-footer .reader-footer-card:visible");
    await related.first().scrollIntoViewIfNeeded();
    await expect(related.first()).toHaveAttribute("href", /^\/germany\/ja\//);
    await assertNoHorizontalOverflow(page);
  });
}
