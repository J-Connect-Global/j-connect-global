import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow, openRoute } from "./support.mjs";

test("bread guide keeps photos and their attribution plus the explanatory diagram together on small screens", async ({ page }) => {
  await openRoute(page, "/germany/ja/living/germany-bread-guide/");
  await expect(page.getByRole("heading", { name: "ドイツのパン図鑑｜定番12タイプの味・見分け方・楽しみ方", exact: true })).toBeVisible();
  const cards = page.locator(".bread-profile-card");
  await expect(cards).toHaveCount(12);
  const figures = page.locator(".article-content-shell figure");
  await expect(figures).toHaveCount(19);
  const diagramSrc = "/assets/images/living/germany-bread-guide-bread-name-attributes.svg";
  const diagramFigure = figures.filter({ has: page.locator(`img[src="${diagramSrc}"]`) });
  await expect(diagramFigure).toHaveCount(1);
  await expect(figures.filter({ hasNot: page.locator(`img[src="${diagramSrc}"]`) })).toHaveCount(18);
  await expect(diagramFigure.locator("img")).toHaveAttribute("alt", /独立した3つの特徴/);
  await expect(diagramFigure.locator(".article-photo-credit, .article-editorial-photo-credit")).toHaveCount(0);
  await expect(figures.locator(".article-photo-credit")).toHaveCount(16);
  await expect(figures.locator(".article-editorial-photo-credit")).toHaveCount(1);
  for (const figure of await figures.all()) {
    const photo = figure.locator("img");
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
    const illustration = await figure.locator(".article-hero-image").count() > 0;
    const editorial = await figure.locator(".article-editorial-photo-credit").count() > 0;
    const explanatory = (await photo.getAttribute("src")) === diagramSrc;
    const credit = figure.locator(illustration || explanatory ? "figcaption" : editorial ? "figcaption .article-editorial-photo-credit" : "figcaption .article-photo-credit");
    await expect(credit).toBeVisible();
    if (illustration) {
      await expect(credit).toContainText("AI生成の編集イメージ");
    } else if (explanatory) {
      await expect(credit).toContainText("図は配合比を表すものではありません");
      await expect(credit).toContainText("J-Connect編集部作成");
    } else if (editorial) {
      await expect(credit).toHaveText("J-Connect編集部撮影");
      await expect(credit).toHaveCSS("font-weight", "800");
    } else {
      await expect(credit.getByRole("link", { name: "Wikimedia Commons", exact: true })).toHaveAttribute("href", /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      await expect(credit.getByRole("link").last()).toHaveAttribute("href", /^https:\/\/creativecommons\.org\//);
    }
    const media = figure.locator(".article-hero-frame, picture, img").first();
    const imageBox = await media.boundingBox();
    const creditBox = await credit.boundingBox();
    expect(creditBox.y).toBeGreaterThanOrEqual(imageBox.y + imageBox.height - 1);
  }
  await assertNoHorizontalOverflow(page);
});
