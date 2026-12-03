import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const home = '/germany/ja/';
const health = '/germany/ja/living/health-insurance-guide/';
const registration = '/germany/ja/living/anmeldung-guide/';
const my = '/germany/ja/my/';
const englishHome = '/germany/en/';
const englishHealth = health.replace('/ja/', '/en/');
const canonicalOrigin = 'https://j-connect-global.com';

async function mockEndpoint(page, consent = false, language = 'ja') {
  const requests = [];
  const source = language === 'en'
    ? { title: 'Health insurance', url: canonicalOrigin + englishHealth }
    : { title: '健康保険', url: canonicalOrigin + health };
  await page.addInitScript(({ yes }) => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    if (yes) localStorage.setItem('jcChatWidgetConsent', 'yes');
  }, { yes: consent });
  await page.route('https://script.google.com/**', async route => {
    const body = route.request().postData() || '';
    if (route.request().method() !== 'POST' || !body.includes('chat')) { await route.abort(); return; }
    requests.push(body);
    await route.fulfill({ json: { ok: true, result: { answer: language === 'en' ? 'This answer is based on the article.' : '記事に基づくAI回答です。', sources: [source] } }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  return requests;
}

function formField(body, name) {
  return body.match(new RegExp(`(?:^|\\r?\\n)Content-Disposition: form-data; name="${name}"\\r?\\n\\r?\\n([^\\r\\n]*)`, 'i'))?.[1];
}

function assertChatRequest(body, language, route) {
  expect(formField(body, 'action')).toBe('chat');
  expect(formField(body, 'language')).toBe(language);
  const sources = JSON.parse(formField(body, 'sources'));
  expect(sources).toEqual(expect.arrayContaining([
    expect.objectContaining({ url: canonicalOrigin + route, text: expect.any(String) })
  ]));
  for (const source of sources) {
    const url = new URL(source.url);
    expect(url.origin).toBe(canonicalOrigin);
    expect(url.pathname.startsWith(`/germany/${language}/`)).toBe(true);
    expect(url.search + url.hash).toBe('');
  }
  return sources;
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
  await expect(page.locator('.jcr-chat-greeting')).toHaveCount(0);
  await expect(search.locator('.jcr-result').first()).toContainText('回答の根拠');
  await expect(search.locator('.jcr-result').first().locator('img')).toBeVisible();
  await expect.poll(() => search.locator('.jcr-result').first().locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  expect(requests).toHaveLength(1);
  assertChatRequest(requests[0], 'ja', health);
  await search.locator('.jcr-result').first().getByRole('button', { name: '記事を保存する' }).click();
  await expect(search.locator('.jcr-result').first().getByRole('button', { name: '記事の保存を解除する' })).toBeVisible();
});

test('English AI search sends English language and canonical English article references after consent', async ({ page }) => {
  const requests = await mockEndpoint(page, false, 'en');
  await page.goto(englishHome);
  const search = page.locator('[data-jc-ai-search]');
  await expect(search.locator('.jcr-search-heading')).toContainText('Ask a question in English to find related articles and get an AI-generated answer.');
  await expect(search.locator('[data-query]').first()).toHaveAttribute('data-query', 'What should I do first after moving to Germany?');
  await search.getByRole('textbox', { name: 'Your question about life in Germany' }).fill('statutory private health insurance');
  await search.getByRole('button', { name: 'Ask J-Connect' }).click();
  await expect(search.locator(`a[href="${englishHealth}"]`)).toBeVisible();
  await expect(search.getByRole('button', { name: 'Agree and use AI' })).toBeVisible();
  expect(requests).toHaveLength(0);
  await search.getByRole('button', { name: 'Agree and use AI' }).click();
  await expect(search.locator('.jcr-answer-text')).toHaveText('This answer is based on the article.');
  await expect(search.locator('.jcr-result').first()).toContainText('Source used in the answer');
  await expect(search.locator('.jcr-result').first().locator(`a[href="${englishHealth}"]`)).toBeVisible();
  expect(requests).toHaveLength(1);
  const sources = assertChatRequest(requests[0], 'en', englishHealth);
  expect(sources.find(source => source.url === canonicalOrigin + englishHealth).text).toMatch(/statutory health insurance/i);
});

test('English chat canonicalizes internal source URLs and drops external references', async ({ page }) => {
  const requests = await mockEndpoint(page, true, 'en');
  await page.goto(englishHome);
  if (!await page.evaluate(() => Boolean(window.JCAI?.post))) {
    await page.addScriptTag({ url: '/assets/js/en/jc-ai-tools.js' });
  }
  await page.waitForFunction(() => window.JCAI?.post);
  await page.evaluate(async ({ ja, en, origin }) => {
    await window.JCAI.post('chat', {
      question: 'Where can I learn about health insurance?',
      history: [],
      sources: [
        { title: 'English source', url: en + '?tracking=1#heading', text: 'English reference' },
        { title: 'Japanese source', url: origin + ja + '?tracking=1#heading', text: 'Japanese reference' },
        { title: 'External source', url: 'https://example.com' + en, text: 'External reference' },
        { title: 'Lookalike host', url: 'https://j-connect-global.com.example.com' + en, text: 'External reference' }
      ]
    });
  }, { ja: health, en: englishHealth, origin: canonicalOrigin });
  expect(requests).toHaveLength(1);
  expect(formField(requests[0], 'language')).toBe('en');
  const sources = JSON.parse(formField(requests[0], 'sources'));
  expect(sources).toHaveLength(2);
  expect(sources.map(source => source.url)).toEqual([canonicalOrigin + englishHealth, canonicalOrigin + health]);
});

test('header bookmark menu and My J-Connect find saved articles by category or keyword', async ({ page }) => {
  await mockEndpoint(page);
  await page.addInitScript(({ a, b }) => localStorage.setItem('jconnectLivingSavedArticles', JSON.stringify([a, b])), { a: registration, b: health });
  await page.goto('/germany/ja/living/');
  const trigger = page.getByRole('button', { name: /保存した記事を開く/ });
  await expect(trigger).toHaveAttribute('aria-label', '保存した記事を開く（2件）');
  const unsavedIndex = await page.locator('[data-living-save]').evaluateAll(buttons => buttons.findIndex(button => button.getAttribute('aria-pressed') === 'false' && button.offsetWidth > 0));
  const unsaved = page.locator('[data-living-save]').nth(unsavedIndex);
  await unsaved.click();
  await expect(trigger).toHaveAttribute('aria-label', '保存した記事を開く（3件）');
  await unsaved.click();
  await expect(trigger).toHaveAttribute('aria-label', '保存した記事を開く（2件）');
  await trigger.click();
  const panel = page.getByRole('dialog', { name: '保存した記事', exact: true });
  await expect(panel.getByRole('link', { name: /健康保険/ })).toBeVisible();
  await expect(panel.locator('.jcr-article-thumbnail')).toHaveCount(2);
  await panel.getByRole('link', { name: /My J-Connectで管理/ }).click();
  const sections = page.locator('.jcr-my-grid > section');
  await expect(sections.first()).toHaveAttribute('aria-labelledby', 'jcr-saved-title');
  await expect(page.locator('[data-jcr-saved] .jcr-article-thumbnail')).toHaveCount(2);
  await page.getByRole('searchbox', { name: '保存した記事を検索' }).fill('健康保険');
  await expect(page.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(1);
  await expect(page.locator('[data-jcr-saved] a')).toHaveAttribute('href', health);
  await page.getByRole('searchbox', { name: '保存した記事を検索' }).fill('');
  await page.getByLabel('並べ替え', { exact: true }).selectOption('oldest');
  await expect(page.locator('[data-jcr-saved] a').first()).toHaveAttribute('href', registration);
  await page.getByLabel('カテゴリで絞り込み').selectOption('生活・手続き');
  await expect(page.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(2);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.locator('.site-header .header-actions').evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(352);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await trigger.click();
  await expect(panel).toBeVisible();
  const bounds = await panel.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(360);
});

test('home introduces the chatbot, offers themed questions and plays voice only on request', async ({ page }) => {
  await mockEndpoint(page);
  await page.addInitScript(() => {
    window.__greetingSpeech = [];
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(utterance) { window.__greetingSpeech.push(utterance.text); } } });
  });
  await page.goto(home);
  await expect(page.locator('[data-jc-ai-search] [data-query]')).toHaveCount(13);
  const greeting = page.getByRole('region', { name: 'AIチャットのご案内' });
  await expect(greeting).toBeVisible();
  expect(await page.evaluate(() => window.__greetingSpeech.length)).toBe(0);
  await greeting.getByRole('button', { name: 'AIの案内を音声で聞く' }).click();
  expect(await page.evaluate(() => window.__greetingSpeech.length)).toBe(1);
  await greeting.getByRole('button', { name: 'AIに質問する' }).click();
  await expect(page.locator('#jcwPanel')).toBeVisible();
  await expect(greeting).toHaveCount(0);
  await page.getByRole('button', { name: '最小化する', exact: true }).click();
  await page.reload();
  await expect(page.locator('.jcw-launcher')).toBeVisible();
  await expect(greeting).toHaveCount(0);
});

test('share dialog uses colorful platform SVG logos instead of abbreviations', async ({ page }) => {
  await mockEndpoint(page);
  await page.goto(health);
  await page.getByRole('button', { name: 'シェアする', exact: true }).click();
  const dialog = page.locator('[data-social-share-dialog]');
  await expect(dialog).toBeVisible();
  for (const service of ['whatsapp', 'line', 'x', 'facebook', 'linkedin', 'instagram', 'email', 'copy']) {
    const icon = dialog.locator(`[data-share-service="${service}"] .social-share-option__icon img`);
    await expect(icon).toHaveAttribute('src', `/assets/images/social-share/${service}.svg`);
    await expect.poll(() => icon.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await expect(dialog.locator(`[data-share-service="${service}"] .social-share-option__icon`)).toHaveText('');
  }
  const whatsapp = await page.request.get('/assets/images/social-share/whatsapp.svg');
  expect(await whatsapp.text()).toContain('fill="#128c4b"');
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
  assertChatRequest(requests[0], 'ja', health);
  await dialog.getByRole('button', { name: '解説を閉じる' }).click();
  await expect(dialog).toHaveCount(0);
});

test('English selected-text explanation sends English language and the displayed canonical article URL', async ({ page }) => {
  const requests = await mockEndpoint(page, true, 'en');
  await page.goto(englishHealth);
  await expect(page.getByRole('button', { name: 'Save this article', exact: true })).toBeVisible();
  const term = page.locator('.article-body strong').filter({ hasText: 'statutory health insurance (GKV)' }).first();
  await term.scrollIntoViewIfNeeded();
  await term.evaluate(element => {
    const range = document.createRange(); range.selectNodeContents(element);
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
  });
  const trigger = page.getByRole('button', { name: 'Get an AI explanation of the selected text' });
  await expect(trigger).toBeVisible();
  expect(requests).toHaveLength(0);
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'AI explanation of the selected text' });
  await expect(dialog.locator('blockquote')).toContainText('statutory health insurance (GKV)');
  await expect(dialog.locator('.jcr-answer-text')).toHaveText('This answer is based on the article.');
  expect(requests).toHaveLength(1);
  expect(formField(requests[0], 'question')).toContain('statutory health insurance (GKV)');
  const sources = assertChatRequest(requests[0], 'en', englishHealth);
  expect(sources).toHaveLength(1);
  expect(sources[0].text).toMatch(/statutory health insurance \(GKV\)/i);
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
