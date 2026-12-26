import {test, expect} from '@playwright/test';
import {randomUUID, createHash} from 'node:crypto';
import {database} from '../test-support/my-sync-db.mjs';

const my = '/germany/ja/my/';
const article = '/germany/ja/living/anmeldung-guide/';
const vacancy = '/germany/ja/jobs/detail/?id=a';
const savedJobUrl = '/germany/ja/jobs/a/';
const provider = 'https://jctesting.supabase.co';
const config = {url:provider, publishableKey:'sb_publishable_testonly',emailOtp:true};
const emailCode = '12345678';
const savedKey = 'jconnectLivingSavedArticles';
const tasksKey = 'jconnectMyTasksV1';

test('desktop and mobile sync edits through PostgreSQL and survive offline deletion conflicts', async ({browser, baseURL}) => {
  test.setTimeout(110000);
  const backend = await database();
  const uid = randomUUID();
  const users = new Map(), codes = new Map();
  const contexts = [];
  async function device(mobile) {
    const context = await browser.newContext({baseURL, serviceWorkers:'block',
      viewport:mobile ? {width:390,height:844} : {width:1440,height:960}, isMobile:mobile, hasTouch:mobile});
    contexts.push(context);
    const page = await context.newPage();
    await context.route('**/assets/data/my-sync.json', route => route.fulfill({json:config}));
    await context.route(provider + '/**', async route => {
      const req = route.request(), url = new URL(req.url());
      const headers = {'access-control-allow-origin':new URL(baseURL).origin, 'access-control-allow-headers':'*'};
      if (req.method() === 'OPTIONS') return route.fulfill({status:200, headers});
      if (url.pathname === '/auth/v1/authorize') {
        expect(url.searchParams.get('provider')).toBe('google');
        expect(url.searchParams.get('code_challenge_method').toLowerCase()).toBe('s256');
        const code = randomUUID();
        codes.set(code,url.searchParams.get('code_challenge'));
        return route.fulfill({status:302,headers:{location:url.searchParams.get('redirect_to')+'?code='+code}});
      }
      if (url.pathname === '/auth/v1/otp') {
        expect(req.postDataJSON().email).toBe('reader@example.invalid');
        return route.fulfill({headers,json:{}});
      }
      if (url.pathname === '/auth/v1/verify' && req.postDataJSON().token !== emailCode) {
        return route.fulfill({status:403,headers,json:{message:'Invalid code',code:'otp_expired'}});
      }
      if (url.pathname === '/auth/v1/token' || url.pathname === '/auth/v1/verify') {
        if(url.pathname === '/auth/v1/token'){
          const {auth_code,code_verifier} = req.postDataJSON();
          expect(createHash('sha256').update(code_verifier).digest('base64url')).toBe(codes.get(auth_code));
          codes.delete(auth_code);
        }
        const claims = await backend.session(uid);
        const exp = Math.floor(Date.now()/1000)+3600;
        const token = ['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',Buffer.from(JSON.stringify({...claims,exp})).toString('base64url'),'dGVzdA'].join('.');
        users.set(token, claims);
        return route.fulfill({headers,json:{access_token:token,token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:randomUUID(),
          user:{id:uid,email:'reader@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{provider:'google'},user_metadata:{},identities:[]}}});
      }
      if (url.pathname === '/auth/v1/logout') return route.fulfill({status:204,headers});
      const who = users.get(req.headers().authorization?.replace('Bearer ',''));
      if (url.pathname === '/auth/v1/user' && who) return route.fulfill({headers,json:{id:uid,email:'reader@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},identities:[]}});
      try {
        if (url.pathname.endsWith('/my_jconnect_consent')) {
          await backend.as(who,'select public.my_jconnect_consent($1)',[req.postDataJSON().policy]);
          return route.fulfill({status:204,headers});
        }
        if (url.pathname.endsWith('/my_jconnect_delete')) {
          await backend.as(who,'select public.my_jconnect_delete()');
          return route.fulfill({status:204,headers});
        }
        if (url.pathname.endsWith('/my_jconnect_sync')) {
          const {expected,document} = req.postDataJSON();
          const result = await backend.as(who,'select public.my_jconnect_sync($1,$2) as result',[expected,document]);
          return route.fulfill({headers,json:result});
        }
        return route.fulfill({status:404,headers});
      } catch (error) { return route.fulfill({status:403,headers,json:{code:error.code,message:error.message}}); }
    });
    await page.goto(my);
    await page.getByRole('button',{name:'拒否する'}).click();
    return {context,page};
  }
  async function login(page) {
    await page.getByRole('button',{name:'プロフィール・ログイン',exact:true}).click();
    await page.getByRole('button',{name:'ログイン・新規登録',exact:true}).click();
    await page.locator('[data-sync-consent]').check();
    await page.getByRole('button',{name:'Googleでログイン'}).click();
    await expect(page.locator('[data-jcr-account] [role=status]')).toHaveText('同期済み');
  }
  async function emailLogin(page) {
    await page.getByRole('button',{name:'プロフィール・ログイン',exact:true}).click();
    await page.getByRole('button',{name:'ログイン・新規登録',exact:true}).click();
    await page.locator('[data-sync-consent]').check();
    await page.getByLabel('メールアドレス',{exact:true}).fill('reader@example.invalid');
    await page.getByRole('button',{name:'確認コードを送信',exact:true}).click();
    await page.getByLabel('確認コード',{exact:true}).fill('000000');
    await page.getByRole('button',{name:'確認してログイン',exact:true}).click();
    await expect(page.locator('[data-jcr-account] [role=status]')).toContainText('ログインできませんでした');
    expect(await page.evaluate(()=>localStorage.getItem('jcr-auth-v1'))).toBeNull();
    await page.getByLabel('確認コード',{exact:true}).fill(emailCode);
    await page.getByRole('button',{name:'確認してログイン',exact:true}).click();
    await expect(page.locator('[data-jcr-account] [role=status]')).toHaveText('同期済み');
    await page.getByRole('button',{name:'閉じる',exact:true}).click();
  }
  // Focus/visibility is a normal automatic refresh entry point, in addition to the poll timer.
  const resume = p => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const synced = p => expect(p.locator('[data-jcr-account] [role=status]')).toHaveText('同期済み');
  try {
    const {page:pc} = await device(false);
    await pc.evaluate(({savedKey,tasksKey,article}) => {
      localStorage.setItem(savedKey,JSON.stringify([article,article]));
      localStorage.setItem(tasksKey,JSON.stringify([{id:'task1',title:'予約する',due:'2026-12-10',done:false,url:''}]));
    },{savedKey,tasksKey,article});
    await login(pc);
    await expect(pc.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(1);
    const {context:phoneContext,page:phone} = await device(true);
    await emailLogin(phone);
    const readTasks = page => page.evaluate(async () => {
      const {readItems,TASKS} = await import('/assets/js/my-sync-store.js');
      return readItems(TASKS);
    });
    const editTask = (page, fields) => page.evaluate(async fields => {
      const {readItems,writeItems,TASKS} = await import('/assets/js/my-sync-store.js');
      writeItems(TASKS, fields ? readItems(TASKS).map(task => ({...task,...fields})) : []);
    }, fields);
    await expect.poll(() => readTasks(phone)).toEqual([{id:'task1',title:'予約する',due:'2026-12-10',done:false,url:''}]);
    await expect(phone.locator('[data-jcr-saved] a')).toHaveAttribute('href',article);
    // A user-selected image is resized and synchronized in the existing account document.
    await pc.getByRole('button',{name:'プロフィール・ログイン中',exact:true}).click();
    await pc.getByRole('button',{name:'プロフィール設定',exact:true}).click();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQImWNgYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg==','base64');
    await pc.locator('#jcr-profile-photo').setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:png});
    await expect(pc.locator('.jcr-profile-avatar img')).toHaveAttribute('src',/^data:image\/jpeg;base64,/);
    await synced(pc);
    await pc.getByRole('button',{name:'閉じる',exact:true}).click();
    await resume(phone);
    await expect(phone.locator('.jcr-profile-avatar img')).toHaveAttribute('src',/^data:image\/jpeg;base64,/);
    await phoneContext.setOffline(true);
    await editTask(phone,{due:'2026-12-18'});
    await editTask(pc,{done:true});
    await synced(pc);
    await phoneContext.setOffline(false);
    await synced(phone);
    await resume(pc);
    await expect.poll(() => readTasks(pc)).toEqual([{id:'task1',title:'予約する',due:'2026-12-18',done:true,url:''}]);
    await phoneContext.setOffline(true);
    await editTask(phone,{title:'オフラインの編集'});
    await editTask(pc,null);
    await synced(pc);
    await phoneContext.setOffline(false);
    await expect.poll(() => readTasks(phone)).toEqual([]);
    await phone.locator('[data-jcr-saved] button.jcr-remove').click();
    await synced(phone);
    await resume(pc);
    await expect(pc.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(0);
    // Import device-local job bookmarks even if this browser already completed guest migration.
    await pc.getByRole('button',{name:'プロフィール・ログイン中',exact:true}).click();
    await pc.locator('.jcr-profile-menu').getByRole('button',{name:'ログアウト',exact:true}).click();
    await expect(pc.getByRole('button',{name:'プロフィール・ログイン',exact:true})).toBeVisible();
    await pc.evaluate(() => localStorage.setItem('jconnect:germany:jobs:saved', '["a"]'));
    await pc.reload();
    await expect(pc.locator('#bookmarks-jobs + .jcr-saved-row a')).toHaveAttribute('href', savedJobUrl);
    await login(pc);
    await expect(pc.locator('[data-jcr-saved] a')).toHaveAttribute('href', savedJobUrl);
    await resume(phone);
    await expect(phone.locator('[data-jcr-saved] a')).toHaveAttribute('href', savedJobUrl);
    await phone.locator('[data-jcr-saved] button.jcr-remove').click();
    await synced(phone);
    await resume(pc);
    await expect(pc.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(0);
    await phone.getByRole('button',{name:'プロフィール・ログイン中',exact:true}).click();
    await phone.locator('.jcr-profile-menu').getByRole('button',{name:'ログアウト',exact:true}).click();
    await expect(phone.getByRole('button',{name:'プロフィール・ログイン',exact:true})).toBeVisible();
    await expect(phone.locator('.jcr-profile-avatar img')).toHaveCount(0);
    await login(phone);
    await expect(phone.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(0);
    await pc.getByRole('button',{name:'プロフィール・ログイン中',exact:true}).click();
    await pc.getByRole('button',{name:'プロフィール設定',exact:true}).click();
    pc.once('dialog',d => d.accept());
    await pc.getByRole('button',{name:'アカウント削除'}).click();
    await expect(pc.getByRole('button',{name:'プロフィール・ログイン',exact:true})).toBeVisible();
    // Original guest data was never overwritten by the cloud projection.
    await expect.poll(() => readTasks(pc)).toEqual([{id:'task1',title:'予約する',due:'2026-12-10',done:false,url:''}]);
    await resume(phone);
    await expect(phone.getByRole('button',{name:'プロフィール・ログイン',exact:true})).toBeVisible();
    expect((await backend.db.query('select count(*)::int as n from auth.users')).rows[0].n).toBe(0);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await Promise.all(contexts.map(c=>c.close())); await backend.db.close(); }
});

test('previously visited My page reopens offline and retains guest bookmark removals', async ({page,context}) => {
  await page.goto(my);
  await page.evaluate(({key,paths}) => { localStorage.setItem(key,JSON.stringify(paths)); },{key:savedKey,paths:[article,vacancy]});
  await page.reload();
  await expect(page.locator('[data-jcr-saved] a')).toHaveCount(2);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain("/my/offline.js");
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#bookmarks-jobs + .jcr-saved-row button').click();
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('[data-jcr-saved] a')).toHaveAttribute('href',article);
});

const callbackPath = '/assets/my-jconnect-auth.html';
const callbackLocaleKey = 'jcr-sync-language';
const callbackIntentKey = 'jcr-sync-policy';
const callbackPolicy = '2026-12-03';
const callbackCode = 'mock-authorization-code';
const callbackTrace = 'test-my-jconnect-callback-calls';
const callbackCopy = {
  en: {
    title: 'Google sign-in | My J-Connect',
    pending: 'Checking your Google sign-in…',
    back: 'Return to My J-Connect',
    error: 'We couldn’t sign you in. Return to My J-Connect in the browser you used to start signing in, then try again.'
  },
  ja: {
    title: 'Googleログイン | My J-Connect',
    pending: 'Googleログインを確認しています…',
    back: 'My J-Connectに戻る',
    error: 'ログインできませんでした。開始したブラウザでMy J-Connectに戻り、もう一度お試しください。'
  }
};

// Test the shared callback with a deterministic local module, never a real
// Google/Supabase sign-in or a request that could mutate an account.
async function mockCallback(page, {locale, intent = false}) {
  await page.addInitScript(({path, locale, intent, localeKey, intentKey, policy}) => {
    if (location.pathname !== path) return;
    if (locale !== null) sessionStorage.setItem(localeKey, locale);
    if (intent) sessionStorage.setItem(intentKey, policy);
  }, {path:callbackPath, locale, intent, localeKey:callbackLocaleKey, intentKey:callbackIntentKey, policy:callbackPolicy});
  await page.route('**/assets/js/my-sync-auth.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export const INTENT = ${JSON.stringify(callbackIntentKey)};
      export const POLICY = ${JSON.stringify(callbackPolicy)};
      function record(...call) {
        const key = ${JSON.stringify(callbackTrace)};
        const calls = JSON.parse(sessionStorage.getItem(key) || '[]');
        calls.push(call);
        sessionStorage.setItem(key, JSON.stringify(calls));
      }
      export async function configuration() { record('configuration'); return {}; }
      export async function clientFor() {
        record('clientFor');
        return {
          auth: {
            exchangeCodeForSession(code) {
              record('exchange', code);
              return new Promise(resolve => { window.completeCallbackMock = resolve; });
            },
            async signOut(options) { record('signOut', options); return {}; }
          },
          async rpc(name, payload) { record('rpc', name, payload); return {error:null}; }
        };
      }
    `
  }));
  // The destination is stubbed so no account page, SDK or cloud service is
  // contacted as a side effect of exercising the redirect.
  await page.route('**/germany/*/my/', route => route.fulfill({contentType:'text/html', body:'<!doctype html><title>My J-Connect</title>'}));
  await page.goto(`${callbackPath}?code=${callbackCode}&state=mock-state#mock-fragment`, {waitUntil:'commit'});
}

async function expectCallbackCopy(page, locale, status) {
  const copy = callbackCopy[locale];
  await expect(page).toHaveURL(/\/assets\/my-jconnect-auth\.html$/);
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page).toHaveTitle(copy.title);
  await expect(page.getByRole('status')).toHaveText(copy[status]);
  await expect(page.getByRole('link',{name:copy.back})).toHaveAttribute('href', `/germany/${locale}/my/`);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex,nofollow');
  await expect(page.locator('meta[name=referrer]')).toHaveAttribute('content','no-referrer');
}

for (const {locale, expected, label} of [
  {locale:'en',expected:'en',label:'English'},
  {locale:'ja',expected:'ja',label:'Japanese'},
  {locale:null,expected:'ja',label:'missing locale'},
  {locale:'fr',expected:'ja',label:'unsupported locale'}
]) {
  test(`shared My J-Connect callback localizes a missing sign-in intent for ${label}`, async ({page}) => {
    await mockCallback(page,{locale});
    await expectCallbackCopy(page,expected,'error');
    expect(await page.evaluate(key => sessionStorage.getItem(key),callbackTrace)).toBeNull();
  });
}

for (const locale of ['en','ja']) {
  test(`shared My J-Connect callback keeps ${locale} through a pending sign-in and successful return`, async ({page}) => {
    await mockCallback(page,{locale,intent:true});
    await page.waitForFunction(() => typeof window.completeCallbackMock === 'function');
    await expectCallbackCopy(page,locale,'pending');
    // The chosen language is captured before waiting for the sign-in result.
    await page.evaluate(({key,locale}) => {
      sessionStorage.setItem(key,locale === 'en' ? 'ja' : 'en');
      window.completeCallbackMock({error:null});
    }, {key:callbackLocaleKey,locale});
    await expect(page).toHaveURL(new RegExp(`/germany/${locale}/my/$`));
    const stored = await page.evaluate(({intent,locale,trace}) => ({
      intent:sessionStorage.getItem(intent), locale:sessionStorage.getItem(locale), calls:JSON.parse(sessionStorage.getItem(trace))
    }),{intent:callbackIntentKey,locale:callbackLocaleKey,trace:callbackTrace});
    expect(stored).toEqual({intent:null,locale:null,calls:[
      ['configuration'],['clientFor'],['exchange',callbackCode],['rpc','my_jconnect_consent',{policy:callbackPolicy}]
    ]});
  });
}

test('English My J-Connect callback localizes an unsuccessful provider exchange and signs out locally', async ({page}) => {
  await mockCallback(page,{locale:'en',intent:true});
  await page.waitForFunction(() => typeof window.completeCallbackMock === 'function');
  await expectCallbackCopy(page,'en','pending');
  await page.evaluate(() => window.completeCallbackMock({error:{message:'mock failure'}}));
  await expectCallbackCopy(page,'en','error');
  expect(await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)),callbackTrace)).toEqual([
    ['configuration'],['clientFor'],['exchange',callbackCode],['signOut',{scope:'local'}]
  ]);
});

test('English My J-Connect callback localizes and strips the URL before a delayed auth module loads', async ({page,baseURL}) => {
  await page.addInitScript(({path,localeKey,intentKey,policy}) => {
    if (location.pathname !== path) return;
    sessionStorage.setItem(localeKey,'en');
    sessionStorage.setItem(intentKey,policy);
  },{path:callbackPath,localeKey:callbackLocaleKey,intentKey:callbackIntentKey,policy:callbackPolicy});
  const unexpected = [];
  await page.route(url => url.origin !== new URL(baseURL).origin || url.pathname === '/assets/data/my-sync.json' || url.pathname.startsWith('/assets/js/vendor/supabase-'), route => {
    unexpected.push(route.request().url());
    return route.abort();
  });
  let releaseModule;
  const moduleGate = new Promise(resolve => { releaseModule = resolve; });
  let moduleRequested = false;
  await page.route('**/assets/js/my-sync-auth.js', async route => {
    moduleRequested = true;
    await moduleGate;
    await route.abort();
  });
  try {
    await page.goto(`${callbackPath}?code=${callbackCode}&state=mock-state#mock-fragment`,{waitUntil:'commit'});
    await expect.poll(() => moduleRequested).toBe(true);
    // Both the localized UI and URL cleanup must precede auth module loading.
    await expectCallbackCopy(page,'en','pending');
    expect(await page.evaluate(key => sessionStorage.getItem(key),callbackTrace)).toBeNull();
  } finally { releaseModule(); }
  await expectCallbackCopy(page,'en','error');
  expect(unexpected).toEqual([]);
});
