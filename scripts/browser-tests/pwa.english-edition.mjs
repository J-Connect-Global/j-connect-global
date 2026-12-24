import { test, expect } from "@playwright/test";

const locales = [
  ["ja", "アプリのダウンロード", "スマホアプリ版をダウンロード", "デスクトップ版をダウンロード", "J-Connectをスマホに", "オフラインです"],
  ["en", "Download J-Connect", "Download mobile app", "Download desktop app", "Take J-Connect with you", "You're offline"]
];

for (const [locale, title, mobile, desktop, myTitle, offlineTitle] of locales) {
  test(`${locale}: installable portal and safe offline fallback`, async ({ page, context, request }) => {
    const base = `/germany/${locale}/`;
    await page.goto(base);
    const install = page.getByRole("region", { name: title });
    await expect(install).toBeVisible();
    await expect(page.locator(".home-intro-copy, .jc-pwa-install")).toHaveCount(0);
    await expect(page.locator(".home-intro h1")).toHaveText("J-Connect Germany");
    await expect(install.locator("summary")).toHaveText([mobile, desktop]);
    const film = page.locator(".home-intro .home-brand-film");
    await expect(film).toBeVisible();
    const headerBox = await page.locator(".home-intro").boundingBox();
    const viewport = page.viewportSize();
    expect(headerBox.height).toBeLessThan(viewport.width >= 900 ? 80 : 155);
    if (viewport.width >= 900) {
      const filmBox = await film.boundingBox();
      const buttons = await install.boundingBox();
      expect(buttons.x + buttons.width).toBeLessThanOrEqual(filmBox.x + 1);
      expect(Math.abs(buttons.y - filmBox.y)).toBeLessThan(3);
    }
    const manifestLink = page.locator('link[rel="manifest"]');
    await expect(manifestLink).toHaveAttribute("href", base + "app.webmanifest");
    const response = await request.get(base + "app.webmanifest");
    expect(response.ok()).toBeTruthy();
    const manifest = await response.json();
    expect(manifest).toMatchObject({
      id: "/germany/", start_url: base, scope: "/germany/", display: "standalone", lang: locale
    });
    for (const icon of manifest.icons) {
      expect((await request.get(icon.src)).ok()).toBeTruthy();
    }
    for (const shortcut of manifest.shortcuts) {
      expect(shortcut.url.startsWith(base)).toBeTruthy();
      expect((await request.get(shortcut.url)).ok()).toBeTruthy();
    }
    await expect.poll(() => page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      return registrations.some(r => r.scope.endsWith("/germany/") && r.active?.state === "activated");
    })).toBe(true);
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain("/germany/app-worker.js");
    const cdp = await context.newCDPSession(page);
    const info = await cdp.send("Page.getAppManifest");
    expect(info.errors.filter(error => error.critical)).toEqual([]);
    const eligibility = await cdp.send("Page.getInstallabilityErrors");
    expect(eligibility.installabilityErrors).toEqual([]);

    // Installation UI remains in the existing responsive content area.
    const box = await install.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual((await page.viewportSize()).width + 1);
    // The browser may offer its native installation prompt. Simulate the
    // normal manual guidance path on browsers without this event separately.
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await expect(install.getByRole("status")).toBeVisible();

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: offlineTitle })).toBeVisible();
      await expect(page.getByRole("link", { name: "My J-Connect" })).toHaveAttribute("href", base + "my/");
      expect(await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith("jc-pwa")))).toEqual([]);
    } finally { await context.setOffline(false); }
    await page.reload();
    await expect(install).toBeVisible();
    await page.goto(base + "my/");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", base + "app.webmanifest");
    await expect(page.getByRole("region", { name: myTitle })).toBeVisible();
    await expect.poll(() => page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      return registrations.some(r => r.scope.endsWith("/my/") && r.active?.state === "activated");
    })).toBe(true);
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain("/my/offline.js");
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "My J-Connect" })).toBeVisible();
      await expect(page.locator(".jc-pwa-install")).toBeVisible();
    } finally { await context.setOffline(false); }
  });

  test(`${locale}: manual install instructions without a native prompt`, async ({ page }) => {
    // Suppress the native event before the application registers its listener,
    // so the fallback works on browsers that never expose beforeinstallprompt.
    await page.addInitScript(() => {
      window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        event.stopImmediatePropagation();
      }, { capture: true });
    });
    await page.goto(`/germany/${locale}/`);
    const install = page.getByRole("region", { name: title });
    const mobileChoice = install.locator('[data-pwa-device="mobile"]');
    const desktopChoice = install.locator('[data-pwa-device="desktop"]');
    await expect(mobileChoice.locator("summary")).toHaveText(mobile);
    await expect(desktopChoice.locator("summary")).toHaveText(desktop);
    await mobileChoice.locator("summary").click();
    await expect(mobileChoice).toHaveAttribute("open", "");
    await expect(install.getByText("Android", {exact: true})).toBeVisible();
    await expect(install.getByText("iPhone", {exact: true})).toBeVisible();
    await desktopChoice.locator("summary").click();
    await expect(mobileChoice).not.toHaveAttribute("open", "");
    await expect(desktopChoice).toHaveAttribute("open", "");
    await expect(install.getByText("Windows / Mac", {exact: true})).toBeVisible();
    await desktopChoice.locator("summary").press("Escape");
    await expect(desktopChoice).not.toHaveAttribute("open", "");
    await expect(desktopChoice.locator("summary")).toBeFocused();
  });
  test(`${locale}: matching device invokes the install prompt`, async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Mock desktop browser" });
      Object.defineProperty(navigator, "userAgentData", { configurable: true, value: { mobile: false } });
      window.addEventListener("beforeinstallprompt", event => {
        if (event.isTrusted) { event.preventDefault(); event.stopImmediatePropagation(); }
      }, { capture: true });
    });
    await page.goto(`/germany/${locale}/`);
    await page.evaluate(() => {
      window.__pwaPromptCalls = 0;
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = async () => { window.__pwaPromptCalls++; };
      event.userChoice = Promise.resolve({ outcome: "dismissed" });
      window.dispatchEvent(event);
    });
    await page.locator('.jc-pwa-home [data-pwa-device="desktop"] summary').click();
    await expect.poll(() => page.evaluate(() => window.__pwaPromptCalls)).toBe(1);
    await expect(page.locator('.jc-pwa-home [data-pwa-device="desktop"]')).toHaveAttribute("open", "");
  });
}
