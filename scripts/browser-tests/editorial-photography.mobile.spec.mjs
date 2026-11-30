import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow, openRoute } from "./support.mjs";

test("editorial photography displays credited responsive galleries", async ({ page }) => {
  await openRoute(page, "/germany/ja/living/berlin-weekend-trip/");
  const gallery = page.locator(".article-editorial-photo-gallery").first();
  await expect(gallery).toBeVisible();
  const columns = await gallery.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(page.viewportSize().width <= 600 ? 1 : 2);
  const photos = gallery.locator("figure.article-editorial-photo");
  expect(await photos.count()).toBeGreaterThanOrEqual(2);
  for (const photo of await photos.all()) {
    const image = photo.locator("img");
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
    await expect(photo.locator("figcaption .article-editorial-photo-credit")).toHaveText("J-Connect編集部撮影");
  }
  await assertNoHorizontalOverflow(page);
});
