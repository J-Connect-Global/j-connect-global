import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const code = readFileSync(new URL('../assets/js/living-updates/plan.js', import.meta.url), 'utf8');
const env = {window:{location:{pathname:'/germany/ja/events/nrw-christmas-market-day-trips-2026/'}}};
runInNewContext(code, env);
const {trip, move, nextVisit, mount} = env.window.JCPlan;
const yes = (date,group,hour) => Array.from(trip(date,group,hour)).filter(r=>r.status==='match').map(r=>r.key);
const office = day => Array.from(move(day));

test('no extrapolation to a different season or invalid date', () => {
  for (const date of ['2025-12-15','2027-12-15','2026-11-31','2026-01-01','2027-02-31','',null]) {
    assert.equal(trip(date).length,0);
    assert.equal(move(date).length,0);
  }
  assert.equal(trip('2027-01-11').length,0);
  assert.equal(trip('2026-12-28','constructor').length,0);
  assert.equal(trip('2026-12-28','family',24).length,0);
  assert.equal(move('2027-02-01').length,0);
});

test('Cologne holiday closures, delayed opening, short days and next dates', () => {
  const match=(day,hour)=>yes(day,'cologne',hour);
  assert.deepEqual(match('2026-11-15',12),[]);
  assert.deepEqual(match('2026-11-22',17),[]);
  assert.deepEqual(match('2026-11-22',18),['port']);
  assert.deepEqual(match('2026-12-23'),['dom','heu','port']);
  assert.deepEqual(match('2026-12-23',21),['heu']);
  for (const day of ['2026-12-24','2026-12-25']) {
    assert.deepEqual(match(day),[]);
    assert.equal(nextVisit(day,'cologne',20),'2026-12-26');
  }
  assert.deepEqual(match('2026-12-26',21),[]);
  assert.deepEqual(match('2026-12-28'),['heu','port']);
  assert.deepEqual(match('2026-12-31',20),['heu']);
  assert.deepEqual(match('2027-01-03'),['heu','port']);
  assert.deepEqual(match('2027-01-10'),['heu']);
  assert.equal(nextVisit('2027-01-10','cologne',20),'');
});

test('family set covers seven specific markets and local exceptions', () => {
  const match=(day,hour)=>yes(day,'family',hour);
  assert.equal(match('2026-12-05',16).length,7);
  assert.deepEqual(match('2026-11-30',17),['dus','port','mun','val','maa']);
  assert.deepEqual(match('2026-12-24',14),['dus','val','maa']);
  assert.deepEqual(match('2026-12-24',15),['val','maa']);
  assert.deepEqual(match('2026-12-25',12),['maa']);
  assert.deepEqual(match('2026-12-25',18),[]);
  assert.deepEqual(match('2026-12-26',13),['port','val','maa']);
  assert.deepEqual(match('2026-12-26',18),['dus','port','maa']);
  assert.deepEqual(match('2026-12-30',18),['dus','port']);
  assert.deepEqual(match('2026-12-31',19),['port']);
  assert.deepEqual(match('2027-01-04'),[]);
});

test('exceptions take precedence over usual walk-in days', () => {
  assert.deepEqual(office('2026-12-23'),['walk','book']);
  for (const day of ['2026-12-24','2026-12-28','2026-12-30','2027-01-03'])
    assert.deepEqual(office(day),['holiday','limited']);
  assert.deepEqual(office('2027-01-04'),['walk','book']);
  assert.deepEqual(office('2027-01-05'),['book','book']);
  assert.deepEqual(office('2027-01-09'),['weekend','weekend']);
});

// Small DOM adapter lets the same zero-dependency checks exercise both locales.
class Node {
  constructor(tag){ this.tag=tag;this.children=[];this.value=''; }
  append(...nodes){ this.children.push(...nodes); }
  setAttribute(name,val){ this[name]=val; }
  addEventListener(name,fn){ this[name]=fn; }
  replaceChildren(...nodes){ this.children=nodes; }
  all(){ return [this,...this.children.flatMap(n=>n.all())]; }
  text(){ return this.all().filter(n=>n.tag!=='style').map(n=>n.textContent).join(' '); }
}
env.document={createElement:tag=>new Node(tag)};
for (const en of [false,true]) test('mount and interact in ' + (en ? 'EN':'JA'), () => {
  const box=new Node('root'), follow=[];
  const btn = pattern=>box.all().find(n=>n.tag==='button' && pattern.test(n.textContent));
  const setDay = day=>{
    const calendar=box.all().find(n=>n.type==='date');
    calendar.value=day;
    calendar.change();
  };
  mount(box,{en,mode:'trip',onFollow:key=>follow.push(key)});
  setDay('2026-12-25');
  assert.match(box.text(),en ? /1 of 7/ : /1／7/);
  btn(/20[:時]/).click();
  assert.match(box.text(),en ? /0 of 7/ : /0／7/);
  btn(/ベビーカー|stroller/).click();
  assert.match(box.text(),/1\.03/);
  btn(/My/).click();
  mount(box,{en,mode:'move',onFollow:key=>follow.push(key)});
  setDay('2026-12-28');
  assert.match(box.text(),en ? /All nine/ : /9窓口/);
  btn(/賃貸|lease/).click();
  assert.match(box.text(),en ? /Neither city/ : /両市とも/);
  btn(/My/).click();
  assert.deepEqual(follow,['nrw-winter','registration']);
  for (const element of box.all().filter(n=>n.tag==='a')) assert.ok(element.href.startsWith('https://'));
});

const {schedule,reviewVisit}=env.window.JCPlan;
test('a visit distinguishes changes from an unchanged early close',()=>{
  const baseline=schedule('cologne-winter','2026-12-31',20);
  const first=reviewVisit('cologne-winter',baseline,true);
  assert.equal(first.changed.length,0);
  assert.deepEqual(Array.from(first.matches),['Heumarkt · Scheduled 11:00–21:00']);
  assert.deepEqual(Array.from(first.notes),['Cologne Harbour · Outside hours 11:00–20:00']);
  const old=baseline.rows.find(r=>r.key==='port');
  old.status='match';old.end=21;
  const next=reviewVisit('cologne-winter',baseline,false);
  assert.equal(next.changed.length,1);
  assert.match(next.changed[0],/ケルン港.+21:00 → 指定時間外.+20:00/);
  assert.equal(reviewVisit('cologne-winter',next.current,false).changed.length,0);
});
test('registration, family visits and invalid data do not bleed into each other',()=>{
  const baseline=schedule('registration','2026-12-28');
  baseline.rows[0].status='walk';
  assert.match(reviewVisit('registration',baseline,true).changed[0],/Cologne.*Usually walk-in → Closed/);
  assert.equal(schedule('nrw-winter','2026-12-26').rows.length,7);
  assert.equal(schedule('cologne-winter','2026-12-26').rows.length,3);
  assert.equal(schedule('registration','2026-12-28',20),null);
  assert.equal(schedule('nrw-winter','2026-12-26','20'),null);
  assert.equal(schedule('constructor','2026-12-26'),null);
  assert.equal(reviewVisit('nrw-winter',{...baseline,day:'2028-12-12'}),null);
});
