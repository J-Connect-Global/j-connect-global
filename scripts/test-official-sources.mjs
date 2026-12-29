import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { articleStamp } from './publish-reader-updates.mjs';
import { inspectSource, reviewCatalog, prices } from './official-source-review.mjs';
import { formatReport, reviewLog, runCheck } from './check-official-sources.mjs';

const compare = (a, b) => inspectSource(inspectSource(null, a, 'before').state, b, 'after').review;
for (const [label, a, b, field] of [
  ['German booking status', 'Termine frei', 'Termine ausgebucht', 'exception'],
  ['English capacity', 'Available', 'Fully booked', 'exception'],
  ['Japanese capacity', '予約可能', '満席', 'exception'],
  ['German deadline', 'Anmeldeschluss 15.01.2027', 'Anmeldeschluss 05.01.2027', 'date'],
  ['ISO deadline', 'Deadline 2026-12-31', 'Deadline 2026-12-30', 'date'],
  ['German closing time', 'Geöffnet bis 21:00', 'Geöffnet bis 18:00', 'time'],
  ['English closing', 'Open until 15:30', 'Open until 14:30', 'time'],
  ['Japanese hours', '19時まで', '20時まで', 'time'],
  ['Japanese date', '1月10日まで', '1月11日まで', 'date'],
  ['German named month', 'Gültig ab 2. Januar 2027', 'Gültig ab 3. Januar 2027', 'date'],
  ['Cost', '15 Euro', '20 Euro', 'cost'],
  ['Exception', 'Geöffnet', 'Am Feiertag geschlossen', 'exception'],
  ['Proposal', 'Voraussichtlich ab 2027', 'Ab 2027', 'proposal'],
  ['Japanese exception', '休館', '開館', 'exception'],
  ['Other text', 'Bring a passport', 'Bring an identity document', 'text']
]) test(label, () => {
  const review = compare(a, b);
  assert.ok(review.fields.includes(field));
  assert.equal(review.status, 'needs_review');
  assert.ok(review.cases.every(row => row.en && row.ja));
});

test('metadata does not suppress adjacent deadline', () => {
  assert.equal(compare('Stand: 10.01.2027 Text', 'Stand: 11.01.2027 Text'), undefined);
  assert.equal(compare('Last updated 2026-12-23T12:15:00Z', 'Last updated 2026-12-24T08:30:00Z'), undefined);
  const review = compare('Stand: 10.01.2027 bis 21:00', 'Stand: 12.01.2027 bis 18:00');
  assert.deepEqual(review.fields, ['time']);
  assert.deepEqual(review.changes[0], { key: 'time', added: ['18:00'], removed: ['21:00'], limited: false });
});

test('a change beyond the old excerpt and evidence sample is still detected', () => {
  const prefix = 'A'.repeat(6500) + ' 11:00'.repeat(129);
  const review = compare(prefix + ' 12:00', prefix + ' 13:00');
  assert.deepEqual(review.fields, ['time']);
  assert.equal(review.changes[0].limited, true);
});

test('switches from the old cache without flooding the queue', () => {
  const previous = {
    hash: createHash('sha256').update('Geöffnet bis ').digest('hex'),
    excerpt: 'Geöffnet bis 21:00'
  };
  assert.equal(inspectSource(previous, previous.excerpt, 'now').review, undefined);
  const { review, state } = inspectSource(previous, 'Geöffnet bis 19:00', 'now');
  assert.equal(review.scope, 'legacy-excerpt');
  assert.deepEqual(review.fields, ['time']);
  assert.equal(state.version, 2);
});

test('common JA and EN date, time and amount formats match', () => {
  assert.deepEqual(reviewCatalog({
    '2027年1月3日、18時まで。料金は15ユーロ。': 'Until 6 pm on 3 January 2027. Entry costs €15.',
    '2027年1月15日': 'January 15, 2027',
    '12月31日は休業': 'Closed on 31 December'
  }), []);
});

test('flags missing exceptions, tentative status and different dates, prices and times', () => {
  assert.deepEqual(reviewCatalog({
    '2027年1月4日から予定': 'From 5 January 2027',
    '例外あり。20時30分まで。20ユーロ。': 'Until 7:30 pm. €18.'
  }).map(a => a.fields), [['date', 'proposal'], ['time', 'cost', 'exception']]);
});

test('full weekly cycle, offline review, failed fetch and recovery, editable Markdown and bounded Issue', async t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jconnect-sources-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const files = { base, state: path.join(base, 'state.json'), report: path.join(base, 'report.md'), json: path.join(base, 'data.json') };
  for (const dir of ['events', 'english/events']) fs.mkdirSync(path.join(base, 'content', dir), { recursive: true });
  const url = '/germany/ja/events/market/';
  const source = 'https://example.org/hours';
  fs.writeFileSync(path.join(base, 'content/events/market.md'), [
    '---', 'canonical_url: "' + url + '"', 'title: "マーケット"', 'published: true', 'official_sources:',
    '  - title: "主催者"', '    url: "' + source + '"', '---', '# マーケット'
  ].join('\r\n'));
  fs.writeFileSync(path.join(base, 'content/english/events/market.json'), JSON.stringify({ '12月25日休業': 'Open on 25 December' }));
  const run = value => runCheck({ ...files, read: async uri => {
    assert.equal(uri, source);
    return value;
  } });
  await runCheck({ ...files, auditOnly: true, read: () => assert.fail('offline mode called the network') });
  assert.equal(JSON.parse(fs.readFileSync(files.json)).catalogs[url].count, 1);
  assert.equal(fs.existsSync(files.state), false);
  assert.equal((await run({ text: 'Open until 21:00' })).isBaseline, true);
  assert.equal(fs.existsSync(files.report), false);
  assert.equal((await run({ skipped: true })).skipped.length, 1);
  const first = await run({ error: 'HTTP 404' });
  assert.equal(first.broken.length, 0);
  assert.equal(fs.existsSync(files.report), false);
  assert.deepEqual(reviewLog(first), [
    { checked: 1, changed: 0, unavailable: 1, repeated: 0, skipped: 0 },
    { unavailable: source, repeated: false, reason: 'HTTP 404' }
  ]);
  const second = await run({ error: 'HTTP 404' });
  assert.equal(second.broken.length, 1);
  assert.deepEqual(reviewLog(second)[1], { unavailable: source, repeated: true, reason: 'HTTP 404' });
  const masked = reviewLog({ ...first, unavailable: [{ url: 'https://user:pw@example.org/hours?token=private#section', error: 'private' }] });
  assert.deepEqual(masked[1], { unavailable: source, repeated: false, reason: 'fetch error' });
  const report = await run({ text: 'Open until 20:00' });
  assert.equal(report.changed.length, 1);
  assert.deepEqual(reviewLog(report)[1], { changed: source, fields: ['time'],
    changes: [{ key: 'time', removed: ['21:00'], added: ['20:00'], limited: false }] });
  assert.equal(report.broken.length, 0);
  assert.equal(report.catalogs[url].englishUrl, '/germany/en/events/market/');
  const markdown = fs.readFileSync(files.report, 'utf8');
  assert.match(markdown, /21:00 → 20:00/);
  assert.match(markdown, /日英要照合\(例外\)/);
  assert.equal(JSON.parse(fs.readFileSync(files.json)).changed[0].fields[0], 'time');
  const short = formatReport({ ...report, changed: Array(500).fill(report.changed[0]) }, 1000);
  assert.ok(short.length <= 1000);
  assert.match(short, /残り/);
  assert.equal((await run({ text: 'Open until 20:00' })).changed.length, 0);
  assert.equal(fs.existsSync(files.report), false);
});

test('boundary cases handle leap years, year ends and incomplete dates', () => {
  assert.deepEqual(compare('ab 31.12.2026', 'ab 01.01.2027').probeDates, ['2026-12-31','2027-01-01','2027-01-02']);
  assert.deepEqual(compare('ab 2028-02-28', 'ab 2028-02-29').probeDates, ['2028-02-28','2028-02-29','2028-03-01']);
  assert.deepEqual(compare('ab 2026-02-28', 'ab 2026-02-29').probeDates, []);
  assert.deepEqual(compare('12月25日', '12月26日').probeDates, []);
});

test('common translated holiday ranges, durations and budgets do not cause false positives', () => {
  assert.deepEqual(reviewCatalog({
    '12月24・25日は休業。': 'Closed 24 and 25 December.',
    '日〜水11〜21時': 'Sunday–Wednesday 11 am–9 pm',
    '2026年11月16日（月）〜12月23日（水）': 'Monday 16 November to Wednesday 23 December 2026',
    '3時間コース': 'Three-hour tour',
    '15〜25 €': '€15–25'
  }), []);
});

test('related links and cards outside a nested article body cannot trigger a price change', () => {
  const page = (price, sidebar) => articleStamp(
    '<main><article><h1>Winter</h1><div class="summary article-body story">' +
    '<div data-x=">">Intro<div>Location</div></div><!-- </div> -->' +
    '<script>const card = "</div>"</script><div><p>' + price + '</p></div></div>' +
    '<aside>Related: ' + sidebar + '</aside></article><aside>' + sidebar + '</aside></main>'
  );
  const prior = page('€1,500', '€15');
  assert.ok(prior);
  assert.deepEqual(prior, page('€1,500', '€17'));
  assert.notEqual(prior.parts[2], page('€1,501', '€15').parts[2]);
  assert.equal(articleStamp('<h1>Test</h1><div class="article-body-preview">Teaser</div>'), null);
  assert.equal(articleStamp('<h1>Test</h1><div class="article-body">Broken'), null);
});

test('grouped prices compare the whole amount across decimal and grouping conventions', () => {
  assert.deepEqual(prices('€1,250.50 / 1.250,50 € / 1 250,50 EUR / 1,250.50ユーロ'), Array(4).fill('1250.5EUR'));
  assert.deepEqual(prices('€15,25 + 15%'), ['15%', '15.25EUR']);
  assert.deepEqual(reviewCatalog({ '1.500,50 €': '€1,500.50' }), []);
  assert.deepEqual(reviewCatalog({ '€1,500': '€1,501' })[0].fields, ['cost']);
  assert.deepEqual(compare('€1,500', '€1,501').fields, ['cost']);
});

test('explicit opening and closure dates must agree even if both days occur on each side', () => {
  const ja = '12月21日は営業、12月22日は休業';
  const backwards = 'Closed on 21 December, open on 22 December';
  assert.deepEqual(reviewCatalog({ [ja]: backwards })[0].fields, ['exception']);
  assert.deepEqual(reviewCatalog({ [ja]: 'Closed on 22 December, open on 21 December' }), []);
  assert.deepEqual(reviewCatalog({ [ja]: 'December 21: closed. December 22: open.' })[0].fields, ['exception']);
});

test('cancelled services and conditional decisions require review',()=>{
  for(const label of ['fällt aus','verschoben','gesperrt','cancelled','postponed','運休','延期'])
    assert.ok(compare('Normal',label).fields.includes('exception'),label);
  for(const label of ['noch nicht beschlossen','subject to approval','審議中'])
    assert.ok(compare('Normal',label).fields.includes('proposal'),label);
  assert.ok(compare('10 – 16 Uhr','11 – 16 Uhr').fields.includes('time'));
});
