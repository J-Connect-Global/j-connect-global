import { test, expect } from '@playwright/test';
import { openRoute } from './support.mjs';

for (const lang of ['ja', 'en']) {
  test(lang + ' · open the section that changed since following a guide', async ({page}) => {
    const base = '/germany/' + lang + '/';
    const my = base + 'my/#my-updates';
    const key = 'jcr:guest:reader-updates-v1';
    const label = lang === 'ja' ? '+ 転入届' : '+ Residence registration';
    const reviewed = lang === 'ja' ? '確認済みにする' : 'Mark reviewed';
    const guide = base + 'living/anmeldung-guide/';
    const requests = [];
    page.on('request', request => {
      if (request.url().includes('-sections.json')) requests.push(request.url());
    });
    await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
    await openRoute(page, my);
    const panel = page.locator('#my-updates');
    const row = panel.locator('.jcu-item');
    const links = row.locator('a[href*="#"]');
    const click = async control => {
      await control.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await control.click();
    };
    await click(panel.getByRole('button',{name:label,exact:true}));
    await expect(row).toHaveCount(1);
    await expect(links).toHaveCount(0);
    const index = new URL('/assets/data/living-updates/'+lang+'-sections.json', page.url()).href;
    expect(requests).toEqual([index]);
    // Simulate an earlier edition in this ephemeral browser, keeping the live guide intact.
    const [id,title] = await page.evaluate(({key,lang})=>{
      const data = JSON.parse(localStorage.getItem(key));
      const saved = data.registration[lang];
      const section = saved.sections[1];
      saved.hash = section[2] = '0'.repeat(20);
      localStorage.setItem(key,JSON.stringify(data));
      return section.slice(0,2);
    },{key,lang});
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(links).toHaveCount(1);
    await expect(links).toHaveText(title);
    await expect(links).toHaveAttribute('href',guide+'#'+encodeURIComponent(id));
    expect(requests).toEqual([index,index]);
    await click(links);
    await expect(page).toHaveURL(guide+'#'+encodeURIComponent(id));
    const heading=page.locator('.article-body h2[id="'+id+'"]');
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText(title);
    await page.goto(my,{waitUntil:'domcontentloaded'});
    await expect(links).toHaveCount(1);
    await click(row.getByRole('button',{name:reviewed,exact:true}));
    await expect(links).toHaveCount(0);
    await expect(row).toContainText(lang==='en'?'Unchanged':'変更なし');
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(row).toContainText(lang==='en'?'Unchanged':'変更なし');
    expect(requests).toEqual([index,index,index]);
  });
}
