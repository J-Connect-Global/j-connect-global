import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const home = '/germany/ja/';
const health = '/germany/ja/living/health-insurance-guide/';
const registration = '/germany/ja/living/anmeldung-guide/';
const my = '/germany/ja/my/';

async function mockEndpoint(page, consent = false) {
  const requests = [];
  await page.addInitScript(({ yes }) => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    if (yes) localStorage.setItem('jcChatWidgetConsent', 'yes');
  }, { yes: consent });
  await page.route('https://script.google.com/**', async route => {
    const body = route.request().postData() || '';
    if (route.request().method() !== 'POST' || !body.includes('chat')) { await route.abort(); return; }
    requests.push(body);
    await route.fulfill({ json: { ok: true, result: { answer: '記事に基づくAI回答です。', sources: [{ title: '健康保険', url: health }] } }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  return requests;
}

test('slow reader script never submits a native search before AI search is ready', async ({ page }) => {
  await mockEndpoint(page);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/js/jc-reader-tools.js?*', async route => { await gate; await route.continue(); });
  try {
    await page.goto(home, { waitUntil: 'commit' });
    const search = page.locator('[data-jc-ai-search]');
    const submit = search.getByRole('button', { name: 'AIで探す' });
    await expect(submit).toBeDisabled();
    await expect(search).toHaveAttribute('aria-busy', 'true');
    await search.getByRole('textbox', { name: 'ドイツ生活の疑問' }).fill('公的医療保険の選び方は？');
    release();
    await expect(submit).toBeEnabled();
    await expect(page.locator('script[src*="/assets/js/jc-reader-tools.js"]')).toHaveCount(1);
    await submit.click();
    await expect(search.getByRole('link', { name: /ドイツの健康保険の選び方/ })).toHaveAttribute('href', health);
    expect(new URL(page.url()).pathname).toBe(home);
  } finally { release(); }
});

test('AI search retrieves actual articles, obtains consent, and marks validated sources', async ({ page }) => {
  const requests = await mockEndpoint(page);
  await page.goto(home);
  const search = page.locator('[data-jc-ai-search]');
  await expect(search).toBeVisible();
  await search.getByRole('textbox', { name: 'ドイツ生活の疑問' }).fill('公的医療保険の選び方は？');
  await search.getByRole('button', { name: 'AIで探す' }).click();
  await expect(search.getByRole('link', { name: /ドイツの健康保険の選び方/ })).toHaveAttribute('href', health);
  await expect(search.getByRole('button', { name: '同意してAIを使う' })).toBeVisible();
  expect(requests).toHaveLength(0);
  await search.getByRole('button', { name: '同意してAIを使う' }).click();
  await expect(search.locator('.jcr-answer-text')).toHaveText('記事に基づくAI回答です。');
  await expect(search.locator('.jcr-result').first()).toContainText('回答の根拠');
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain(health);
  await search.locator('.jcr-result').first().getByRole('button', { name: '記事を保存する' }).click();
  await expect(search.locator('.jcr-result').first().getByRole('button', { name: '記事の保存を解除する' })).toBeVisible();
});

test('selecting an article term opens a contextual explanation after one explicit click', async ({ page }) => {
  const requests = await mockEndpoint(page, true);
  await page.goto(health);
  await expect(page.getByRole('button', { name: '記事を保存する', exact: true })).toBeVisible();
  const term = page.locator('.article-body strong').filter({ hasText: '公的医療保険（GKV）' }).first();
  await term.scrollIntoViewIfNeeded();
  await term.evaluate(element => {
    const range = document.createRange(); range.selectNodeContents(element);
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
  });
  await expect(page.getByRole('button', { name: '選択した文章をAIで解説' })).toBeVisible();
  expect(requests).toHaveLength(0);
  await page.getByRole('button', { name: '選択した文章をAIで解説' }).click();
  const dialog = page.getByRole('dialog', { name: '選択した文章のAI解説' });
  await expect(dialog.locator('blockquote')).toContainText('公的医療保険（GKV）');
  await expect(dialog.locator('.jcr-answer-text')).toHaveText('記事に基づくAI回答です。');
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('公的医療保険（GKV）');
  expect(requests[0]).toContain(health);
  await dialog.getByRole('button', { name: '解説を閉じる' }).click();
  await expect(dialog).toHaveCount(0);
});

test('My J-Connect preserves existing favorites, manages progress and restores backups', async ({ page }) => {
  await mockEndpoint(page);
  await page.goto(health);
  await page.evaluate(path => localStorage.setItem('jconnectLivingSavedArticles', JSON.stringify([path])), registration);
  await page.getByRole('button', { name: '記事を保存する', exact: true }).click();
  await page.getByRole('button', { name: 'チェックリストに追加', exact: true }).click();
  await expect(page.getByRole('button', { name: 'チェックリストに追加済み' })).toBeDisabled();
  await page.locator('.jcr-article-actions').getByRole('link', { name: /My J-Connect/ }).click();
  await expect(page.locator('[data-jcr-saved] a[href="' + registration + '"]')).toBeVisible();
  await expect(page.locator('[data-jcr-saved] a[href="' + health + '"]')).toBeVisible();
  await expect(page.locator('[data-jcr-saved] a[href="' + health + '"]')).toContainText('健康保険');
  await page.locator('.header-category-trigger').click();
  await expect(page.locator('.category-dropdown a[href="' + my + '"]')).toBeVisible();
  await page.locator('.header-category-trigger').click();
  await page.getByRole('button', { name: '渡独・引越し準備' }).click();
  await page.getByRole('button', { name: '渡独・引越し準備' }).click();
  await expect(page.locator('.jcr-task')).toHaveCount(6);
  await page.getByLabel('タスク名', { exact: true }).fill('予約を確認する');
  await page.getByLabel('期限（任意）').fill('2026-12-10');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await page.getByRole('checkbox', { name: '予約を確認するを完了' }).check();
  await expect(page.locator('[data-jcr-progress-text]')).toHaveText('7件中 1件完了');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: '予約を確認するを完了' })).toBeChecked();
  await expect(page.getByLabel('予約を確認するの期限')).toHaveValue('2026-12-10');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'バックアップを保存' }).click();
  const download = await downloadPromise;
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.saved).toContain(health);
  expect(backup.tasks.find(task => task.title === '予約を確認する').done).toBe(true);
  await page.locator('[data-jcr-import]').setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({version: 1, saved: [health,'https://example.com/unsafe/'], tasks: [{id:'restored',title:'移行したタスク',done:false,due:'',url:''}]})) });
  await expect(page.locator('[data-jcr-my-status]')).toContainText('既存データを保持');
  await expect(page.getByRole('checkbox', { name: '移行したタスクを完了' })).toBeVisible();
  await expect(page.locator('[data-jcr-saved] a')).toHaveCount(2);
});

test('reader tools fit a narrow dark-mode viewport', async ({ page }) => {
  await mockEndpoint(page, true);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(home);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await expect(page.getByRole('button', { name: 'AIで探す' })).toBeVisible();
  expect(await page.locator('[data-jc-ai-search]').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.goto(my);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.getByRole('button', { name: '妊娠・出産後の手続き' }).click();
  await expect(page.locator('.jcr-task')).toHaveCount(4);
  expect(await page.locator('[data-jc-my]').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(page.getByRole('button', { name: 'バックアップを保存' })).toBeVisible();
  await page.goto(health);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const term = page.locator('.article-body strong').filter({ hasText: '公的医療保険（GKV）' }).first();
  await term.scrollIntoViewIfNeeded();
  await term.evaluate(element => {
    const range = document.createRange(); range.selectNodeContents(element);
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
  });
  await page.getByRole('button', { name: '選択した文章をAIで解説' }).click();
  const dialog = page.getByRole('dialog', { name: '選択した文章のAI解説' });
  await expect(dialog.locator('.jcr-answer-text')).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds.x).toBe(0);
  expect(bounds.width).toBe(360);
});
