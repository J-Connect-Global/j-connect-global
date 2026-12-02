import { test, expect } from '@playwright/test';

const home = '/germany/ja/';
const health = '/germany/ja/living/health-insurance-guide/';
const registration = '/germany/ja/living/anmeldung-guide/';

async function mockChat(page, holdOnHealth = false) {
  await page.addInitScript(({ hold, healthPath }) => {
    localStorage.setItem('jcChatWidgetState', 'open');
    localStorage.setItem('jcChatWidgetConsent', 'yes');
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    window.chatRequests = [];
    window.JCAI = {
      searchArticles: async () => [],
      articleText: async () => '記事の本文',
      post: async (action, fields) => {
        window.chatRequests.push({ action, ...fields });
        if (hold && location.pathname === healthPath) return new Promise(() => {});
        return { ok: true, result: { answer: '記事に基づく回答です。', sources: fields.sources.map(({ title, url }) => ({ title, url })) } };
      }
    };
  }, { hold: holdOnHealth, healthPath: health });
}

test('home keeps tool discovery, while articles show their own prompts and send the relevant section', async ({ page }) => {
  await mockChat(page);
  await page.goto(home);
  await expect(page.locator('.jcw-panel')).toBeVisible();
  await expect(page.locator('.jcw-tools .jcw-tool')).toHaveCount(6);
  await expect(page.locator('.jcw-article-help')).toHaveCount(0);

  await page.goto(health);
  const card = page.locator('.jcw-article-help');
  await expect(card).toBeVisible();
  await expect(card.locator('.jcw-article-title')).toContainText('健康保険');
  await expect(page.locator('.jcw-tools')).toHaveCount(0);
  await expect(card.locator('.jcw-article-question')).toHaveCount(3);
  await expect(card.getByRole('button', { name: '公的保険と民間保険の違いは？' })).toBeVisible();
  expect(await page.evaluate(() => window.chatRequests)).toHaveLength(0);
  await card.getByRole('button', { name: '家族は自動的に加入しますか？' }).click();
  await expect(page.locator('.jcw-prose')).toContainText('記事に基づく回答です。');
  const [detail] = await page.evaluate(() => window.chatRequests);
  expect(detail.question).toContain('健康保険');
  expect(detail.sources[0].url).toBe(health);
  expect(detail.sources[0].text).toContain('家族加入の条件を満たしていても申請が必要');

  await page.goto(registration);
  await expect(card.locator('.jcw-article-title')).toContainText('住民登録');
  await expect(card.getByRole('button', { name: '公的保険と民間保険の違いは？' })).toHaveCount(0);
  await expect(page.locator('.jcw-prose')).toContainText('記事に基づく回答です。');
  await expect(page.locator('.jcw-user-context')).toContainText('健康保険');
  await card.getByRole('button', { name: '記事を3行で要約する' }).click();
  await expect(page.locator('.jcw-prose')).toHaveCount(2);
  const [summary] = await page.evaluate(() => window.chatRequests);
  expect(summary.question).toContain('この記事を3行で要約して');
  expect(summary.sources).toHaveLength(1);
  expect(summary.sources[0].url).toBe(registration);
});

test('an article question pending during navigation resumes with the original article', async ({ page }) => {
  await mockChat(page, true);
  await page.goto(health);
  await page.getByRole('button', { name: '記事を3行で要約する' }).click();
  await expect.poll(() => page.evaluate(() => window.chatRequests.length)).toBe(1);
  await page.goto(registration);
  await expect(page.locator('.jcw-prose')).toContainText('記事に基づく回答です。');
  const [resumed] = await page.evaluate(() => window.chatRequests);
  expect(resumed.sources[0].url).toBe(health);
  expect(resumed.question).toContain('健康保険');
  await expect(page.locator('.jcw-article-title')).toContainText('住民登録');
});

test('chat expansion is reversible, persists between pages, and fits a narrow dark-mode viewport', async ({ page }) => {
  await mockChat(page);
  await page.goto(health);
  const panel = page.locator('.jcw-panel');
  await expect(panel).toBeVisible();
  const normal = await panel.boundingBox();
  expect(normal.width).toBe(400);
  await page.getByRole('button', { name: 'チャットを拡大する' }).click();
  expect((await panel.boundingBox()).width).toBeGreaterThan(normal.width);
  await page.goto(registration);
  await expect(page.getByRole('button', { name: 'チャットを標準サイズに戻す' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'チャットを標準サイズに戻す' }).click();
  expect((await panel.boundingBox()).width).toBe(normal.width);

  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.getByRole('button', { name: 'チャットを拡大する' }).click();
  const mobile = await panel.boundingBox();
  expect(mobile.width).toBe(360);
  expect(mobile.height).toBe(800);
  await expect(page.getByRole('button', { name: 'チャットを標準サイズに戻す' })).toBeVisible();
  await expect(page.getByRole('button', { name: '記事を3行で要約する' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'AIへの質問' })).toBeVisible();
  await page.getByRole('button', { name: '最小化する', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'AIチャットを開く' })).toBeVisible();
});
