import fs from "node:fs";
import { test, expect } from "@playwright/test";
import { assertNoHorizontalOverflow, openRoute, installRuntimeDiagnostics, assertNoRuntimeDiagnostics } from "./support.mjs";

// The same test is matched by desktop, mobile and tablet projects. In full
// mode exercise the harness on a stable existing bilingual article.
const plan = process.env.JCONNECT_CI_ARTICLE_PLAN
  ? JSON.parse(fs.readFileSync(process.env.JCONNECT_CI_ARTICLE_PLAN, "utf8"))
  : { routes: [
      { url: "/germany/ja/events/cologne-christmas-markets-2026-guide/", article: true },
      { url: "/germany/en/events/cologne-christmas-markets-2026-guide/", article: true }
    ], assets: [] };
if (!Array.isArray(plan.routes) || !plan.routes.length || !Array.isArray(plan.assets)) throw new Error("empty or invalid article scope");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window.top === window && /^https?:$/.test(location.protocol)) {
      localStorage.setItem("jconnect_cookie_consent", "denied");
    }
  });
  installRuntimeDiagnostics(page);
});
test.afterEach(async ({ page }) => { await assertNoRuntimeDiagnostics(page); });

for (const { url, article } of plan.routes) {
  test("affected route renders " + url, async ({ page }) => {
    test.setTimeout(90000);
    await openRoute(page, url);
    await expect(page.locator("main")).toBeVisible();
    if (article) {
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator(".article-body")).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://j-connect-global.com" + url);
      const images = page.locator('.article-body img[src^="/assets/"], img.article-hero-image[src^="/assets/"]');
      for (const image of await images.all()) {
        if (!await image.isVisible()) continue;
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      }
    }
    await assertNoHorizontalOverflow(page);
  });
}
if (plan.assets.length) {
  test("all changed local raster files decode at their original URL", async ({ page }) => {
    test.setTimeout(90000);
    await openRoute(page, plan.routes[0].url);
    for (const asset of plan.assets) {
      const result = await page.evaluate(async src => {
        const image = new Image();
        image.src = "/" + src;
        await image.decode();
        return { width: image.naturalWidth, height: image.naturalHeight };
      }, asset);
      expect(result.width, asset).toBeGreaterThan(0);
      expect(result.height, asset).toBeGreaterThan(0);
    }
  });
}
