// Compare published, bilingual editorial content. No account data, private input or third-party calls.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const clean = s => s.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
  .replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
const digest = s => createHash('sha256').update(s).digest('hex').slice(0,20);
export function articleStamp(html) {
  const title = clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
  const raw = html.split(/<div\b[^>]*class=["']article-body(?:\s[^"']*)?["'][^>]*>/i)[1]?.split(/<\/main>/i)[0];
  if (!title || !raw) return null;
  const body = clean(raw);
  const fields = [
    /(?:\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?|\d{1,2}\.\d{1,2}\.\d{4}|\d{1,2}月\d{1,2}日|\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}\b)/gi,
    /(?:\b\d{1,2}:\d\d\b|\d{1,2}時(?:\d{1,2}分)?)/g,
    /(?:€\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:€|EUR|euros?\b|ユーロ))/gi,
    /(?:予約開始|販売開始|先行販売|受付開始|booking opens|tickets on sale|on sale from|registration opens)/gi
  ];
  return {title, hash:digest(body), parts:fields.map(r=>digest((body.match(r)||[]).sort().join('|')))};
}
export async function publishUpdates(site, english) {
  const dest = join(site,'assets/data/living-updates');
  await mkdir(dest,{recursive:true});
  const rows = [];
  for (const name of ['events','living','learn-german']) rows.push(...JSON.parse(await readFile(new URL('../content/registry/'+name+'.json',import.meta.url),'utf8')));
  for (const lang of english ? ['ja','en'] : ['ja']) {
    const out = {};
    for (const row of rows) {
      if (!row.published || row.status !== 'published' || !/^\/germany\/ja\/(?:events|living|learn-german)\/[a-z0-9/-]+\/$/.test(row.url)) continue;
      const key = row.url.slice('/germany/ja/'.length);
      let html;
      try { html = await readFile(join(site,'germany',lang,key,'index.html'),'utf8'); }
      catch(e) { if(e.code==='ENOENT') continue; throw e; }
      if (/name="robots"[^>]+content="[^"]*noindex/i.test(html)) continue;
      const stamp = articleStamp(html);
      if (stamp) out[key] = stamp;
    }
    await writeFile(join(dest,lang+'.json'),JSON.stringify(out)+'\n');
  }
}
