import { expect, test } from '@playwright/test';
import { openRoute } from './support.mjs';

test('My rebinds local follows on account changes without a reload', async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
  await openRoute(page, '/germany/en/my/#my-updates');
  const watch=page.getByRole('button',{name:'Watch for changes in this tab'});
  await watch.click();
  await page.getByRole('button',{name:'Stop watching'}).click();
  await expect(watch).toHaveAttribute('aria-pressed','false');
  const my = page.locator('#my-updates');
  const toggle = my.getByRole('button',{name:'+ Düsseldorf council',exact:true});
  const item = my.locator('.jcu-item');
  // The number of rows changes when switching account. Re-centre below the sticky header.
  const clickVisible = async control => {
    await control.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await control.click();
  };
  await clickVisible(toggle);
  await expect(item).toHaveCount(1);
  const switchTo = owner => page.evaluate(id=>{
    if (id) localStorage.setItem('jcr:owner',id);
    else localStorage.removeItem('jcr:owner');
    window.dispatchEvent(new Event('jcr-personal-changed'));
  },owner);
  await switchTo('local-test');
  await expect(item).toHaveCount(0);
  await clickVisible(toggle);
  await expect(item).toHaveCount(1);
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('jcr:user:local-test:reader-updates-v1'))).toContain('duesseldorf');
  await clickVisible(item.getByRole('button',{name:'Unfollow',exact:true}));
  await expect(item).toHaveCount(0);
  await switchTo('');
  await expect(item).toHaveCount(1);
});

for (const [path,heading] of [
  ['living/georgia-travel-guide/', /local transportation/i],
  ['events/neuss-christmas-markets-2026-guide/', /Getting around/i],
]) {
  test('English public transport suggestions keep the original heading on '+path, async ({page})=>{
    await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
    await openRoute(page, '/germany/en/'+path);
    const interests=page.locator('#trip-interests');
    await interests.locator('summary').click();
    await interests.getByRole('button',{name:'Public transport'}).click();
    await interests.getByRole('link',{name:heading}).click();
    await expect(page.locator('.article-body h2:target')).toHaveText(heading);
  });
}

for (const lang of ['ja', 'en']) {
  const base = '/germany/' + lang + '/';
  const en = lang === 'en';
  const unfollow = en ? 'Unfollow' : 'フォローを解除';

  test(lang + ' · public transport finds the Bremen train home and links to the heading', async ({page})=>{
    await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
    await openRoute(page, base+'living/bremen-weekend-trip/');
    const interests=page.locator('#trip-interests');
    await interests.locator('summary').click();
    const transit=interests.getByRole('button',{name:en?'Public transport':'公共交通'});
    await transit.click();
    await expect(interests.getByRole('link',{name:en?/Hauptbahnhof/i:/中央駅/})).toBeVisible();
    const result=interests.getByRole('link',{name:en?/train home/i:/帰りの列車/});
    await expect(result).toBeVisible();
    await result.click();
    await expect(page.locator('.article-body h2:target')).toHaveText(en?/train home/i:/帰りの列車/);
  });

  test(lang + ' · keep the family date on the device and review only changes for that visit', async ({page})=>{
    await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
    await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
    const path=base+'events/nrw-christmas-market-day-trips-2026/';
    await openRoute(page,path+'#visit-planner');
    const plan=page.locator('#visit-planner');
    const click=async locator=>{
      await locator.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await locator.click();
    };
    await plan.locator('input[type=date]').fill('2026-12-31');
    await click(plan.getByRole('button',{name:/20時到着|Arriving at 20/}));
    await click(plan.locator('.jcp-follow'));
    await click(plan.locator('.jcu-status a'));
    await expect(page).toHaveURL(base+'my/#my-updates');
    const item=page.locator('#my-updates .jcu-item');
    await expect(item.locator('a').first()).toHaveAttribute('href',path);
    await expect(item).toContainText('2026-12-31 20:00');
    await expect(item).toContainText(en?'Unchanged':'変更なし');
    await page.evaluate(lang=>{
      const key='jcr:guest:reader-updates-v1';
      const data=JSON.parse(localStorage.getItem(key));
      const row=data['nrw-winter'][lang].visit.rows.find(r=>r.key==='port');
      row.end=21;row.status='match';
      localStorage.setItem(key,JSON.stringify(data));
    },lang);
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(item).toContainText(/21:00 → .*20:00/);
    await click(item.getByRole('button',{name:en?'Mark reviewed':'確認済みにする'}));
    await expect(item).toContainText(en?'Unchanged':'変更なし');
    await expect(item).toContainText('2026-12-31 20:00');
    await expect(item).not.toContainText('→');
  });

  test(lang + ' · news omits the regional panel while My preserves council follows', async ({page}) => {
    for (const route of ['events/', 'events/news/germany-january-2027-changes/']) {
      await openRoute(page, base + route);
      await page.waitForLoadState('load');
      await expect(page.locator('#local-fees')).toHaveCount(0);
      await expect(page.getByText(en ? 'Local follow-up · Düsseldorf fees and decisions' : '地域の続報 ｜ デュッセルドルフ市の料金と決定の経緯', {exact:true})).toHaveCount(0);
    }
    await openRoute(page, base + 'my/#my-updates');
    const my = page.locator('#my-updates');
    const toggle = my.getByRole('button', {name: en ? '+ Düsseldorf council' : '+ デュッセルドルフの市政', exact:true});
    await toggle.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await toggle.click();
    const item = my.locator('.jcu-item');
    await expect(item.locator('a').first()).toHaveAttribute('href', base + 'events/');
    await expect(item).toContainText(en ? 'Unchanged' : '変更なし');
    await item.getByRole('button', { name: unfollow, exact: true }).click();
    await expect(my.locator('.jcu-status')).toContainText(en ? 'Unfollowed' : '解除しました');
    await expect(item).toHaveCount(0);
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(toggle).toBeVisible();
    await expect(item).toHaveCount(0);
  });

  test(lang + ' · plan visits on fixed dates and track both guides on the same device', async ({page}) => {
    const trip = 'events/cologne-christmas-markets-2026-guide/';
    const registration = 'living/anmeldung-guide/';
    const planner = page.locator('#visit-planner');
    const follow = async () => {
      await planner.locator('.jcp-follow').click();
      await expect(planner.locator('.jcu-status a')).toHaveAttribute('href', base + 'my/#my-updates');
    };
    await openRoute(page, base + trip + '#visit-planner');
    const interests=page.locator('#trip-interests');
    await interests.locator('summary').click();
    const weather=interests.getByRole('button',{name:en?'Rainy day':'雨の日'});
    await weather.click();
    await expect(weather).toHaveAttribute('aria-pressed','true');
    await interests.locator('summary').click();
    await expect(planner.locator('.jcp')).toHaveAttribute('lang', lang);
    const date = planner.locator('input[type=date]');
    await date.fill('2026-12-25');
    await planner.getByRole('button', {name: /2026-12-26/}).click();
    await expect(date).toHaveValue('2026-12-26');
    await expect(planner.locator('.jcp-ok')).toHaveCount(2);
    await date.fill('2026-12-31');
    await planner.getByRole('button', { name: en ? 'Arriving at 20:00?' : '20時到着なら？', exact:true }).click();
    await expect(planner.locator('.jcp-ok')).toHaveCount(1);
    await expect(planner.locator("a[href^=\"#\"]").first()).toBeVisible();
    await planner.getByRole('button',{name:/最初に閉まる|closes first/}).click();
    await expect(planner).toContainText(en?'1 hour after arrival':'到着から1時間');
    await expect(planner.locator('.jcp-ok')).toContainText(en ? 'Heumarkt' : 'ホイマルクト');
    await follow();

    await openRoute(page, base + registration + '#visit-planner');
    await date.fill('2026-12-28');
    await expect(planner.locator('a[href*="service.berlin.de"]')).toHaveCount(1);
    await expect(planner.locator('a[href*="stadt.muenchen.de"]')).toHaveCount(1);
    await expect(planner.locator('a[href*="bonn.de"]')).toHaveCount(1);
    await expect(planner.locator('.jcp-card').first()).toContainText(en ? 'All nine centres are closed' : '9窓口とも休業');
    await planner.getByRole('button', { name: en ? /4 Jan 2027/ : /1月4日/ }).click();
    await expect(date).toHaveValue('2027-01-04');
    await expect(planner.locator('.jcp-ok')).toHaveCount(1);
    await expect(planner.locator('.jcp-ok')).toContainText(en ? 'Cologne' : 'ケルン');
    await follow();

    await planner.locator('.jcu-status a').click();
    const rows = page.locator('#my-updates .jcu-item');
    await expect(rows).toHaveCount(2);
    const registered = rows.filter({has: page.locator('a[href="' + base + registration + '"]')});
    await registered.getByRole('button', { name: unfollow, exact:true }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.locator('a').first()).toHaveAttribute('href', base + trip);
  });
}

for (const lang of ['ja','en']) {
  test(lang + ' · search original photos, compare blank forms and create an unsent board draft', async ({page})=>{
    // Keep the example visit inside the report window even after the 2026 season.
    await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
    await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
    const base='/germany/'+lang+'/';
    await openRoute(page,base+'living/travel/#photo-search');
    const photos=page.locator('#photo-search');
    await photos.locator('input').fill(lang==='ja'?'ゾウ':'elephants');
    await expect(photos.locator('.jcu-photos a')).toHaveCount(2);
    await photos.locator('input').fill(lang==='ja'?'木組み':'timber');
    await expect(photos.locator('.jcu-photos a[href*="strasbourg-weekend-trip"]')).toHaveCount(1);
    await openRoute(page,base+'living/elterngeld-guide-germany/#form-changes');
    await page.locator('#form-changes').getByRole('button',{name:'ab 01.09.2021'}).click();
    await expect(page.locator('#form-changes')).toContainText('GdB');
    await openRoute(page,base+'community/#access-reports');
    await expect(page.locator('#access-reports a[href*="jcVisit="]')).toHaveCount(18);
    await expect(page.locator('#access-reports a[href*="jcVisit=dus-"]')).toHaveCount(2);
    const report=page.locator('#access-reports a[href*="jcVisit=port-yes"]');
    await report.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await report.click();
    const card=page.locator('.jcu').first();
    await card.locator('input[type=date]').fill('2026-12-01');
    await card.locator('button').click();
    await expect(page.locator('#postForm textarea[name=body]')).toHaveValue(/JC-ACCESS port 2026-12-01 yes/);
    await expect(page.locator('#postForm input[name=contact_email_private]')).toHaveValue('');
  });
}

test('Community keeps the chat launcher in the action bar and off the cards', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  for (const locale of ['ja', 'en']) {
    await openRoute(page, '/germany/' + locale + '/community/');
    const launcher = page.locator('#jcChatWidget .jcw-launcher');
    await expect(launcher).toBeVisible({timeout: 10000});
    const bar = page.locator('.mobile-action-bar');
    await expect(bar).toBeVisible();
    await expect.poll(async () => {
      const [chat, actions, post] = await Promise.all([
        launcher.boundingBox(), bar.boundingBox(), bar.locator('.btn-primary').boundingBox()
      ]);
      if (!chat || !actions || !post) return false;
      return chat.y >= actions.y && chat.y + chat.height <= actions.y + actions.height + 1
        && chat.x >= post.x + post.width && chat.x + chat.width <= actions.x + actions.width;
    }).toBe(true);
    await expect(page.locator('#cards .save-button').first()).toBeVisible();
  }
});
