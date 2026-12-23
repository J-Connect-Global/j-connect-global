// Only a reader's own browser sees the list of followed topics and comparison baseline.
export const articlePath = u => u.replace(/^\/germany\/(?:ja|en)\//, '');
export const valid = k => /^(?:events|living|learn-german)\/[a-z0-9/-]+\/$/.test(k);
export function changes(a,b){
  if (!a || !b || a.hash === b.hash && a.title === b.title) return [];
  const changed = [0,1,2,3].filter(i=>a.parts?.[i]!==b.parts?.[i]);
  return changed.length ? changed : [4];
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
  return !trip || trip(date,'cologne').some(row=>row.key===key && row.status==='match');
}
export function countReports(items, visible, today, trip) {
  const counts = new Map(), seen = new Set();
  for (const row of items) {
    if(!row || !visible(row,false)) continue;
    const match = String(row.body||'').match(/(?:^|\n)\[JC-ACCESS (port|dom|heumarkt) (\d{4}-\d\d-\d\d) (yes|no)\](?:\r?\n|$)/);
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
