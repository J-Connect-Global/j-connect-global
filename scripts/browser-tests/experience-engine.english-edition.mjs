import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const [raw,css,engine,demo]=await Promise.all([
  fs.readFile('tools/experience-preview.html','utf8'),
  fs.readFile('assets/css/jconnect-experience.css','utf8'),
  fs.readFile('assets/js/jconnect-experience.js','utf8'),
  fs.readFile('tools/experience-preview.js','utf8')
]);
const html=raw.replace(/<link rel="stylesheet" href="[^"]+">/,'<style>'+css+'</style>')
 .replace('<script src="../assets/js/jconnect-experience.js"></script>','<script>'+engine+'</script>')
 .replace('<script src="experience-preview.js"></script>','<script>'+demo+'</script>');
async function preview(page) {
 await page.route('**/__experience-preview',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:html}));
 await page.goto('/__experience-preview');
}
const tabs=page=>page.locator('#tabs button');
for(const lang of ['ja','en']){
 test('Experience engine '+lang+': five seasons, timing, pixel output and cleanup',async({page},testInfo)=>{
  await page.clock.install({time:new Date('2027-01-02T10:00:00Z')});
  await page.clock.pauseAt(new Date('2027-01-02T10:00:01Z'));
  await preview(page);
  if(lang==='en')await page.locator('#language').evaluate(el=>el.click());
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  for(let i=0;i<5;i++){
   await tabs(page).nth(i).evaluate(el=>el.click());
   await page.locator('#experience button').evaluate(el=>el.click());
   const layer=page.locator('.jcx-layer'),title=page.locator('.jcx-greeting'),veil=page.locator('.jcx-veil'),canvas=page.locator('.jcx-canvas');
   await expect(layer).toHaveCount(1);await expect(layer).toHaveCSS('pointer-events','none');
   await page.clock.fastForward(1900);await expect(title).toBeHidden();
   await page.clock.fastForward(1600);await expect(title).toBeVisible();
   expect(await canvas.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>50))).toBeTruthy();
   if(i===1)await page.screenshot({path:testInfo.outputPath('sakura-3s.png')});
   await page.clock.fastForward(1600);await expect(title).toBeHidden();await expect(veil).toHaveCSS('opacity','0');
   expect(await canvas.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>50))).toBeTruthy();
   await page.clock.fastForward(5400);await expect(layer).toHaveCount(0);
  }
  await page.clock.resume();await tabs(page).first().click();await page.locator('#experience button').click();await page.keyboard.press('Escape');await expect(page.locator('.jcx-layer')).toHaveCount(0);
 });
}
test('Experience engine: five interactive experiences, language, keyboard, offline collection',async({page},testInfo)=>{
 await preview(page);await expect(tabs(page)).toHaveCount(10);
 await tabs(page).nth(5).click();await page.locator('.jcx-city').nth(3).click();await expect(page.locator('.jcx-detail h3')).toHaveText('ベルリン');await expect(page.locator('.jcx-detail a')).toHaveAttribute('href',/berlin-weekend-trip/);
 await tabs(page).nth(6).click();const range=page.locator('input[type=range]');await range.focus();await range.press('Home');await expect(range).toHaveValue('0');await range.press('End');await expect(range).toHaveValue('100');
 await tabs(page).nth(7).click();await expect(page.locator('.jcx-cinema')).toBeVisible();
 await tabs(page).nth(8).click();await page.getByRole('button',{name:'次へ',exact:true}).click();await expect(page.locator('.jcx-detail h3')).toHaveText('ケルン');
 await tabs(page).nth(9).click();await expect(page.locator('.jcx-stamp')).toHaveCount(16);await page.locator('.jcx-stamp').first().click();await expect(page.locator('[role=status]')).toContainText('1/16');
 await page.locator('#language').click();await expect(page.locator('[role=status]')).toContainText('1/16');await expect(page.locator('html')).toHaveAttribute('lang','en');
 await page.reload();await tabs(page).nth(9).click();await expect(page.locator('[role=status]')).toContainText('1/16');
 await page.screenshot({path:testInfo.outputPath('passport.png')});
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'記録をリセット'}).click();await expect(page.locator('[role=status]')).toContainText('0/16');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
test('Experience engine: reduced motion, opt-in and legacy article isolation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await preview(page);await expect(page.locator('#experience button')).toBeHidden();
 await page.evaluate(()=>{const root=document.createElement('div');document.body.append(root);window.JConnectExperience.mount(root,{type:'snow',autoplay:true})});await expect(page.locator('.jcx-layer')).toHaveCount(0);
 await tabs(page).nth(7).click();await expect(page.locator('.jcx-cinema canvas')).toHaveCSS('transform','none');
 await page.goto('/germany/ja/events/germany-new-year-2026-27/');await expect(page.locator('script[src*="new-year-fireworks"]')).toHaveCount(1);await expect(page.locator('script[src*="jconnect-experience"]')).toHaveCount(0);
 await page.goto('/germany/en/events/nrw-carnival-2027/');await expect(page.locator('script[src*="carnival-celebration"]')).toHaveCount(1);await expect(page.locator('script[src*="jconnect-experience"]')).toHaveCount(0);
});
