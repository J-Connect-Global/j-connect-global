import { expect, test } from "@playwright/test";
import { openRoute } from "./support.mjs";

test("A delayed article diagram keeps the last TOC heading in place", async ({ page }) => {
  const diagramPath = "/assets/images/learn-german/appointment-reply-next-step-20261231.svg";
  let releaseDiagram;
  const allowDiagram = new Promise(resolve => { releaseDiagram = resolve; });
  await page.route("**" + diagramPath, async route => {
    await allowDiagram;
    await route.continue();
  });
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "denied"));

  try {
    await openRoute(page, "/germany/ja/learn-german/appointment-phrase/");
    const diagram = page.locator(`img[src="${diagramPath}"]`);
    const reservedHeight = await diagram.evaluate(image => image.getBoundingClientRect().height);
    expect(reservedHeight).toBeGreaterThan(0);

    const lastLink = page.locator('.article-sidebar-toc a[href^="#"]').last();
    const lastHeading = page.locator(await lastLink.getAttribute("href"));
    await lastHeading.evaluate(heading => heading.scrollIntoView({ block: "start" }));
    await expect(lastLink).toHaveAttribute("aria-current", "location");

    releaseDiagram();
    await expect.poll(() => diagram.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    const loadedHeight = await diagram.evaluate(image => image.getBoundingClientRect().height);
    expect(loadedHeight).toBeCloseTo(reservedHeight, 0);
    await expect(lastLink).toHaveAttribute("aria-current", "location");
  } finally {
    releaseDiagram();
  }
});
