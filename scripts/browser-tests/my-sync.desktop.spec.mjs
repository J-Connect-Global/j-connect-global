import {test, expect} from '@playwright/test';
import {randomUUID, createHash} from 'node:crypto';
import {database} from '../test-support/my-sync-db.mjs';

const my = '/germany/ja/my/';
const article = '/germany/ja/living/anmeldung-guide/';
const provider = 'https://jctesting.supabase.co';
const config = {url:provider, publishableKey:'sb_publishable_testonly'};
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
      if (url.pathname === '/auth/v1/token') {
        const {auth_code,code_verifier} = req.postDataJSON();
        expect(createHash('sha256').update(code_verifier).digest('base64url')).toBe(codes.get(auth_code));
        codes.delete(auth_code);
        const claims = await backend.session(uid);
        const exp = Math.floor(Date.now()/1000)+3600;
        const token = ['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',Buffer.from(JSON.stringify({...claims,exp})).toString('base64url'),'dGVzdA'].join('.');
        users.set(token, claims);
        return route.fulfill({headers,json:{access_token:token,token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:randomUUID(),
          user:{id:uid,email:'reader@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{provider:'google'},user_metadata:{},identities:[]}}});
      }
      if (url.pathname === '/auth/v1/logout') return route.fulfill({status:204,headers});
      const who = users.get(req.headers().authorization?.replace('Bearer ',''));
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
    await page.locator('[data-sync-consent]').check();
    await page.getByRole('button',{name:'Googleでログイン'}).click();
    await expect(page.locator('[data-jcr-account] [role=status]')).toHaveText('同期済み');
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
    await login(phone);
    await expect(phone.locator('[data-jcr-tasks] input[type=text]')).toHaveValue('予約する');
    await expect(phone.locator('[data-jcr-tasks] input[type=date]')).toHaveValue('2026-12-10');
    await expect(phone.locator('[data-jcr-saved] a')).toHaveAttribute('href',article);
    // Keep an in-progress mobile title edit while the desktop saves another field.
    const editor = phone.locator('[data-jcr-tasks] input[type=text]');
    await editor.fill('予約の確認');
    await pc.locator('[data-jcr-tasks] input[type=date]').fill('2026-12-12');
    await pc.locator('[data-jcr-tasks] input[type=date]').blur();
    await synced(pc);
    await resume(phone);
    await expect.poll(() => phone.evaluate(() => JSON.parse(localStorage.getItem('jcr:user:' + localStorage.getItem('jcr:owner') + ':snapshot')).items['t:task1'].fields.due)).toBe('2026-12-12');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('予約の確認');
    await editor.blur();
    await synced(phone);
    await resume(pc);
    await expect(pc.locator('[data-jcr-tasks] input[type=text]')).toHaveValue('予約の確認');
    await phoneContext.setOffline(true);
    await phone.locator('[data-jcr-tasks] input[type=date]').fill('2026-12-18');
    await phone.locator('[data-jcr-tasks] input[type=date]').blur();
    await pc.locator('[data-jcr-tasks] input[type=checkbox]').check();
    await synced(pc);
    await phoneContext.setOffline(false);
    await synced(phone);
    await resume(pc);
    await expect(pc.locator('[data-jcr-tasks] input[type=date]')).toHaveValue('2026-12-18');
    await expect(phone.locator('[data-jcr-tasks] input[type=checkbox]')).toBeChecked();
    await expect(phone.locator('[data-jcr-progress]')).toHaveAttribute('value','1');
    await phoneContext.setOffline(true);
    await phone.locator('[data-jcr-tasks] input[type=text]').fill('オフラインの編集');
    await phone.locator('[data-jcr-tasks] input[type=text]').blur();
    await pc.locator('[data-jcr-tasks] button.jcr-remove').click();
    await synced(pc);
    await phoneContext.setOffline(false);
    await expect(phone.locator('[data-jcr-tasks] input[type=text]')).toHaveCount(0);
    await phone.locator('[data-jcr-saved] button.jcr-remove').click();
    await synced(phone);
    await resume(pc);
    await expect(pc.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(0);
    await phone.getByRole('button',{name:'ログアウト',exact:true}).click();
    await expect(phone.getByRole('button',{name:'Googleでログイン'})).toBeVisible();
    await login(phone);
    await expect(phone.locator('[data-jcr-saved] .jcr-saved-row')).toHaveCount(0);
    pc.once('dialog',d => d.accept());
    await pc.getByRole('button',{name:'アカウント削除'}).click();
    await expect(pc.getByRole('button',{name:'Googleでログイン'})).toBeVisible();
    // Original guest data was never overwritten by the cloud projection.
    await expect(pc.locator('[data-jcr-tasks] input[type=text]')).toHaveValue('予約する');
    await resume(phone);
    await expect(phone.getByRole('button',{name:'Googleでログイン'})).toBeVisible();
    expect((await backend.db.query('select count(*)::int as n from auth.users')).rows[0].n).toBe(0);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await Promise.all(contexts.map(c=>c.close())); await backend.db.close(); }
});

test('previously visited My page reopens offline and retains guest edits', async ({page,context}) => {
  await page.goto(my);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#jcr-task-title').fill('オフラインの手続き');
  await page.locator('[data-jcr-task-form] button').click();
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('[data-jcr-tasks] input[type=text]')).toHaveValue('オフラインの手続き');
});
