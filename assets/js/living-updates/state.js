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
  const year = key.match(/\b20\d\d\b/)?.[0];
  if(!year) return '';
  const candidate = key.replace(year,String(Number(year)+1));
  return catalog[candidate] ? candidate : '';
}
export function storeFor(storage, owner) {
  const id = () => storage.getItem('jcr:owner') || '';
  const key = (owner ? 'jcr:user:'+owner+':' : 'jcr:guest:')+'reader-updates-v1';
  return {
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
export function countReports(items, visible, today) {
  const counts = new Map(), seen = new Set();
  for (const row of items) {
    if(!row || !visible(row,false)) continue;
    const match = String(row.body||'').match(/(?:^|\n)\[JC-ACCESS (port|dom|heumarkt) (\d{4}-\d\d-\d\d) (yes|no)\](?:\r?\n|$)/);
    if(!match || !row.id || seen.has(row.id)) continue;
    const [,site,date,answer] = match;
    const time = Date.parse(date+'T00:00:00Z');
    if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date || date>today || Date.parse(today)-time>90*86400000) continue;
    seen.add(row.id);
    const total = counts.get(site)||{yes:0,no:0,latest:''};
    total[answer]++; if(date>total.latest) total.latest=date;
    counts.set(site,total);
  }
  return counts;
}
