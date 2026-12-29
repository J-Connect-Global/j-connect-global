import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fixtureCommunityDetailPath, activeJobs } from './support.mjs';

const home = '/germany/ja/';
const health = '/germany/ja/living/health-insurance-guide/';
const registration = '/germany/ja/living/anmeldung-guide/';
const my = '/germany/ja/my/';
const englishHealth = health.replace('/ja/', '/en/');
const englishMy = my.replace('/ja/', '/en/');
const canonicalOrigin = 'https://j-connect-global.com';

async function mockEndpoint(page, consent = false, locale = 'ja', responseSources = sources => ({ sources })) {
  const requests = [];
  const source = locale === 'en'
    ? { title: 'Health insurance', url: canonicalOrigin + englishHealth }
    : { title: '健康保険', url: health };
  await page.addInitScript(({ yes }) => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    if (yes) localStorage.setItem('jcChatWidgetConsent', 'yes');
  }, { yes: consent });
  await page.route('https://script.google.com/**', async route => {
    const body = route.request().postData() || '';
    if (route.request().method() !== 'POST' || !body.includes('chat')) { await route.abort(); return; }
    requests.push(body);
    if (body.includes('[JCONNECT_ARTICLE_SELECTION]')) {
      const id = catalogueId(JSON.parse(formField(body, 'sources')), /鳥|羽ばたく|野鳥/.test(formField(body, 'question')) ? birdTitle : healthTitle);
      await route.fulfill({ json: { ok: true, result: { answer: JSON.stringify([id]), sources: [] } }, headers: { 'Access-Control-Allow-Origin': '*' } });
      return;
    }
    await route.fulfill({ json: { ok: true, result: { answer: locale === 'en' ? 'This answer is based on the article.' : '記事に基づくAI回答です。', ...responseSources([source]), follow_ups: [], confidence: 'high' } }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  return requests;
}

function formField(body, name) {
  return body.match(new RegExp(`(?:^|\\r?\\n)Content-Disposition: form-data; name="${name}"\\r?\\n\\r?\\n([^\\r\\n]*)`, 'i'))?.[1];
}


function catalogueRows(sources) {
  expect(sources.length).toBeGreaterThan(0);
  expect(sources.length).toBeLessThanOrEqual(4);
  const rows = sources.flatMap(source => {
    expect(new URL(source.url, 'https://j-connect-global.com').pathname).toMatch(/^\/germany\/(ja|en)\/$/);
    expect(source.text.length).toBeLessThanOrEqual(6700);
    return source.text.split('\n');
  });
  const ids = rows.map(row => Number(row.split('\t')[0]));
  expect(ids).toEqual(Array.from({length: rows.length}, (_, i) => i + 1));
  expect(rows.length).toBeGreaterThan(250);
  return rows;
}
function catalogueId(sources, pattern) {
  const row = catalogueRows(sources).find(row => pattern.test(row));
  expect(row, String(pattern)).toBeTruthy();
  return Number(row.split('\t')[0]);
}
const birdTitle = /ドイツ・NRWで出会う野鳥|Birds of North Rhine-Westphalia/;
const healthTitle = /ドイツの健康保険の選び方|Choosing health insurance in Germany/;

function assertChatRequest(body, locale, route) {
  expect(formField(body, 'action')).toBe('chat');
  expect(formField(body, 'locale')).toBe(locale);
  const sources = JSON.parse(formField(body, 'sources'));
  expect(sources).toEqual(expect.arrayContaining([
    expect.objectContaining({ url: locale === 'en' ? canonicalOrigin + route : route, text: expect.any(String) })
  ]));
  for (const source of sources) {
    const url = new URL(source.url, canonicalOrigin);
    expect(url.origin).toBe(canonicalOrigin);
    expect(url.pathname.startsWith(`/germany/${locale}/`)).toBe(true);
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
  expect(requests).toHaveLength(2);
  expect(formField(requests[0], 'question')).toContain('[JCONNECT_ARTICLE_SELECTION]');
  catalogueId(JSON.parse(formField(requests[0], 'sources')), healthTitle);
  assertChatRequest(requests[1], 'ja', health);
  await search.locator('.jcr-result').first().getByRole('button', { name: '記事を保存する' }).click();
  await expect(search.locator('.jcr-result').first().getByRole('button', { name: '記事の保存を解除する' })).toBeVisible();
});


test('AI search handles one-kanji nouns and paraphrases after consent, including a zero-result lexical search', async ({ page }) => {
  const calls = [];
  const birds = '/germany/ja/living/germany-wild-birds-guide/';
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
  });
  await page.route('https://script.google.com/**', async route => {
    if (route.request().method() !== 'POST') return route.abort();
    const form = await new Response(route.request().postDataBuffer(), {
      headers: {'Content-Type': route.request().headers()['content-type']}
    }).formData();
    calls.push({question: form.get('question'), sources: JSON.parse(form.get('sources'))});
    const result = form.get('question').includes('[JCONNECT_ARTICLE_SELECTION]')
      ? {answer: JSON.stringify([catalogueId(JSON.parse(form.get('sources')), birdTitle)]), sources: []}
      : {answer: 'ドイツで出会う野鳥のガイドを参考にしてください。', sources: [{url: birds}]};
    await route.fulfill({json: {ok: true, result}, headers: {'Access-Control-Allow-Origin': '*'}});
  });
  await page.goto(home);
  const search = page.locator('[data-jc-ai-search]');
  const input = search.getByRole('textbox');
  const submit = search.locator('button[type=submit]');
  // Before consent, no query goes to the AI. A genuine zero-result query must still offer consent.
  await input.fill('街で羽ばたく生き物');
  await submit.click();
  await expect(search.getByRole('button', {name: '同意してAIを使う'})).toBeVisible();
  expect(calls).toHaveLength(0);
  await search.getByRole('button', {name: '同意してAIを使う'}).click();
  await expect(search.locator('.jcr-answer-text')).toContainText('野鳥');
  await expect(search.locator('.jcr-result-title').first()).toHaveAttribute('href', birds);
  expect(calls).toHaveLength(2);
  expect(calls[0].question).toContain('[JCONNECT_ARTICLE_SELECTION]');
  catalogueId(calls[0].sources, birdTitle);
  const publishedIndex = await (await page.request.get('/assets/data/search-index.json')).json();
  expect(catalogueRows(calls[0].sources).length).toBe(publishedIndex.filter(item => /^\/germany\/ja\/(living|events|learn-german)\/.+\/$/.test(item.url)).length);
  expect(calls[1].sources[0].url).toBe(birds);
  expect(calls[1].sources[0].text.length).toBeGreaterThan(100);
  for (const query of ['ドイツの鳥', '鳥', 'ドイツの野鳥', 'ドイツの小鳥さんについて詳しく知りたい', 'ドイツの小鳥について詳しく知りたい']) {
    await input.fill(query);
    await submit.click();
    await expect(search.locator('.jcr-answer-text')).toContainText('野鳥');
    await expect(search.locator('.jcr-result-title').first()).toHaveAttribute('href', birds);
  }
  expect(calls).toHaveLength(12);
});


test('AI search mascot animates only while searching or answering, and respects reduced motion in both editions', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    localStorage.setItem('jcChatWidgetConsent', 'yes');
  });
  for (const locale of ['ja', 'en']) {
    let releaseTerms, releaseAnswer;
    const termsGate = new Promise(resolve => { releaseTerms = resolve; });
    const answerGate = new Promise(resolve => { releaseAnswer = resolve; });
    const handler = async route => {
      if (route.request().method() !== 'POST') return route.abort();
      const form = await new Response(route.request().postDataBuffer(), {
        headers: {'Content-Type': route.request().headers()['content-type']}
      }).formData();
      if (form.get('question').includes('[JCONNECT_ARTICLE_SELECTION]')) {
        await termsGate;
        return route.fulfill({json:{ok:true,result:{answer:JSON.stringify([catalogueId(JSON.parse(form.get('sources')), birdTitle)]),sources:[]}},headers:{'Access-Control-Allow-Origin':'*'}});
      }
      await answerGate;
      return route.fulfill({json:{ok:true,result:{answer:'Test answer',sources:[]}},headers:{'Access-Control-Allow-Origin':'*'}});
    };
    await page.route('https://script.google.com/**', handler);
    try {
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.goto('/germany/' + locale + '/');
      const search = page.locator('[data-jc-ai-search]');
      const mascot = search.locator('.jcr-search-robot');
      await expect(mascot).toHaveCount(0);
      await search.getByRole('textbox').fill('ドイツの鳥');
      await search.locator('button[type=submit]').click();
      await expect(mascot).toBeVisible();
      await expect(mascot).toHaveAttribute('aria-hidden','true');
      await expect(mascot).toHaveCSS('animation-name','jcr-robot-float');
      await expect(search.locator('.jcr-search-loading-label')).toContainText(locale === 'ja' ? '意味を解釈' : 'interpreting');
      await page.emulateMedia({reducedMotion:'reduce'});
      await expect(mascot).toHaveCSS('animation-name','none');
      await page.emulateMedia({reducedMotion:'no-preference'});
      releaseTerms();
      await expect(search.locator('.jcr-search-loading-label')).toContainText(locale === 'ja' ? '回答をまとめています' : 'preparing an answer');
      await expect(mascot).toHaveCount(1);
      await expect(mascot).toBeVisible();
      releaseAnswer();
      await expect(search.locator('.jcr-answer-text')).toHaveText('Test answer');
      await expect(mascot).toHaveCount(0);
    } finally {
      releaseTerms();
      releaseAnswer();
      await page.unroute('https://script.google.com/**', handler);
    }
  }
});

test('AI search mascot is removed after an API error', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    localStorage.setItem('jcChatWidgetConsent', 'yes');
  });
  await page.route('https://script.google.com/**', async route => {
    if (route.request().method() !== 'POST') return route.abort();
    await route.fulfill({json:{ok:false,error:'Test API error'},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto(home);
  const search = page.locator('[data-jc-ai-search]');
  await search.getByRole('textbox').fill('鳥');
  await search.locator('button[type=submit]').click();
  await expect(search.locator('.jcr-ai-answer')).toHaveText('Test API error');
  await expect(search.locator('.jcr-search-robot')).toHaveCount(0);
  await expect(search.locator('.jcr-result-title').first()).toHaveAttribute('href','/germany/ja/events/germany-winter-bird-count-2027/');
});


test('AI catalogue selection keeps relevant articles independent of citations and rejects invented links', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    localStorage.setItem('jcChatWidgetConsent', 'yes');
  });
  for (const locale of ['ja', 'en']) {
    const bird = '/germany/' + locale + '/living/germany-wild-birds-guide/';
    const fallbackBird = '/germany/' + locale + '/events/germany-winter-bird-count-2027/';
    const unrelated = '/germany/' + locale + '/events/munich-christmas-markets-2026-guide/';
    let answerSources = [];
    let noCitations = false;
    const handler = async route => {
      if (route.request().method() !== 'POST') return route.abort();
      const form = await new Response(route.request().postDataBuffer(), {
        headers: {'Content-Type': route.request().headers()['content-type']}
      }).formData();
      let result;
      if (form.get('question').includes('[JCONNECT_ARTICLE_SELECTION]')) {
        // A genuine catalogue selection is independent of literal keyword hits.
        // Include an unrelated and out-of-range ID to exercise the final relevance/ID guards.
        const catalog = JSON.parse(form.get('sources'));
        const birdId = catalogueId(catalog, birdTitle);
        const unrelatedId = catalogueId(catalog, /ミュンヘンのクリスマスマーケット完全ガイド|Munich Christmas markets: complete guide/);
        result = {answer: JSON.stringify(noCitations ? [] : [birdId, unrelatedId, 999999]), sources: []};
      } else {
        answerSources = JSON.parse(form.get('sources'));
        result = {answer:'Test relevance answer', sources:noCitations ? [] : [
          {url: bird}, {url: '/germany/' + locale + '/living/not-a-supplied-article/'},
          {url: 'https://example.com' + bird}
        ]};
      }
      await route.fulfill({json:{ok:true,result},headers:{'Access-Control-Allow-Origin':'*'}});
    };
    await page.route('https://script.google.com/**', handler);
    try {
      await page.goto('/germany/' + locale + '/');
      const search = page.locator('[data-jc-ai-search]');
      const input = search.getByRole('textbox');
      await input.fill('小鳥さん');
      await search.locator('button[type=submit]').click();
      await expect(search.locator('.jcr-answer-text')).toHaveText('Test relevance answer');
      expect(answerSources.map(source => new URL(source.url, canonicalOrigin).pathname)).toContain(bird);
      expect(answerSources.map(source => new URL(source.url, canonicalOrigin).pathname)).toContain(unrelated);
      await expect(search.locator('.jcr-result')).toHaveCount(1);
      await expect(search.locator('.jcr-result-title')).toHaveAttribute('href', bird);
      await expect(search.locator('.jcr-result .jcr-cited')).toHaveCount(1);
      noCitations = true;
      await input.fill('ドイツの小鳥さんについて詳しく知りたい');
      await search.locator('button[type=submit]').click();
      await expect(search.locator('.jcr-ai-answer')).toContainText(locale === 'ja' ? '引用された記事はありません' : 'No articles were cited as evidence');
      const fallbackResults = await search.locator('.jcr-result-title').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
      expect(fallbackResults.length).toBeGreaterThanOrEqual(1);
      expect(fallbackResults.length).toBeLessThanOrEqual(2);
      expect(fallbackResults[0]).toBe(locale === 'ja' ? fallbackBird : bird);
      expect(fallbackResults.every(href => href === fallbackBird || href === bird)).toBe(true);
      await expect(search.locator('.jcr-result .jcr-cited')).toHaveCount(0);
      const answerSourcePaths = answerSources.map(source => new URL(source.url, canonicalOrigin).pathname);
      expect(answerSourcePaths.length).toBeGreaterThanOrEqual(1);
      expect(answerSourcePaths.length).toBeLessThanOrEqual(2);
      expect(answerSourcePaths).toContain(fallbackBird);
      expect(answerSourcePaths.every(href => href === fallbackBird || href === bird)).toBe(true);
      await input.fill('ドイツの小鳥について詳しく知りたい');
      await search.locator('button[type=submit]').click();
      await expect(search.locator('.jcr-ai-answer')).toContainText(locale === 'ja' ? '引用された記事はありません' : 'No articles were cited as evidence');
      const generalBirdResults = await search.locator('.jcr-result-title').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
      expect(generalBirdResults.length).toBeGreaterThanOrEqual(1);
      expect(generalBirdResults.length).toBeLessThanOrEqual(2);
      expect(generalBirdResults[0]).toBe(locale === 'ja' ? fallbackBird : bird);
      expect(generalBirdResults.every(href => href === fallbackBird || href === bird)).toBe(true);
      await input.fill('Zzxqv invisible fictional planet 987654');
      await search.locator('button[type=submit]').click();
      await expect(search.locator('.jcr-ai-answer')).toContainText(locale === 'ja' ? '関連記事は確認できませんでした' : 'No relevant supporting articles were confirmed');
      await expect(search.locator('.jcr-result')).toHaveCount(0);
    } finally { await page.unroute('https://script.google.com/**', handler); }
  }
});


test('AI catalogue failure never discards multiple real birth articles', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent','denied');
    localStorage.setItem('jcChatWidgetConsent','yes');
  });
  const expected = ['pregnancy-birth-germany','birth-day-germany','birth-procedures-germany'];
  for (const locale of ['ja','en']) {
    let calls = [];
    let mode = 'prose';
    const handler = async route => {
      if (route.request().method() !== 'POST') return route.abort();
      const form = await new Response(route.request().postDataBuffer(), {
        headers:{'Content-Type':route.request().headers()['content-type']}
      }).formData();
      const sources = JSON.parse(form.get('sources'));
      const question = form.get('question');
      calls.push({question,sources});
      if (question.includes('[JCONNECT_ARTICLE_SELECTION]')) {
        catalogueRows(sources);
        if (mode === 'code') {
          const id = catalogueId(sources,/ドイツで妊娠・出産する日本人へ|Pregnancy and childbirth in Germany/i);
          return route.fulfill({json:{ok:true,result:{answer:'おすすめ記事：JC'+String(id).padStart(4,'0'),sources:[]}},headers:{'Access-Control-Allow-Origin':'*'}});
        }
        if (mode === 'empty') return route.fulfill({json:{ok:true,result:{answer:'[]',sources:[]}},headers:{'Access-Control-Allow-Origin':'*'}});
        if (mode === 'error') return route.fulfill({json:{ok:false,error:'Catalogue request failed'},headers:{'Access-Control-Allow-Origin':'*'}});
        return route.fulfill({json:{ok:true,result:{answer:'Here is some general guidance without article identifiers.',sources:[]}},headers:{'Access-Control-Allow-Origin':'*'}});
      }
      return route.fulfill({json:{ok:true,result:{answer:'Test birth answer',sources:[]}},headers:{'Access-Control-Allow-Origin':'*'}});
    };
    await page.route('https://script.google.com/**',handler);
    try {
      await page.goto('/germany/'+locale+'/');
      const search = page.locator('[data-jc-ai-search]');
      for (mode of ['prose','empty','error','code']) {
        await search.getByRole('textbox').fill('出産');
        await search.locator('button[type=submit]').click();
        await expect(search.locator('.jcr-answer-text')).toHaveText('Test birth answer');
        const answerCall = calls.at(-1);
        expect(answerCall.question).not.toContain('[JCONNECT_ARTICLE_SELECTION]');
        expect(answerCall.sources.length).toBeGreaterThanOrEqual(3);
        expect(answerCall.sources.every(source=>source.text.length>100)).toBe(true);
        const cards = await search.locator('.jcr-result-title').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')));
        for (const slug of expected) expect(cards.some(path=>path.endsWith('/'+slug+'/')),slug).toBe(true);
        expect(cards.some(path=>path.includes('christmas'))).toBe(false);
        await expect(search.locator('.jcr-cited')).toHaveCount(0);
        if(mode !== 'code') await expect(search.locator('.jcr-ai-answer')).toContainText(locale==='ja'?'AIによる記事選択を利用できなかった':'AI article selection was unavailable');
      }
      expect(calls).toHaveLength(8);
    } finally { await page.unroute('https://script.google.com/**',handler); }
  }
});


test('AI article discovery includes exact topic headings and late passages, independently of citations', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent','denied');
    localStorage.setItem('jcChatWidgetConsent','yes');
  });
  for (const locale of ['ja','en']) {
    const mainGuide='/germany/'+locale+'/living/pregnancy-birth-germany/';
    const paperwork='/germany/'+locale+'/living/birth-procedures-germany/';
    const calls=[];
    const handler=async route=>{
      if(route.request().method()!=='POST')return route.abort();
      const form=await new Response(route.request().postDataBuffer(),{headers:{'Content-Type':route.request().headers()['content-type']}}).formData();
      const question=form.get('question');
      const sources=JSON.parse(form.get('sources'));
      calls.push({question,sources});
      if(question.includes('[JCONNECT_ARTICLE_SELECTION]')){
        // The live model selected/cited just one guide in the reported regression.
        const id=catalogueId(sources,/ドイツで妊娠・出産する日本人へ|Pregnancy and childbirth in Germany/i);
        return route.fulfill({json:{ok:true,result:{answer:JSON.stringify([id]),sources:[]}},headers:{'Access-Control-Allow-Origin':'*'}});
      }
      return route.fulfill({json:{ok:true,result:{answer:'Maternity protection test answer',sources:[{url:mainGuide}]}},headers:{'Access-Control-Allow-Origin':'*'}});
    };
    await page.route('https://script.google.com/**',handler);
    try {
      await page.goto('/germany/'+locale+'/');
      const search=page.locator('[data-jc-ai-search]');
      for (const query of ['産休','Mutterschutz','maternity leave']) {
        await search.locator('textarea').fill(query);
        await search.locator('button[type=submit]').click();
        await expect(search.locator('.jcr-answer-text')).toHaveText('Maternity protection test answer');
        const cards=await search.locator('.jcr-result').evaluateAll(nodes=>nodes.map(node=>({url:node.querySelector('.jcr-result-title').getAttribute('href'),cited:!!node.querySelector('.jcr-cited')})));
        expect(cards.some(card=>card.url===mainGuide && card.cited)).toBe(true);
        expect(cards.some(card=>card.url===paperwork && !card.cited)).toBe(true);
        expect(cards.some(card=>/birth-day-germany|christmas/.test(card.url))).toBe(false);
        const answerCall=calls.at(-1);
        const source=answerCall.sources.find(source=>new URL(source.url,canonicalOrigin).pathname===paperwork);
        expect(source).toBeTruthy();
        expect(source.text).toMatch(/Mutterschutz|maternity protection|産前産後保護/i);
        expect(source.text.length).toBeLessThanOrEqual(6000);
      }
      expect(calls).toHaveLength(6);
    } finally { await page.unroute('https://script.google.com/**',handler); }
  }
});

test('header bookmark menu and My J-Connect find saved articles by category or keyword', async ({ page }) => {
  await mockEndpoint(page);
  await page.addInitScript(({ a, b }) => localStorage.setItem('jconnectLivingSavedArticles', JSON.stringify([a, b])), { a: registration, b: health });
  await page.goto('/germany/ja/living/');
  const trigger = page.getByRole('button', { name: /ブックマークを開く/ });
  await expect(trigger).toHaveAttribute('aria-label', 'ブックマークを開く（2件）');
  const unsavedIndex = await page.locator('[data-living-save]').evaluateAll(buttons => buttons.findIndex(button => button.getAttribute('aria-pressed') === 'false' && button.offsetWidth > 0));
  const unsaved = page.locator('[data-living-save]').nth(unsavedIndex);
  await unsaved.click();
  await expect(trigger).toHaveAttribute('aria-label', 'ブックマークを開く（3件）');
  await unsaved.click();
  await expect(trigger).toHaveAttribute('aria-label', 'ブックマークを開く（2件）');
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'ブックマーク', exact: true });
  await expect(panel.getByRole('link', { name: /健康保険/ })).toBeVisible();
  await expect(panel.locator('.jcr-article-thumbnail')).toHaveCount(2);
  await panel.getByRole('link', { name: /My J-Connectで管理/ }).click();
  const sections = page.locator('.jcr-my-grid > section');
  await expect(sections.first()).toHaveAttribute('aria-labelledby', 'jcr-saved-title');
  await expect(page.locator('[data-jcr-saved] .jcr-article-thumbnail')).toHaveCount(2);
  await page.getByRole('searchbox', { name: 'ブックマークを検索' }).fill('健康保険');
  await expect(page.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(1);
  await expect(page.locator('[data-jcr-saved] a')).toHaveAttribute('href', health);
  await page.getByRole('searchbox', { name: 'ブックマークを検索' }).fill('');
  await page.getByLabel('並べ替え', { exact: true }).selectOption('oldest');
  await expect(page.locator('[data-jcr-saved] a').first()).toHaveAttribute('href', registration);
  await page.locator('[data-jcr-saved-sections] [data-section=living]').click();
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

test('English My J-Connect finds saved articles by both published titles', async ({ page }) => {
  const savedKey = 'jconnectLivingSavedArticles';
  const arrival = '/germany/ja/living/routes/new-arrival/';
  const englishArrival = '/germany/en/living/routes/new-arrival/';
  await page.addInitScript(({ key, paths }) => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    localStorage.setItem(key, JSON.stringify(paths));
  }, { key: savedKey, paths: [arrival, health] });
  await page.goto(englishMy);

  const saved = page.getByRole('region', { name: 'Bookmarks' });
  const search = saved.getByRole('searchbox', { name: 'Search bookmarks' });
  const category = saved.getByRole('button', { name: /Living in Germany/ });
  const articles = saved.locator('.jcr-saved-row');
  await expect(category).toBeEnabled();
  await category.click();
  await expect(articles).toHaveCount(2);

  const article = saved.getByRole('link', { name: 'New to Germany | Living' });
  await search.fill('New to Germany | Living');
  await expect(articles).toHaveCount(1);
  await expect(article).toHaveAttribute('href', englishArrival);

  await page.setViewportSize({ width: 360, height: 800 });
  await search.fill('初めてドイツに来た人');
  await expect(articles).toHaveCount(1);
  await expect(article).toHaveAttribute('href', englishArrival);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), savedKey)).toEqual([arrival, health]);
  await article.click();
  await expect(page).toHaveURL(new RegExp(englishArrival + '$'));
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
  const sources = dialog.locator('.jcr-answer-text + .jcr-explanation-sources');
  await expect(sources.getByRole('heading', { name: '出典', exact: true })).toBeVisible();
  await expect(sources.getByRole('link', { name: await page.locator('main h1').innerText(), exact: true })).toHaveAttribute('href', health);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('公的医療保険（GKV）');
  assertChatRequest(requests[0], 'ja', health);
  await dialog.getByRole('button', { name: '解説を閉じる' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(term.locator('xpath=ancestor::p[1]')).toBeFocused();
});

test('English reader tools share saved articles and cite the displayed English article for a contextual explanation', async ({ page }) => {
  const requests = await mockEndpoint(page, true, 'en');
  await page.goto(englishHealth);
  const save = page.getByRole('button', { name: 'Save this article', exact: true });
  await expect(save).toBeVisible();
  await expect(page.locator('.jcr-article-actions a[href="' + englishMy + '"]')).toBeVisible();
  await save.click();
  await expect(page.getByRole('button', { name: 'Remove from saved articles', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jconnectLivingSavedArticles')))).toEqual([health]);

  const term = page.locator('.article-body strong').filter({ hasText: 'statutory health insurance (GKV)' }).first();
  await term.scrollIntoViewIfNeeded();
  await term.evaluate(element => {
    const range = document.createRange(); range.selectNodeContents(element);
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
  });
  const trigger = page.getByRole('button', { name: 'Get an AI explanation of the selected text' });
  await expect(trigger).toBeVisible();
  expect(requests).toHaveLength(0);
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'AI explanation of the selected text' });
  await expect(dialog.getByRole('button', { name: 'Close explanation' })).toBeFocused();
  await expect(dialog.locator('blockquote')).toContainText('statutory health insurance (GKV)');
  await expect(dialog.locator('.jcr-answer-text')).toHaveText('This answer is based on the article.');
  const citation = dialog.locator('.jcr-explanation-sources').getByRole('link');
  await expect(citation).toHaveAttribute('href', englishHealth);
  expect(requests).toHaveLength(1);
  expect(formField(requests[0], 'question')).toContain('statutory health insurance (GKV)');
  const sources = assertChatRequest(requests[0], 'en', englishHealth);
  expect(sources).toHaveLength(1);
  expect(sources[0].text).toMatch(/statutory health insurance \(GKV\)/i);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  const paragraph = term.locator('xpath=ancestor::p[1]');
  await expect(paragraph).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(paragraph).not.toHaveAttribute('tabindex');

  await page.goto(health);
  await expect(page.getByRole('button', { name: '記事の保存を解除する', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('English bread guide citation stays in the narrow explanation panel and opens the English article', async ({ page }) => {
  const bread = '/germany/en/living/germany-bread-guide/';
  const mockedTitle = 'German Bread Guide: How to Identify, Taste and Enjoy 12 Common Types';
  await mockEndpoint(page, true, 'en', () => ({
    sources: [{ title: mockedTitle, url: bread }]
  }));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(bread + '?selection-test=1');
  const title = await page.locator('main h1').innerText();
  const dialog = await explainEnglishSelection(page);
  const sources = dialog.locator('.jcr-answer-text + .jcr-explanation-sources');
  await expect(sources.getByRole('heading', { name: 'Sources', exact: true })).toBeVisible();
  const link = sources.getByRole('link', { name: title, exact: true });
  await expect(link).toHaveAttribute('href', bread);
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const navigation = page.waitForNavigation();
  await link.click();
  const response = await navigation;
  expect(response.ok()).toBe(true);
  await expect(page).toHaveURL(new RegExp(bread + '$'));
  await expect(page.locator('main h1')).toHaveText(title);
});

for (const [label, responseSources] of [
  ['empty sources', () => ({ sources: [] })],
  ['missing sources', () => ({})],
  ['only unrelated or external sources', () => ({
    sources: [
      { title: 'Unrelated', url: '/germany/en/living/anmeldung-guide/' },
      { title: 'External', url: 'https://example.com' + englishHealth },
      { title: 'Other edition', url: health }
    ]
  })]
]) {
  test(`selection explanation preserves its body and layout with ${label}`, async ({ page }) => {
    await mockEndpoint(page, true, 'en', responseSources);
    await page.goto(englishHealth);
    const dialog = await explainEnglishSelection(page);
    await expect(dialog.locator('.jcr-answer-text')).toHaveText('This answer is based on the article.');
    await expect(dialog.locator('.jcr-answer-text + .jcr-muted')).toBeVisible();
    await expect(dialog.locator('.jcr-explanation-sources')).toHaveCount(0);
  });
}

async function explainEnglishSelection(page) {
  const paragraph = page.locator('.article-body p').filter({ hasText: /[a-z]{6}/i }).first();
  await paragraph.scrollIntoViewIfNeeded();
  await paragraph.evaluate(element => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let text = walker.nextNode();
    while (text && text.length < 6) text = walker.nextNode();
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, Math.min(20, text.length));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.getByRole('button', { name: 'Get an AI explanation of the selected text' }).click();
  return page.getByRole('dialog', { name: 'AI explanation of the selected text' });
}

test('My J-Connect preserves bookmarks and backs up existing checklist data', async ({ page }) => {
  await mockEndpoint(page);
  await page.goto(health);
  await page.evaluate(path => localStorage.setItem('jconnectLivingSavedArticles', JSON.stringify([path])), registration);
  await page.getByRole('button', { name: '記事を保存する', exact: true }).click();
  // Seed a pre-existing article checklist record: the header no longer creates these.
  await page.evaluate(path => localStorage.setItem('jconnectMyTasksV1', JSON.stringify([{id: 'article:' + path, title: '既存の記事チェックリスト', url: path, due: '', done: false}])), health);
  await expect(page.locator('.article-header').getByRole('button', { name: /チェックリストに追加/ })).toHaveCount(0);
  await page.locator('.jcr-article-actions').getByRole('link', { name: /My J-Connect/ }).click();
  await expect(page.locator('[data-jcr-tasks], [data-jcr-task-form]')).toHaveCount(0);
  await expect(page.locator('[data-jcr-saved] a[href="' + registration + '"]')).toBeVisible();
  await expect(page.locator('[data-jcr-saved] a[href="' + health + '"]')).toBeVisible();
  await expect(page.locator('[data-jcr-saved] a[href="' + health + '"]')).toContainText('健康保険');
  await page.locator('.header-category-trigger').click();
  await expect(page.locator('.category-dropdown a[href="' + my + '"]')).toHaveCount(0);
  const ribbon = await page.locator('.header-nav [data-nav-label]').allTextContents();
  const menu = await page.locator('.category-dropdown a span:not([aria-hidden])').allTextContents();
  expect(menu).toEqual(['AIツール', ...ribbon.map(text => text.trim()), 'このサイトについて']);
  await page.locator('.header-category-trigger').click();
  await page.getByRole('button', {name:'プロフィール・ログイン',exact:true}).click();
  await expect(page.locator('.jcr-profile-menu a[href="' + my + '"]')).toBeVisible();
  await page.locator('.jcr-profile-menu').getByRole('link', {name:'見た目の設定',exact:true}).click();
  await page.locator('select[data-settings-key=theme]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.locator('select[data-settings-key=theme]').selectOption('light');
  await expect(page.locator('.settings-feature-item')).toHaveCount(7);
  await page.locator('select[data-settings-key=accent]').selectOption('violet');
  await expect(page.locator('html')).toHaveAttribute('data-jcr-accent','violet');
  await page.locator('[data-settings-key=wallpaper] summary').click();
  await page.locator('[data-settings-key=wallpaper] [data-style-option=forest]').click();
  await expect(page.locator('html')).toHaveAttribute('data-wallpaper','forest');
  const basic=page.locator('.jcr-appearance-section').filter({has:page.getByRole('heading',{name:'基本設定',exact:true})});
  await expect(basic.locator('select')).toHaveCount(4);
  const playful=page.locator('.jcr-appearance-section').filter({has:page.getByRole('heading',{name:'遊び心のカスタマイズ',exact:true})});
  await expect(playful.locator('.settings-playful-quick select')).toHaveCount(3);
  const opacity=playful.locator('[data-settings-key=wallpaperOpacity]');
  await opacity.fill('25');
  await expect.poll(()=>page.locator('.jcr-wallpaper-layer').evaluate(el=>getComputedStyle(el).opacity)).toBe('0.125');
  await opacity.fill('100');
  await page.locator('select[data-settings-key=density]').selectOption('compact');
  await page.getByRole('button',{name:'🎲 ランダム',exact:true}).click();
  await expect(playful.locator('[data-settings-key=wallpaper] summary')).not.toContainText('なし');
  await expect(page.locator('select[data-settings-key=density]')).toHaveValue('compact');
  await expect(page.locator('select[data-settings-key=theme]')).toHaveValue('light');
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jcr-appearance-v1')).wallpaperOpacity)).toBeGreaterThanOrEqual(40);
  await page.getByRole('button',{name:'↺ 初期化',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-wallpaper','none');
  await expect(page.locator('select[data-settings-key=accent]')).toHaveValue('blue');
  await expect(page.locator('select[data-settings-key=density]')).toHaveValue('compact');
  await expect(opacity).toHaveValue('100');
  await page.locator('select[data-settings-key=density]').selectOption('comfortable');
  await page.goBack();
  await expect(page.getByRole('heading', {name:'バックアップ',exact:true})).toHaveCount(0);
  await page.getByRole('button', {name:'プロフィール・ログイン',exact:true}).click();
  await page.getByRole('button', {name:'ログイン・新規登録',exact:true}).click();
  await page.getByText('データ管理',{exact:true}).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'データをダウンロード' }).click();
  const download = await downloadPromise;
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.saved).toContain(health);
  expect(backup.tasks).toContainEqual({id:'article:' + health,title:'既存の記事チェックリスト',url:health,due:'',done:false});
  await page.locator('[data-jcr-import]').setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({version: 1, saved: [health,'https://example.com/unsafe/'], tasks: [{id:'restored',title:'移行したタスク',done:false,due:'',url:''}]})) });
  await expect(page.locator('.jcr-profile-data [role=status]')).toContainText('既存データを保持');
  await page.getByRole('button', {name:'閉じる',exact:true}).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jconnectMyTasksV1')).map(task => task.id))).toContain('restored');
  await expect(page.locator('[data-jcr-saved] a')).toHaveCount(2);
});

test('seasonal backgrounds preserve contrast and persist on public detail pages in both themes', async ({ page }) => {
  await mockEndpoint(page);
  await page.goto(home);
  await page.getByRole('button',{name:'プロフィール・ログイン',exact:true}).click();
  await page.locator('.jcr-profile-menu').getByRole('link',{name:'見た目の設定',exact:true}).click();
  const picker=page.locator('[data-settings-key=wallpaper]');
  await picker.locator('summary').click();
  await picker.locator('[data-wallpaper-group=seasonal]').click();
  await expect(picker.locator('[data-style-option]')).toHaveCount(6);
  await picker.locator('[data-style-option=newyear-fireworks]').click();
  await expect(page.locator('html')).toHaveAttribute('data-wallpaper','newyear-fireworks');
  const check=async (target,detail=false)=>{
    await page.goto(target);
    await expect(page.locator('html')).toHaveAttribute('data-wallpaper','newyear-fireworks');
    await expect.poll(()=>page.locator('.jcr-wallpaper-layer').evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('data:image/svg+xml');
    if(detail){
      await expect(page.locator('main.public-detail-page')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
      await expect.poll(()=>page.locator('.public-detail-shell').evaluate(el=>getComputedStyle(el).backgroundColor)).toContain('0.94');
    }else{
      await expect.poll(()=>page.locator('main').first().evaluate(el=>getComputedStyle(el).backgroundColor)).toContain('0.94');
    }
    const surface=page.locator(detail?'.public-detail-shell':'main').first();
    await expect.poll(()=>surface.evaluate(el=>parseFloat(getComputedStyle(el).paddingLeft))).toBeGreaterThanOrEqual(10);
    await expect.poll(()=>surface.evaluate(el=>getComputedStyle(el).boxShadow)).not.toBe('none');
    await expect(surface).toHaveCSS('filter','none');
  };
  await check(home);
  await check('/germany/ja/learn-german/cafe-restaurant-phrases/');
  await check(fixtureCommunityDetailPath,true);
  const job=activeJobs[0];
  if(job) await check(job.detail_url||'/germany/ja/jobs/detail/?id='+encodeURIComponent(job.id),true);
  await page.getByRole('button',{name:'ダークモードに切り替え'}).click();
  await check(home);
  await check(fixtureCommunityDetailPath,true);
  await check('/germany/en/learn-german/cafe-restaurant-phrases/');
  await page.setViewportSize({width:360,height:800});
  await check('/germany/ja/learn-german/cafe-restaurant-phrases/');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await check(home);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  // With the background disabled, the original desktop home layout is unchanged.
  await page.setViewportSize({width:1440,height:960});
  await page.evaluate(()=>localStorage.removeItem('jcr-appearance-v1'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-wallpaper','none');
  await expect(page.locator('main.home-editorial')).toHaveCSS('padding-left','0px');
  await expect(page.locator('main.home-editorial')).toHaveCSS('box-shadow','none');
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
  await expect(page.locator('[data-jcr-saved-sections] button')).toHaveCount(6);
  await expect(page.locator('.jcr-task')).toHaveCount(0);
  expect(await page.locator('[data-jc-my]').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(page.getByRole('button', {name:'プロフィール・ログイン',exact:true})).toBeInViewport({ratio:1});
  await page.getByRole('button', {name:'プロフィール・ログイン',exact:true}).click();
  await page.locator('.jcr-profile-menu').getByRole('link', {name:'見た目の設定',exact:true}).click();
  const appearance = page.locator('main [data-appearance-panel]');
  await expect(appearance.locator('[data-settings-key="theme"]')).toBeVisible();
  expect(await appearance.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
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
