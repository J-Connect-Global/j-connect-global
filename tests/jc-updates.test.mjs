import test from 'node:test';
import assert from 'node:assert/strict';
import { articleStamp, articleSections, publishUpdates } from '../scripts/publish-reader-updates.mjs';
import { changes, storeFor, nextSeason, countReports, councilStamp, normalizeBaseline, feeDifferences, changedSections, withSections } from '../assets/js/living-updates/state.js';
import { readFile, mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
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
const sectionPage=body=>'<h1>Test</h1><div class="article-body">'+body+'</div>';
const snapshot=body=>({...guide(body),sections:articleSections(sectionPage(body))});
test('only a matching anchor and heading can identify a changed section',()=>{
  const first='<h2 id="出発"><span class="article-anchor-alias" id="alias"></span>Time &amp; place</h2>';
  const fixed='<h2 id="帰り">帰りの便</h2>17:30';
  const old=snapshot(first+'09:00'+fixed);
  const now=snapshot(fixed+first+'10:00');
  assert.deepEqual(changes(old,now),[1]);
  assert.deepEqual(changedSections(old,now).map(row=>row.slice(0,2)),[['出発','Time & place']]);
  assert.deepEqual(changedSections(old,snapshot(fixed+first+'09:00')),[]);
  assert.deepEqual(changedSections(old,snapshot(first.replace('Time','Fare')+'€20')),[]);
  assert.deepEqual(changedSections(old,snapshot(first.replace('出発','到着')+'11:00')),[]);
  assert.deepEqual(changedSections(guide('unchanged legacy format'),now),[]);
  assert.deepEqual(changedSections(now,now),[]);
});
test('invalid headings stop the previous section and unrelated panels do not leak into links',()=>{
  const html='<h2 id="a">One</h2>First<h2>No id</h2>Second'+
    '<h2 id="b">Two</h2>A<h2 id="c">Two</h2>B<h2 id="d">Three</h2>C'+
    '<h2 id="bad#fragment">Four</h2>D<h2 id="hidden" hidden>Five</h2>E';
  const rows=articleSections(sectionPage(html)+'<aside id="d"><h2 id="links">Related</h2></aside>');
  assert.deepEqual(rows,articleSections(sectionPage('<h2 id="a">One</h2>First')));
  const before=snapshot('<h2 id="a">One</h2>First');
  const after=snapshot('<h2 id="a">One</h2><p>First</p><nav>Next</nav><aside>Related</aside>'+
    '<!-- <h2 id="a">HTML</h2> --><script>1</script><div hidden>Hidden</div>');
  assert.deepEqual(changedSections(before,after),[]);
});
test('show at most three known changes and reject stale, duplicate or corrupted snapshots',()=>{
  const list=n=>[1,2,3,4].map(i=>'<h2 id="section-'+i+'">Line '+i+'</h2>'+n).join('');
  const old=snapshot(list('before')), now=snapshot(list('after'));
  assert.deepEqual(changedSections(old,now).map(row=>row[0]),['section-1','section-2','section-3']);
  const bare={...guide(list('after')),sectionRef:'a'.repeat(20)};
  const extra=withSections(bare,[bare.sectionRef,now.sections]);
  assert.equal(changedSections(old,extra).length,3);
  assert.equal(withSections(bare,['b'.repeat(20),now.sections]),bare);
  for(const rows of [null,{},[],[null],[[{},'Title',old.hash]],[['a?b','Title',old.hash]],
      [['id','',old.hash]],[['id','Title','?']],[...now.sections,now.sections[0]]]){
    assert.equal(withSections(bare,[bare.sectionRef,rows]),bare);
    assert.deepEqual(changedSections({...old,sections:rows},extra),[]);
  }
});
test('publisher pairs each language with its own optional index and excludes noindex pages',async t=>{
  const site=await mkdtemp(join(tmpdir(),'jc-section-test-'));
  t.after(()=>rm(site,{recursive:true,force:true}));
  const guideKey='living/anmeldung-guide/', excluded='events/cologne-christmas-markets-2026-guide/';
  const folder=join(site,'assets/data/living-updates');
  for(const lang of ['ja','en']){
    const write=async (key,html)=>{
      const dir=join(site,'germany',lang,key);
      await mkdir(dir,{recursive:true});
      await writeFile(join(dir,'index.html'),html);
    };
    const html=sectionPage('<h2 id="窓口">'+(lang==='ja'?'窓口':'Office')+'</h2>12:00');
    await write(guideKey,html);
    await write(excluded,'<meta content="noindex,follow" name="robots">'+html);
  }
  await publishUpdates(site,true);
  for(const lang of ['ja','en']){
    const read=async ending=>JSON.parse(await readFile(join(folder,lang+ending+'.json'),'utf8'));
    const index=await read(''), sections=await read('-sections');
    assert.deepEqual(Object.keys(index),[guideKey]);
    assert.deepEqual(Object.keys(sections),[guideKey]);
    const row=withSections(index[guideKey],sections[guideKey]).sections[0];
    assert.deepEqual(row.slice(0,2),['窓口',lang==='ja'?'窓口':'Office']);
  }
});
test('additional markets use the family schedule and exclude closed visits',()=>{
  const rows=['mon','mun','mer','val','maa'].map(id=>({id,body:'[JC-ACCESS '+id+' 2026-12-05 yes]'}));
  const open=(day,group)=>group==='family'?rows.map(({id})=>({key:id,status:id==='mon'?'closed':'match'})):[];
  assert.deepEqual([...countReports(rows,()=>true,'2026-12-27',open).keys()],['mun','mer','val','maa']);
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
test('Düsseldorf reports use the family calendar and respect Christmas closure',async()=>{
  const {reportDay}=await import('../assets/js/living-updates/state.js');
  const trip=(date,group)=>group==='family'?[{key:'dus',status:date.endsWith('25')?'closed':'match'}]:[];
  assert.equal(reportDay('dus','2026-12-25','2026-12-26',trip),false);
  assert.equal(reportDay('dus','2026-12-26','2026-12-26',trip),true);
});
test('rank real local questions, never suggest an unmatched answer',async()=>{
  const {suggestQuestions}=await import('../assets/js/living-updates/state.js');
  assert.deepEqual(suggestQuestions(['入場料は必要？','子どもや赤ちゃん連れでも楽しめる？'],'赤ちゃん 子ども'),[1]);
  assert.deepEqual(suggestQuestions(['Cash?','When in January?'],'January'),[1]);
  assert.deepEqual(suggestQuestions(['When?'],'tickets'),[]);
});
