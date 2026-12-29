import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { latestDocuments, extractAgenda, compareAgenda } from '../scripts/jc-local-news.mjs';

const directory = '/fileadmin/Amt13/bekanntmachungen/2026/26_12/';
const filename = '01_TO_RAT_17_12_2026_web_bf.pdf';
const meeting = '17.12.2026 um 09:00 Uhr';
const agenda = [
  meeting, 'Tagesordnung nichtöffentlicher Teil', '9 RAT/123/2026 Abfall',
  'Tagesordnung öffentlicher Teil', 'TOP Vorlage Inhalt',
  '7 ADIG/053/2026 Gebühren des', 'Standesamtes',
  '10 AÖE/067/2026 Gebührenkalkulation Abfall für 2027',
  '31 OVA/082/2026/2 Bewohnerparken',
  '32 Sonstiges', 'Tagesordnung nichtöffentlicher Teil',
  '33 RAT/654/2026 Müllabfuhr'
].join('\n');

test('only latest official meeting, include supplement, skip unrelated files and hostile URLs', () => {
  const links = [
    directory + filename, directory + filename + '?dup=1', directory + '01_TO_RAT_12_11_2026.pdf',
    directory + '1_Nachlieferung_RAT_17_12_2026_web_bf_1.pdf',
    directory + '01_TO_RAT_35_02_2027.pdf', directory + '1_zustellung.pdf',
    'https://other.invalid' + directory + filename,
    'https://bad@www.duesseldorf.de' + directory + filename
  ];
  const docs = latestDocuments(links.map(url => '<a href="' + url + '">Link</a>').join('\n'));
  assert.equal(docs.length, 2);
  assert.deepEqual(docs.map(x => x.supplement), [false, true]);
  assert.equal(docs[0].meeting, '2026-12-17');
  assert.equal(docs[0].url, 'https://www.duesseldorf.de' + directory + filename);
});

test('public council extracts contain no confidential agenda items, never infer approval', () => {
  const rows = extractAgenda(agenda);
  assert.deepEqual(rows.map(x => x.topic), ['certificate', 'waste', 'parking']);
  assert.ok(rows.every(x => x.ja && x.en && x.status === 'agenda-only'));
  assert.throws(() => extractAgenda(agenda, { meeting: '2026-01-17' }));
  assert.throws(() => extractAgenda(meeting + '\n10 AÖE/067/2026 Müllabfuhr'));
  assert.throws(() => extractAgenda(agenda.replace('17.12.2026', '31.02.2026')));
});

test('new supplement, revisions, withdrawals and duplicate snapshots', () => {
  const old = extractAgenda(agenda);
  const supplement = extractAgenda([
    '1. Nachlieferung zur Tagesordnung', meeting, 'NÖ 8 RAT/001/2026 Abfall',
    'NÖ 13', '(neu)', 'RAT/703/2026 Schule',
    '3.1', '(neu)', 'RAT/705/2026 Verkehr',
    '31 OVA/082/2026/3 Bewohnerparken',
    '51 RAT/111/2026 Bibliothek', 'Vorlage wird zurückgezogen'
  ].join('\n'));
  assert.deepEqual(supplement.map(x => x.file), ['RAT/705/2026', 'OVA/082/2026/3', 'RAT/111/2026']);
  const result = compareAgenda([...old, ...supplement], old);
  assert.equal(result.reviewOnly, true);
  assert.equal(result.changes[1].change, 'revision');
  assert.equal(result.changes[2].status, 'withdrawn');
  assert.equal(compareAgenda(result.snapshot, result.snapshot).changes.length, 0);
  assert.equal(compareAgenda([{...old[1], title: 'geändert'}], old).changes[0].change, 'changed');
});

const newsFile = new URL('../assets/js/living-updates/news.js', import.meta.url);
const js = await readFile(newsFile, "utf8");

for (const en of [false, true]) {
  test('reader can switch all fee topics and zones and follow the timeline (' + (en ? 'EN' : 'JA') + ')', () => {
    const window = {};
    runInNewContext(js, { window });
    let click;
    const followed = [];
    const panel = {
      contains: () => true,
      querySelector: () => ({focus() {}}),
      querySelectorAll: () => [],
      addEventListener(name, fn) { if (name === 'click') click = fn; }
    };
    const root = {querySelector: () => panel};
    const view = {querySelector: () => ({focus() {}})};
    panel.querySelector = () => view;
    window.JCNews.mount(root, {en, onFollow: id => followed.push(id)});
    const press = dataset => click({target:{closest: () => ({dataset})}});
    assert.ok(root.innerHTML.includes(en ? 'Waste collection' : 'ごみ収集'));
    for (const item of ['€538.08','€556.84','€581.90','+€25.06','2026-12-23','2027-01-01','AÖE/067/2026']) {
      assert.ok(root.innerHTML.includes(item), item);
    }
    press({jcnTopic: '1'});
    for (const item of ['Kindergeld', 'Elterngeld', '€15', '€20', '+€5', 'ADIG/053/2026']) assert.ok(view.innerHTML.includes(item));
    press({jcnTopic: '2'});
    for (const [zone, rate] of ['€180','€120','€80'].entries()) {
      press({jcnZone: String(zone)});
      assert.ok(view.innerHTML.includes(rate));
      assert.ok(view.innerHTML.includes('2027-04-01'));
      assert.ok(view.innerHTML.includes(en ? 'Expected start' : '開始予定'));
      assert.ok(view.innerHTML.includes('OVA/082/2026/3'));
      assert.ok(!view.innerHTML.includes('2027-01-01'));
    }
    press({jcnFollow:'duesseldorf'});
    press({jcnFollow:'local-trends'});
    assert.deepEqual(followed, ['duesseldorf', 'local-trends']);
    assert.ok(Object.values(window.JCNews.source).every(url=>url.startsWith('https://www.duesseldorf.de/')));
  });
}

test('public housing and resident services can return in a later meeting',()=>{
  const rows=extractAgenda(agenda.replace('Gebühren des\nStandesamtes','Mietspiegel').replace('Abfall für','Bürgerbüro für'));
  assert.deepEqual(rows.slice(0,2).map(r=>r.topic),['housing','citizen']);
  const next=rows.map(r=>({...r,meeting:'2027-01-21'}));
  assert.equal(compareAgenda(next,rows).changes[0].change,'follow-up');
});
test('local title similarity accepts clear leads only',()=>{
  const read=title=>extractAgenda(meeting+'\nTagesordnung öffentlicher Teil\n1 RAT/001/2026 '+title);
  assert.equal(read('Termine zur Einbürgerung')[0].topic,'citizen');
  assert.equal(read('Wohngeld für Familien')[0].topic,'housing');
  assert.equal(read('Neue Buslinien – Änderung ab Januar')[0].topic,'transit');
  assert.equal(read('Öffnungszeiten der Bürgerdienste im Januar')[0].topic,'citizen');
  assert.deepEqual(read('Änderung im Januar'),[]);
  assert.deepEqual(read('Änderung Buslinien Abholung Wertstofftonnen'),[]);
});
