// Only a reader's own browser sees the list of followed topics and comparison baseline.
export const articlePath = u => u.replace(/^\/germany\/(?:ja|en)\//, '');
export const valid = k => /^(?:events|living|learn-german)\/[a-z0-9/-]+\/$/.test(k);
export function changes(a,b){
  if (!a || !b || a.hash === b.hash && a.title === b.title) return [];
  const changed = [0,1,2,3].filter(i=>a.parts?.[i]!==b.parts?.[i]);
  return changed.length ? changed : [4];
}
const fingerprint = value => typeof value==='string' && /^[a-f0-9]{20}$/.test(value);
function validSections(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length>100) return false;
  const ids=new Set(), titles=new Set();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length!==3) return false;
    const [id,title,hash]=row;
    if (typeof id!=='string' || !/^[\p{L}\p{M}\p{N}_-]{1,160}$/u.test(id) ||
        typeof title!=='string' || !title.trim() || title.length>256 || !fingerprint(hash) ||
        ids.has(id) || titles.has(title)) return false;
    ids.add(id);titles.add(title);
  }
  return true;
}
export function withSections(stamp,entry) {
  // The two static resources can arrive from different deployments.
  if (!fingerprint(stamp?.sectionRef) || !Array.isArray(entry) ||
      entry[0]!==stamp.sectionRef || !validSections(entry[1])) return stamp;
  return {...stamp,sections:entry[1]};
}
export function changedSections(before,after) {
  if (!fingerprint(before?.hash) || !fingerprint(after?.hash) || before.hash===after.hash ||
      !validSections(before.sections) || !validSections(after.sections)) return [];
  // Match by anchor AND heading. An English heading can change while its
  // Japanese anchor stays the same, and generated ordinal IDs can be reused.
  const old = new Map(before.sections.map(row=>[row[0],row]));
  return after.sections.filter(([id,title,hash])=>{
    const prior=old.get(id);
    return prior && prior[1]===title && prior[2]!==hash;
  }).slice(0,3);
}
export function nextSeason(key, catalog) {
  if (!/christmas|striezelmarkt|carnival|festival|winter|japan-day/.test(key)) return '';
  const match=key.match(/\b(20\d\d)(?:-(20\d\d|\d\d))?\b/);
  if (!match) return '';
  const [,year,end]=match;
  const next=String(Number(year)+1);
  // Only roll over an actual two-year season, never a month or arbitrary suffix.
  const span=end && end===next.slice(-end.length);
  const candidate = span
    ? key.replace(match[0],next+'-'+String(Number(year)+2).slice(-end.length))
    : key.replace(year,next);
  return catalog[candidate] ? candidate : '';
}
// Track editorial changes in the selected language. A source recheck alone
// must not generate a notice. Fee followers only track comparable price series.
export function councilStamp(key,rows,lang,title) {
  const local=lang==='en'?1:0;
  const ordered=[...rows].sort((a,b)=>a.rule.localeCompare(b.rule));
  const prices=ordered.map(r=>[r.rule,r.unit[local],r.amounts,r.zones]);
  const details=key==='local-trends' ? [] :
    ordered.map(r=>[r.rule,r.agenda,r.page,r.label[local],r.title[local],r.note[local]]);
  return {title,hash:JSON.stringify([prices,details]),parts:[null,null,JSON.stringify(prices),null]};
}
// These are the fixed columns in news.js. Never infer a new period from today's
// date or compare a proposed zone fee with the former city-wide flat rate.
const feeColumns = new Map([
  ['waste', [2025, 2026, 2027]],
  ['certificate', [2026, 2027]],
  ['parking', ['I', 'II', 'III']]
]);
function feeRows(stamp) {
  const raw = stamp?.parts?.[2];
  if (!Array.isArray(stamp?.parts) || typeof raw !== 'string') return [];
  try {
    const rows = JSON.parse(raw);
    return Array.isArray(rows) ? rows : [];
  } catch { return []; }
}
export function feeDifferences(old, current, topics, en) {
  if (!Array.isArray(topics)) return [];
  const before = feeRows(old), after = feeRows(current);
  const lines = [], lang = en ? 1 : 0;
  const money = n => '€' + Math.floor(n / 100) + (n % 100 ? '.' + String(n % 100).padStart(2, '0') : '');
  const cents = n => Number.isSafeInteger(n) && n >= 0;
  for (const [rule, columns] of feeColumns) {
    const matches = topics.filter(row => row?.rule === rule);
    if (matches.length !== 1) continue;
    const topic = matches[0], parking = rule === 'parking';
    const unit = topic.unit?.[lang], label = topic.label?.[lang];
    if (!Array.isArray(topic.unit) || !Array.isArray(topic.label) ||
        ![unit,label].every(s => typeof s === 'string' && s.trim())) continue;
    const published = parking ? topic.zones : topic.amounts;
    if (!Array.isArray(published) || published.length !== columns.length) continue;
    const select = rows => {
      const found = rows.filter(row => Array.isArray(row) && row[0] === rule);
      if (found.length !== 1) return;
      const row = found[0];
      if (row.length !== 4 || row[1] !== unit || row[parking ? 2 : 3] !== null) return;
      const values = row[parking ? 3 : 2];
      if (Array.isArray(values) && values.length === columns.length) return values;
    };
    const a = select(before), b = select(after);
    if (!a || !b) continue;
    columns.forEach((column, i) => {
      if (!cents(a[i]) || !cents(b[i]) || a[i] === b[i] || b[i] !== published[i]) return;
      const scope = parking
        ? (en ? 'Zone ' + column + ' · 2027 planned fee' : '区域' + column + '・2027年予定額')
        : (en ? String(column) : column + '年');
      lines.push(en
        ? label + ' · ' + scope + ' · ' + unit + ' — Saved ' + money(a[i]) + ' → Latest ' + money(b[i])
        : label + '（' + scope + '・' + unit + '） 比較開始時の表記 ' + money(a[i]) + ' → 最新の表記 ' + money(b[i]));
    });
  }
  return lines;
}
export function normalizeBaseline(key,old,lang) {
  if (!old || !['duesseldorf','local-trends'].includes(key) ||
      !/^\d{4}-\d{2}-\d{2}:\[/.test(old.hash)) return old;
  try {return councilStamp(key,JSON.parse(old.hash.slice(11)),lang,old.title);}
  catch {return old;}
}
export function storeFor(storage, owner) {
  const id = () => storage.getItem('jcr:owner') || '';
  const key = (owner ? 'jcr:user:'+owner+':' : 'jcr:guest:')+'reader-updates-v1';
  return {
    owner,
    load(){
      try {
        if(id()!==owner) return {};
        const data = JSON.parse(storage.getItem(key));
        return data && !Array.isArray(data) && typeof data==='object' ? data : {};
      } catch { return {}; }
    },
    save(data){
      try {
        if(id()!==owner) return false;
        if(!Object.keys(data).length) storage.removeItem(key);
        else storage.setItem(key,JSON.stringify(data));
        return true;
      } catch { return false; }
    }
  };
}
// Use calendar days, not the current time. Delayed openings still count.
export function reportDay(site,date,today,trip) {
  const time=Date.parse(date+'T00:00:00Z');
  if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date ||
      date>today || Date.parse(today)-time>90*86400000) return false;
  const key=site==='heumarkt' ? 'heu' : site;
  return !trip || trip(date,['dus','mon','mun','mer','val','maa'].includes(site)?'family':'cologne').some(row=>row.key===key && row.status==='match');
}
export function countReports(items, visible, today, trip) {
  const counts = new Map(), seen = new Set();
  for (const row of items) {
    if(!row || !visible(row,false)) continue;
    const match = String(row.body||'').match(/(?:^|\n)\[JC-ACCESS (port|dom|heumarkt|dus|mon|mun|mer|val|maa) (\d{4}-\d\d-\d\d) (yes|no)\](?:\r?\n|$)/);
    if(!match || !row.id || seen.has(row.id)) continue;
    const [,site,date,answer] = match;
    if(!reportDay(site,date,today,trip)) continue;
    seen.add(row.id);
    const total = counts.get(site)||{yes:0,no:0,latest:''};
    total[answer]++; if(date>total.latest) total.latest=date;
    counts.set(site,total);
  }
  return counts;
}

// Nearest-neighbour retrieval over the article's own published FAQ. The query
// is generated from planner choices only. Never send or store a visit profile.
export function suggestQuestions(headings,context) {
  const tokens=text=>new Set((text.normalize('NFKC').toLowerCase().match(/[a-z0-9]+|[ぁ-ヿ一-龥]+/gu)||[])
    .flatMap(w=>/^[a-z0-9]/.test(w)?[w]:Array.from(w.slice(1),(_,i)=>w.slice(i,i+2))));
  const query=tokens(context);
  const docs=headings.map(tokens);
  const weight=term=>1+Math.log((1+docs.length)/(1+docs.filter(doc=>doc.has(term)).length));
  return docs.map((doc,i)=>({i,score:[...doc].reduce((sum,w)=>sum+(query.has(w)?weight(w):0),0)/Math.sqrt(doc.size||1)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,2).map(x=>x.i);
}
