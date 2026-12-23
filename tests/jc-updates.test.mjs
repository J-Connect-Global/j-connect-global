import test from 'node:test';
import assert from 'node:assert/strict';
import { articleStamp } from '../scripts/publish-reader-updates.mjs';
import { changes, storeFor, nextSeason, countReports } from '../assets/js/living-updates/state.js';
import { readFile } from 'node:fs/promises';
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
