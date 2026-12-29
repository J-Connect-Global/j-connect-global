import { test, expect } from "@playwright/test";

const locales = [
  ["ja", "J-Connectのインストール", "スマホ版をインストール", "PC版をインストール", "J-Connectをスマホに", "オフラインです"],
  ["en", "Install J-Connect", "Install mobile app", "Install desktop app", "Take J-Connect with you", "You're offline"]
];

const devices = [
  { platform: "android", ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", os: "Linux armv8l", touch: 5, hint: true, device: "mobile" },
  { platform: "ios", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", os: "iPhone", touch: 5, hint: false, device: "mobile" },
  { platform: "ios", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", os: "MacIntel", touch: 5, hint: false, device: "mobile" },
  { platform: "mac", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", os: "MacIntel", touch: 0, hint: false, device: "desktop" },
  { platform: "desktop", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", os: "Win32", touch: 0, hint: false, device: "desktop" },
  { platform: "mobile", ua: "Mock mobile browser", os: "Linux", touch: 1, hint: true, device: "mobile" },
  { platform: "android", ua: "Mozilla/5.0 (Linux; Android 15; Pixel Tablet) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", os: "Linux armv8l", touch: 5, hint: false, device: "mobile" }
];

async function mockDevice(page, device, webInstall = false) {
  await page.addInitScript(({device, webInstall}) => {
    for (const [key, value] of Object.entries({
      userAgent: device.ua, platform: device.os, maxTouchPoints: device.touch,
      userAgentData: {mobile: device.hint}, standalone: false,
      install: webInstall ? async () => {
        window.__pwaInstallCalls++;
        if (window.__pwaInstallReject) throw new DOMException("Cancelled", "AbortError");
        return {manifestId: "/germany/"};
      } : undefined
    })) Object.defineProperty(navigator, key, {configurable: true, value});
    window.__pwaInstallCalls = 0;
    window.__pwaInstallReject = false;
    window.addEventListener("beforeinstallprompt", event => {
      if (event.isTrusted) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, {capture: true});
  }, {device, webInstall});
}

for (const [locale, title, mobile, desktop, myTitle, offlineTitle] of locales) {
  test.describe(`${locale}: installation without device detection`, () => {
    test.use({ javaScriptEnabled: false });
    test("keeps both manual installation choices", async ({ page }) => {
      await page.goto(`/germany/${locale}/`);
      const install = page.getByRole("region", {name: title});
      await expect(install.locator("summary:visible")).toHaveText([mobile, desktop]);
    });
  });
  test(`${locale}: installable portal and safe offline fallback`, async ({ page, context, request }) => {
    const base = `/germany/${locale}/`;
    await page.goto(base);
    const install = page.getByRole("region", { name: title });
    await expect(install).toBeVisible();
    await expect(page.locator(".home-intro-copy, .jc-pwa-install")).toHaveCount(0);
    await expect(page.locator(".home-intro h1")).toHaveText("J-Connect Germany");
    await expect(install.locator("summary")).toHaveText([mobile, desktop]);
    await expect(install).toHaveAttribute("data-platform", /^(android|ios|mobile|mac|desktop)$/);
    const mobileDevice = /^(android|ios|mobile)$/.test(await install.getAttribute("data-platform"));
    await expect(install.locator("summary:visible")).toHaveText(mobileDevice ? [mobile] : [mobile, desktop]);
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

  for (const [index, device] of devices.entries()) {
    test(`${locale}: device-specific manual guide (${device.platform}-${index})`, async ({ page }) => {
      await mockDevice(page, device);
      await page.goto(`/germany/${locale}/`);
      const install = page.getByRole("region", {name: title});
      const own = install.locator(`[data-pwa-device="${device.device}"]`);
      const other = install.locator(`[data-pwa-device="${device.device === "mobile" ? "desktop" : "mobile"}"]`);
      await expect(install).toHaveAttribute("data-platform", device.platform);
      await expect(install.locator("summary:visible")).toHaveText(device.device === "mobile" ? [mobile] : [mobile, desktop]);
      await expect(own).toBeVisible();
      if (device.device === "mobile") {
        await expect(other).toBeHidden();
        await expect(install.getByText(desktop, {exact: true})).toBeHidden();
        if (page.viewportSize().width <= 700) {
          const regionBox = await install.boundingBox();
          const ownBox = await own.boundingBox();
          expect(Math.abs(regionBox.width - ownBox.width)).toBeLessThan(2);
        }
      } else {
        await expect(other).toBeVisible();
      }
      await own.locator("summary").click();
      await expect(own).toHaveAttribute("open", "");
      await expect(own.locator("[data-guide]:visible")).toHaveCount(1);
      await expect(own.locator(`[data-guide~="${device.platform}"]:visible`)).toHaveCount(1);
      await expect(own.locator("[data-other]")).not.toBeVisible();
      const bounds = await own.locator(".jc-pwa-guide").boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
      if (device.device === "desktop") {
        await other.locator("summary").click();
        await expect(own).not.toHaveAttribute("open", "");
        await expect(other.locator("[data-guide]:visible")).toHaveCount(1);
        await expect(other.locator("[data-other]")).toBeVisible();
      }
      const active = device.device === "mobile" ? own : other;
      await active.locator("summary").press("Escape");
      await expect(active).not.toHaveAttribute("open", "");
      await expect(active.locator("summary")).toBeFocused();
    });
  }

  for (const device of [devices[0], devices[4]]) {
    test(`${locale}: matching ${device.device} opens native confirmation with one click`, async ({ page }) => {
      await mockDevice(page, device);
      await page.goto(`/germany/${locale}/`);
      await page.evaluate(() => {
        window.__pwaPromptCalls = 0;
        const event = new Event("beforeinstallprompt", {cancelable: true});
        event.prompt = async () => { window.__pwaPromptCalls++; };
        event.userChoice = Promise.resolve({ outcome: "dismissed" });
        window.dispatchEvent(event);
      });
      const own = page.locator(`.jc-pwa-home [data-pwa-device="${device.device}"]`);
      const other = page.locator(`.jc-pwa-home [data-pwa-device="${device.device === "mobile" ? "desktop" : "mobile"}"]`);
      if (device.device === "desktop") {
        await other.locator("summary").click();
        await expect(other.locator("[data-other]")).toBeVisible();
      } else {
        await expect(other).toBeHidden();
      }
      expect(await page.evaluate(() => window.__pwaPromptCalls)).toBe(0);
      await own.locator("summary").click();
      await expect.poll(() => page.evaluate(() => window.__pwaPromptCalls)).toBe(1);
      await expect(own).toHaveAttribute("open", "");
      await expect(other).not.toHaveAttribute("open", "");
      await expect(own.locator("[data-guide]:visible")).toHaveCount(1);
    });
  }

  test(`${locale}: Web Install API success and rejection fallback`, async ({page}) => {
    await mockDevice(page, devices[4], true);
    await page.goto(`/germany/${locale}/`);
    const install = page.getByRole("region", {name: title});
    const own = install.locator('[data-pwa-device="desktop"]');
    await install.locator('[data-pwa-device="mobile"] summary').click();
    expect(await page.evaluate(() => window.__pwaInstallCalls)).toBe(0);
    await page.evaluate(() => { window.__pwaInstallReject = true; });
    await own.locator("summary").click();
    await expect.poll(() => page.evaluate(() => window.__pwaInstallCalls)).toBe(1);
    await expect(own.locator('[data-guide="desktop"]')).toBeVisible();
    await expect(install.getByRole("status")).not.toBeVisible();
    await page.evaluate(() => { window.__pwaInstallReject = false; });
    await own.locator("summary").click();
    await expect.poll(() => page.evaluate(() => window.__pwaInstallCalls)).toBe(2);
    await expect(install.getByRole("status")).toBeVisible();
    await expect(own).not.toHaveAttribute("open", "");
  });
}
