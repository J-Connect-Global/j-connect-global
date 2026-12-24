// Compare published, bilingual editorial content. No account data, private input or third-party calls.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { prices } from './official-source-review.mjs';

const clean = s => s.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
  .replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
const digest = s => createHash('sha256').update(s).digest('hex').slice(0,20);
// The sidebar shares <main> with the article. Stop at the matched div and
// ignore embedded markup in comments, scripts, styles and quoted attributes.
function articleBody(html) {
  const tags = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<\/?[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  let start = 0, depth = 0;
  for (const match of html.matchAll(tags)) {
    const tag = match[0];
    if (/^<div\b/i.test(tag)) {
      if (depth) depth++;
      else {
        const classes = tag.match(/\sclass\s*=\s*(["'])(.*?)\1/i)?.[2];
        if (!classes?.split(/\s+/).includes('article-body')) continue;
        start = match.index + tag.length;
        depth = 1;
      }
    } else if (depth && /^<\/div\s*>/i.test(tag) && --depth === 0) {
      return html.slice(start, match.index);
    }
  }
  return null;
}

export function articleStamp(html) {
  const title = clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
  const raw = articleBody(html);
  if (!title || !raw) return null;
  const body = clean(raw.replace(/<!--[\s\S]*?-->/g, ' '));
  const values = pattern => (body.match(pattern) || []).sort();
  const fields = [
    values(/(?:\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?|\d{1,2}\.\d{1,2}\.\d{4}|\d{1,2}月\d{1,2}日|\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}\b)/gi),
    values(/(?:\b\d{1,2}:\d\d\b|\d{1,2}時(?!間)(?:\d{1,2}分)?)/g),
    prices(body),
    values(/(?:予約開始|販売開始|先行販売|受付開始|booking opens|tickets on sale|on sale from|registration opens)/gi)
  ];
  return {title, hash:digest(body), parts:fields.map(items=>digest(items.join('|')))};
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
