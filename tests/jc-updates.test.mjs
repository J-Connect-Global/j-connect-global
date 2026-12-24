import test from 'node:test';
import assert from 'node:assert/strict';
import { articleStamp } from '../scripts/publish-reader-updates.mjs';
import { changes, storeFor, nextSeason, countReports, councilStamp, normalizeBaseline, feeDifferences } from '../assets/js/living-updates/state.js';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const guide=body=>articleStamp('<main><h1>Test</h1><div class="article-body">'+body+'</div></main>');
test('ignore changes outside the body and format-only changes',()=>{
  assert.equal(articleStamp('<h1>Private</h1>'),null);
  assert.deepEqual(changes(guide('abc'),guide('<p>abc</p>')),[]);
  assert.deepEqual(changes(guide('a'),guide('b')),[4]);
});
test('dates, hours, fees and ticket announcements in both languages',()=>{
  assert.deepEqual(changes(guide('12月20日'),guide('12月24日')), [0]);
  assert.deepEqual(changes(guide('24 December'),guide('25 December')), [0]);
  assert.deepEqual(changes(guide('Open 18:00'),guide('Open 20:00')), [1]);
  assert.deepEqual(changes(guide('€15'),guide('€20')), [2]);
  assert.deepEqual(changes(guide('予定'),guide('予約開始')), [3]);
});
test('no calendar guess or stale season extrapolation',()=>{
  const key='events/cologne-christmas-markets-2026-guide/';
  assert.equal(nextSeason(key,{}),'');
  const next=key.replace('2026','2027');
  assert.equal(nextSeason(key,{[next]:{}}),next);
});
test('browser-local guest and account storage are isolated even after a switch',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const guest=storeFor(storage,'');
  assert.ok(guest.save({a:1}));
  map.set('jcr:owner','A');
  assert.deepEqual(guest.load(),{});
  assert.equal(guest.save({bad:1}),false);
  const a=storeFor(storage,'A');assert.deepEqual(a.load(),{});a.save({b:2});
  map.set('jcr:owner','B');assert.deepEqual(storeFor(storage,'B').load(),{});
  map.delete('jcr:owner');assert.deepEqual(guest.load(),{a:1});
  assert.ok(guest.save({}));assert.deepEqual(guest.load(),{});
});
test('only recent visible explicitly coded reports count, including disagreement',()=>{
  const row=(id,day='2026-12-21',answer='yes')=>({id,body:'[JC-ACCESS port '+day+' '+answer+']'});
  const data=countReports([row(1),row(1),row(2,'2026-12-20','no'),row(3),row(4,'2026-12-29'),row(5,'2026-12-35'),row(6,'2025-11-15'),{id:7,body:'unstructured personal details'}],r=>r.id!==3,'2026-12-23');
  assert.deepEqual([...data.values()],[{yes:1,no:1,latest:'2026-12-21'}]);
});
test('the published pilot routes have trackable pages in both languages',async()=>{
  for(const lang of ['ja','en']) for(const slug of ['living/anmeldung-guide','events/cologne-christmas-markets-2026-guide','events/nrw-christmas-market-day-trips-2026']){
    const source=await readFile(new URL('../germany/'+lang+'/'+slug+'/index.html',import.meta.url),'utf8');
    assert.ok(articleStamp(source)?.title,slug);
  }
});

const feePage={window:{}};
runInNewContext(await readFile(new URL('../assets/js/living-updates/news.js',import.meta.url),'utf8'),feePage);
const fees=structuredClone(feePage.window.JCNews.topics);
const stampFees=(rows,lang='ja')=>councilStamp('local-trends',rows,lang,'Fees');
for (const lang of ['ja','en']) {
  const en=lang==='en';
  test('fee comparison reviews the same year and planned parking zone in both editions · '+lang,()=>{
    const saved=structuredClone(fees).reverse();
    saved.find(t=>t.rule==='waste').amounts[1]=54635;
    saved.find(t=>t.rule==='certificate').amounts[1]=2100;
    saved.find(t=>t.rule==='parking').zones[1]=10000;
    const old=stampFees(saved,lang), now=stampFees(fees,lang);
    const result=feeDifferences(old,now,fees,en);
    assert.equal(result.length,3);
    assert.match(result[0],en ? /Waste collection.*2026.*Saved €546\.35 → Latest €556\.84/ : /ごみ収集.*2026年.*比較開始時の表記 €546\.35 → 最新の表記 €556\.84/);
    assert.match(result[1],en ? /Certificates.*2027.*Saved €21 → Latest €20/ : /証明書.*2027年.*比較開始時の表記 €21 → 最新の表記 €20/);
    assert.match(result[2],en ? /Zone II · 2027 planned fee.*Saved €100 → Latest €120/ : /区域II・2027年予定額.*比較開始時の表記 €100 → 最新の表記 €120/);
    assert.doesNotMatch(result.join(' '),/€30|€180|€80|€581|€15/);
    assert.deepEqual(feeDifferences(now,now,fees,en),[]);
    const legacy={hash:'2026-12-19:'+JSON.stringify(saved),title:'Fees'};
    assert.deepEqual(feeDifferences(normalizeBaseline('duesseldorf',legacy,lang),now,fees,en),result);
  });
}
test('fee comparison skips ambiguous, missing or unrelated series and unit changes',()=>{
  const now=stampFees(fees);
  const edited=structuredClone(fees);
  edited.find(t=>t.rule==='parking').zones[0]=17000;
  const old=stampFees(edited);
  for(const invalid of [null,{}, {parts:[null,null,'[']}, {parts:[null,null,'{}']}, guide('€4')]) {
    assert.deepEqual(feeDifferences(invalid,now,fees,false),[]);
    assert.deepEqual(feeDifferences(old,invalid,fees,false),[]);
  }
  for(const change of [
    row=>{row.unit[0]='半年分';}, row=>{row.rule='new';}, row=>{row.zones.pop();},
    row=>{row.amounts=row.zones;delete row.zones;}, row=>{row.amounts=[1,2,3];},
    row=>{row.zones[0]=null;}, row=>{row.zones[0]='2700';}, row=>{row.zones[0]=-1;},
    row=>{row.zones[0]=0.5;}, row=>{row.zones[0]=Number.MAX_SAFE_INTEGER+1;}
  ]) {
    const invalid=structuredClone(edited);
    change(invalid.find(row=>row.rule==='parking'));
    assert.deepEqual(feeDifferences(stampFees(invalid),now,fees,false),[]);
  }
  assert.deepEqual(feeDifferences(old,now,edited,false),[]);
  assert.deepEqual(feeDifferences(old,now,fees,true),[]);
  assert.deepEqual(feeDifferences(stampFees([...edited,...edited]),now,fees,false),[]);
  assert.deepEqual(feeDifferences(old,now,[...fees,...fees],false),[]);
  assert.deepEqual(feeDifferences(old,now,null,false),[]);
});
test('fee comparison preserves a valid zero baseline and ignores a separate invalid cell',()=>{
  const saved=structuredClone(fees);
  saved.find(t=>t.rule==='parking').zones=[null,12000,0];
  const lines=feeDifferences(stampFees(saved),stampFees(fees),fees,false);
  assert.equal(lines.length,1);
  assert.match(lines[0],/区域III.*€0 → 最新の表記 €80/);
});
