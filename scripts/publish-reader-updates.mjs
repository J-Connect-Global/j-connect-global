// Compare published, bilingual editorial content. No account data, private input or third-party calls.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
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

// Keep the existing article stamp stable. The optional second index describes
// only uniquely addressable sections in the public, rendered edition.
export function articleSections(html) {
  const attr = (node,key) => node.attrs?.find(a=>a.name===key)?.value;
  const hasClass = (node,cls) => attr(node,'class')?.split(/\s+/).includes(cls);
  const ids = new Map(), titles = new Map(), bodies = [], sections = [];
  function inspect(node) {
    if (node.tagName==='meta' && attr(node,'name')?.toLowerCase()==='robots' &&
        /\b(?:noindex|none)\b/i.test(attr(node,'content'))) return false;
    const id = attr(node,'id');
    if (id) ids.set(id,(ids.get(id)||0)+1);
    if (node.tagName==='div' && hasClass(node,'article-body')) bodies.push(node);
    return !node.childNodes || node.childNodes.every(inspect);
  }
  if (!inspect(parse(html))) return null;
  if (bodies.length!==1) return [];
  const skip = node => ['script','style','template','noscript','aside','nav','footer','svg'].includes(node.tagName) ||
    attr(node,'hidden')!==undefined || attr(node,'aria-hidden')==='true' ||
    ['related-section','article-back-link','article-disclaimer'].some(c=>hasClass(node,c));
  const text = node => node.nodeName==='#text' ? node.value : skip(node) ? '' :
    (node.childNodes||[]).map(text).join(' ');
  const normalize = value => value.replace(/\s+/g,' ').trim();
  let current;
  function read(node) {
    if (node.nodeName==='#text') current?.words.push(node.value);
    else if (!skip(node)) {
      if (node.tagName==='h2') {
        const title = normalize(text(node));
        titles.set(title,(titles.get(title)||0)+1);
        current = {id:attr(node,'id'),title,words:[]};
        sections.push(current);
      } else node.childNodes?.forEach(read);
    }
  }
  read(bodies[0]);
  // An unaddressable h2 still ends the preceding section. Never use an alias
  // span, a repeated title or an ID shared with any other node on the page.
  return sections.filter(({id,title})=>ids.get(id)===1 && /^[\p{L}\p{M}\p{N}_-]{1,160}$/u.test(id) &&
      title && title.length<=256 && titles.get(title)===1)
    .map(({id,title,words})=>[id,title,digest(normalize(words.join(' ')))]);
}
export async function publishUpdates(site, english) {
  const dest = join(site,'assets/data/living-updates');
  await mkdir(dest,{recursive:true});
  const rows = [];
  for (const name of ['events','living','learn-german']) rows.push(...JSON.parse(await readFile(new URL('../content/registry/'+name+'.json',import.meta.url),'utf8')));
  for (const lang of english ? ['ja','en'] : ['ja']) {
    const out = {}, sections = {};
    for (const row of rows) {
      if (!row.published || row.status !== 'published' || !/^\/germany\/ja\/(?:events|living|learn-german)\/[a-z0-9/-]+\/$/.test(row.url)) continue;
      const key = row.url.slice('/germany/ja/'.length);
      let html;
      try { html = await readFile(join(site,'germany',lang,key,'index.html'),'utf8'); }
      catch(e) { if(e.code==='ENOENT') continue; throw e; }
      const stamp = articleStamp(html);
      if (!stamp) continue;
      const headings = articleSections(html);
      if (headings===null) continue;
      if (headings.length) {
        stamp.sectionRef = digest(JSON.stringify([stamp.hash,headings]));
        sections[key] = [stamp.sectionRef,headings];
      }
      out[key] = stamp;
    }
    await writeFile(join(dest,lang+'.json'),JSON.stringify(out)+'\n');
    await writeFile(join(dest,lang+'-sections.json'),JSON.stringify(sections)+'\n');
  }
}
