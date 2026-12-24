import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { councilStamp, normalizeBaseline, changes, nextSeason, reportDay, countReports } from '../assets/js/living-updates/state.js';

const context={window:{}};
runInNewContext(readFileSync(new URL('../assets/js/living-updates/plan.js',import.meta.url),'utf8'),context);
const {trip}=context.window.JCPlan;
test('skip closed dates but allow short or late opening and the final day for each market',()=>{
  const today='2027-01-10';
  const visits=[
    ['port','2026-11-22',true],['dom','2026-11-22',false],
    ['port','2026-12-25',false],['heumarkt','2026-12-24',false],
    ['dom','2026-12-23',true],['dom','2026-12-26',false],
    ['port','2026-12-31',true],['port','2027-01-03',true],['port','2027-01-04',false],
    ['heumarkt','2027-01-10',true],['heumarkt','2027-01-11',false]
  ];
  for (const [site,day,expected] of visits) assert.equal(reportDay(site,day,today,trip),expected,site+' '+day);
  const items=visits.map(([site,day],i)=>({id:i+1,body:'[JC-ACCESS '+site+' '+day+' yes]'}));
  const result=countReports(items,()=>true,today,trip);
  assert.deepEqual([...result.values()].map(item=>item.yes),[3,1,1]);
});
test('roll two season years together only when a published successor exists',()=>{
  for (const [from,to] of [['2026-27','2027-28'],['2026-2027','2027-2028'],['2026','2027']]) {
    const key='events/cologne-carnival-'+from+'-guide/', next='events/cologne-carnival-'+to+'-guide/';
    assert.equal(nextSeason(key,{}),'');
    assert.equal(nextSeason(key,{[next]:{}}),next);
  }
});
test('legacy rechecks, other languages and editorial notes cannot fabricate a price change',()=>{
  const rows=[{rule:'test',unit:['単価','unit price'],amounts:[1,3],title:['題','title'],label:['項目','label'],note:['注釈','note'],agenda:'A'}];
  const stamp=(key,data,lang='ja')=>councilStamp(key,data,lang,'Title');
  const before=stamp('duesseldorf',rows),fees=stamp('local-trends',rows);
  const old={hash:'2026-12-19:'+JSON.stringify(rows),title:'Title'};
  assert.deepEqual(changes(normalizeBaseline('duesseldorf',old,'ja'),before),[]);
  assert.deepEqual(changes(normalizeBaseline('local-trends',old,'ja'),fees),[]);
  const edited=structuredClone(rows);
  edited[0].note[0]='訂正';
  assert.deepEqual(changes(before,stamp('duesseldorf',edited)),[4]);
  assert.deepEqual(changes(fees,stamp('local-trends',edited)),[]);
  assert.deepEqual(changes(stamp('duesseldorf',rows,'en'),stamp('duesseldorf',edited,'en')),[]);
  edited[0].amounts[1]=7;
  assert.deepEqual(changes(fees,stamp('local-trends',edited)),[2]);
});
