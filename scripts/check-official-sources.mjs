#!/usr/bin/env node
// 公式情報の更新チェック（運営者向け）
//
// 記事の official_sources に載っている公式ページを取得し、前回の取得時から本文が
// 変わったページ・開けなくなったページを Markdown のレポートにまとめる。
// 日時・例外・料金はローカルで比較する。外部のAI APIは利用しない。
// --review-only ならネットワーク接続なしで日英の翻訳カタログを照合する。
//
// 使い方: node scripts/check-official-sources.mjs [--state .cache/official-sources.json] [--report report.md]
import fs from 'node:fs';
import { weeklyCouncil } from './weekly-council.mjs';
import { checkBlankForm } from './weekly-blank-form.mjs';
import path from 'node:path';
import { inspectSource, reviewCatalog, reviewCases } from './official-source-review.mjs';

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const index = args.indexOf(name);
  return index !== -1 && args[index + 1] ? args[index + 1] : fallback;
};
const statePath = path.resolve(argValue('--state', path.join(root, '.cache/official-sources.json')));
const reportPath = path.resolve(argValue('--report', path.join(root, 'official-sources-report.md')));
const limit = Number(argValue('--limit', '0')) || Infinity;
const CONCURRENCY = 6;
const TIMEOUT_MS = 20000;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.md') && !entry.name.startsWith('_')) out.push(full);
  }
  return out;
}

// フロントマターから title と official_sources の URL を取り出す（簡易パーサー）
function readArticle(file) {
  const text = fs.readFileSync(file, 'utf8');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const front = match[1];
  if (/^published:\s*false/m.test(front)) return null;
  const title = (front.match(/^title:\s*"?(.*?)"?\s*$/m) || [])[1] || path.basename(file, '.md');
  const url = (front.match(/^canonical_url:\s*"?(.*?)"?\s*$/m) || [])[1] || '';
  const block = (front.match(/^official_sources:\s*\n([\s\S]*?)(?=^\S|(?![\s\S]))/m) || [])[1] || '';
  const sources = [...block.matchAll(/url:\s*"?([^"\s]+)"?/g)].map((m) => m[1]).filter((u) => /^https?:\/\//.test(u));
  return { title, url, sources: [...new Set(sources)] };
}

function normalizePageText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(nav|header|footer|noscript)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchPage(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'J-Connect official source checker (+https://j-connect-global.com/germany/ja/contact/)', Accept: 'text/html,application/xhtml+xml' }
    });
    const type = response.headers.get('content-type') || '';
    if (!response.ok) return { status: response.status, error: `HTTP ${response.status}` };
    if (!/html|text/.test(type)) return { status: response.status, skipped: true };
    const text = normalizePageText(await response.text());
    return { status: response.status, text };
  } catch (error) {
    return { status: 0, error: error.name === 'AbortError' ? 'timeout' : (error.code || error.message || 'error') };
  } finally {
    clearTimeout(timer);
  }
}

async function mapLimit(items, size, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  }));
  return results;
}


function auditArticle(article, base) {
  const match = article.url.match(/^\/germany\/ja\/([a-z0-9_-]+(?:\/[a-z0-9_-]+)*)\/$/i);
  if (!match) return { status: 'unmapped' };
  const file = path.join(base, 'content', 'english', match[1] + '.json');
  if (!fs.existsSync(file)) return { status: 'missing_catalog' };
  const findings = reviewCatalog(JSON.parse(fs.readFileSync(file, 'utf8')));
  return {
    status: findings.length ? 'needs_review' : 'no_flags',
    englishUrl: article.url.replace('/ja/', '/en/'), count: findings.length,
    fields: [...new Set(findings.flatMap(item => item.fields))], examples: findings.slice(0, 10)
  };
}

const labels = { date: '日付', time: '時刻', cost: '料金', exception: '例外', proposal: '未確定', text: '本文' };

// The Issue is bounded and intentionally only alerts for consecutive failures.
// Keep every failure and the extracted differences in the job log, without page bodies.
export function reviewLog({ checked, changed, unavailable, broken, skipped }) {
  const repeated = new Set(broken.map(row => row.url));
  function source(url) {
    try {
      const parsed = new URL(url);
      return parsed.origin + parsed.pathname;
    } catch { return '[invalid source URL]'; }
  }
  return [
    { checked, changed: changed.length, unavailable: unavailable.length, repeated: broken.length, skipped: skipped.length },
    ...unavailable.map(({ url, error }) => ({
      unavailable: source(url), repeated: repeated.has(url),
      reason: /^(HTTP \d{3}|timeout|empty response)$/.test(error) ? error : 'fetch error'
    })),
    ...changed.map(({ url, fields, changes }) => ({ changed: source(url), fields, changes }))
  ];
}

export function formatReport(report, max = 62000) {
  const { checkedAt, checked, changed, broken, skipped, unavailable, catalogs } = report;
  const lines = [
    '公式情報の更新チェック（' + checkedAt.slice(0, 10) + '）', '',
    checked + ' 件を確認。変更 ' + changed.length + ' 件、取得失敗 ' + unavailable.length +
      ' 件（うち連続 ' + broken.length + ' 件）、本文比較対象外 ' + skipped.length + ' 件。',
    '一次資料と日英の照合候補です。自動検出だけで変更の適用や誤訳を断定しないでください。',
    'Review candidates only. Check both editions against the original before publication.', ''
  ];
  for (const key of Object.keys(labels)) {
    if (changed.some(row => row.fields.includes(key))) {
      const [ja, en] = reviewCases[key];
      lines.push('- ' + labels[key] + '　' + ja + ' / ' + en);
    }
  }
  if (changed.length) lines.push('', '## 内容が変わった公式ページ（' + changed.length + '件）', '');
  for (const row of changed) {
    const diff = row.changes.map(({ key, removed, added }) =>
      labels[key] + (removed.length || added.length ? ' ' + (removed[0] || '—') + ' → ' + (added[0] || '—') : '')
    ).join('・');
    lines.push('- [ ] ' + row.url + '　' + (diff || labels.text));
    if (row.probeDates?.length) lines.push('  - 前後の確認日 / Test dates　' + row.probeDates.join('、'));
    lines.push('  - 関係する記事: ' + row.articles.map(({ title, url }) => {
      const audit = catalogs[url];
      const check = audit?.englishUrl
        ? ' [EN](https://j-connect-global.com' + audit.englishUrl + ')' +
          (audit.count ? ' 日英要照合(' + audit.fields.map(k => labels[k]).join('・') + ')' : '')
        : ' 英語版要確認';
      return '[' + title + '](https://j-connect-global.com' + url + ')' + check;
    }).join('、'));
  }
  if (broken.length) lines.push('', '## 2回続けて開けなかった公式ページ（' + broken.length + '件）', '');
  for (const b of broken) lines.push('- [ ] ' + b.url + '（' + b.error + '） — ' + b.articles.map(a => a.title).join('、'));
  // Keep the Issue below GitHub's body limit even if many websites change together.
  // Never discard the complete review in the JSON file.
  const body = lines.join('\n') + '\n';
  if (body.length <= max) return body;
  let compact = lines.slice(0, 5).join('\n') + '\n\n';
  let remaining = changed.length + broken.length;
  for (const row of [...changed, ...broken]) {
    const line = '- [ ] ' + row.url + '　' + (row.fields?.map(k => labels[k]).join('・') || row.error) +
      ' ' + row.articles.map(a => a.url).join(' ') + '\n';
    if (compact.length + line.length > max - 100) break;
    compact += line;
    remaining--;
  }
  if (remaining) compact += '\n残り ' + remaining + ' 件。' + (process.env.GITHUB_STEP_SUMMARY
    ? '省略分は週次実行のジョブサマリーを確認してください。' : '全件はローカル出力のJSONを参照してください。') + '\n';
  return compact;
}

export async function runCheck({
  base = root, state = statePath, report = reportPath, read = fetchPage,
  auditOnly = args.includes('--review-only'), json = report + '.json', councilRead
} = {}) {
  const articles = walk(path.join(base, 'content')).map(readArticle).filter(Boolean);
  // Also cover official links rendered by the client rather than Markdown.
  const byUrl = new Map(), catalogs = Object.create(null);
  for (const article of articles) {
    if (auditOnly) catalogs[article.url] = auditArticle(article, base);
    for (const url of article.sources) {
      if (!byUrl.has(url)) byUrl.set(url, []);
      byUrl.get(url).push({ title: article.title, url: article.url });
    }
  }
  fs.mkdirSync(path.dirname(json), { recursive: true });
  const checkedAt = new Date().toISOString();
  if (auditOnly) {
    fs.writeFileSync(json, JSON.stringify({ checkedAt, catalogs }, null, 2));
    console.log('Offline bilingual review written to ' + json);
    return;
  }
  if (read === fetchPage && !Number.isFinite(limit)) {
    for (const [source, title, route] of [
      ['https://service.berlin.de/dienstleistung/120686/', 'ベルリン市・住民登録', 'living/anmeldung-guide/'],
      ['https://stadt.muenchen.de/service/info/burgerburo-ruppertstrasse/1063480/', 'ミュンヘン市・住民登録', 'living/anmeldung-guide/'],
      ['https://www.bonn.de/vv/produkte/Anmeldung-nach-dem-Meldegesetz', 'ボン市・住民登録', 'living/anmeldung-guide/'],
      ['https://www.stadt-koeln.de/politik-und-verwaltung/presse/', 'ケルン市・広報（取材候補）', 'events/'],
      ['https://www.berlin.de/presse/pressemitteilungen/', 'ベルリン・広報（取材候補）', 'events/']
    ]) {
      const url = '/germany/ja/' + route;
      const linked = byUrl.get(source) || [];
      if (!linked.some(item => item.url === url)) linked.push({ title, url });
      byUrl.set(source, linked);
    }
  }
  const urls = [...byUrl.keys()].slice(0, limit);
  const previous = fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, 'utf8')) : {};
  const isBaseline = Object.keys(previous).length === 0;
  console.log('Checking ' + urls.length + ' official sources from ' + articles.length + ' articles.');
  const nextState = Number.isFinite(limit) ? { ...previous } : {};
  const changed = [], broken = [], unavailable = [], skipped = [];
  await mapLimit(urls, CONCURRENCY, async url => {
    const result = await read(url);
    const before = previous[url];
    if (result.skipped) {
      skipped.push(url);
      if (before) nextState[url] = before;
      return;
    }
    if (result.error || !result.text) {
      const error = result.error || 'empty response';
      nextState[url] = { ...before, lastError: error, lastErrorAt: checkedAt };
      unavailable.push({ url, error });
      if (before?.lastError) broken.push({ url, error, articles: byUrl.get(url) });
      return;
    }
    const resultRow = inspectSource(before, result.text, checkedAt);
    nextState[url] = resultRow.state;
    if (resultRow.review) {
      const linked = byUrl.get(url);
      for (const article of linked) catalogs[article.url] ??= auditArticle(article, base);
      changed.push({ url, articles: linked, ...resultRow.review });
    }
  });

  // Preserve all source evidence for editors, even when the Issue has to be abbreviated.
  changed.sort((a, b) => Number(a.fields.includes('text')) - Number(b.fields.includes('text')) ||
    a.url.localeCompare(b.url));
  const result = { version: 1, checkedAt, checked: urls.length, isBaseline, changed, broken, unavailable, skipped, catalogs };
  // Use the existing weekly cache and queue. Limit/offline checks never fetch additional URLs.
  const council = !Number.isFinite(limit) && (councilRead || read === fetchPage)
    ? await weeklyCouncil(previous, nextState, result, councilRead)
    : '';
  const form = !Number.isFinite(limit) && read === fetchPage ? await checkBlankForm(result) : '';
  const extra = council + form;
  fs.writeFileSync(json, JSON.stringify(result, null, 2));
  if (changed.length || broken.length || extra) {
    fs.mkdirSync(path.dirname(report), { recursive: true });
    fs.writeFileSync(report, formatReport(result, 62000 - extra.length) + extra);
  } else if (fs.existsSync(report) && fs.readFileSync(report, 'utf8').startsWith('公式情報の更新チェック（')) {
    // Avoid re-posting last week's generated report when a workspace is reused.
    fs.unlinkSync(report);
  }
  fs.mkdirSync(path.dirname(state), { recursive: true });
  fs.writeFileSync(state, JSON.stringify(nextState));
  console.log('Monitor complete: ' + changed.length + ' changed, ' + broken.length + ' repeatedly unavailable.');
  return result;
}

if (import.meta.main) {
  const fallback = args.includes('--review-only')
    ? path.join(root, '.cache/bilingual-review.json')
    : path.join(path.dirname(reportPath), path.parse(reportPath).name + '.json');
  const review = await runCheck({ json: path.resolve(argValue('--json', fallback)) });
  if (review && process.env.GITHUB_STEP_SUMMARY) {
    for (const row of reviewLog(review)) console.log('Official source review: ' + JSON.stringify(row));
    let summary = '### 要確認の出典 / Sources to review\n\n';
    for (const item of [...review.changed, ...review.broken]) {
      const line = '    ' + JSON.stringify([item.url, item.fields || ['unavailable'], item.articles.map(a => a.url)]) + '\n';
      if (Buffer.byteLength(summary) + Buffer.byteLength(line) > 950000) {
        summary += '\n出力上限により以下を省略 / Summary truncated.\n';
        break;
      }
      summary += line;
    }
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  }
}
