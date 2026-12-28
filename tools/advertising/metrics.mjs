// Shared by the loopback console and its save validator. Dates include both endpoints.
const header='campaign,placement,language,start,end,impressions,clicks';
const series=row=>JSON.stringify([row.campaign,row.placement,row.language]);
const period=row=>JSON.stringify([series(row),row.start,row.end]);
export function checkPeriods(rows) {
  const groups=new Map();
  for(const row of rows) {
    if(!row.campaign.trim()||row.campaign!==row.campaign.trim())throw Error('集計のキャンペーンIDを確認してください。');
    const key=series(row);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  for(const group of groups.values()) {
    group.sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0);
    for(let i=1;i<group.length;i++) {
      if(group[i].start<=group[i-1].end)throw Error('重複する集計期間があります。終了日も集計期間に含まれます。');
    }
  }
}
function count(value,line) {
  if(!/^[0-9]+$/.test(value)||!Number.isSafeInteger(Number(value)))
    throw Error('CSV '+line+'行目の表示・クリックは0以上の整数で入力してください。空欄は0として扱いません。');
  return Number(value);
}
export function mergeReports(existing,csv) {
  const lines=csv.replace(/^\uFEFF/,'').split(/\r?\n/);
  if(lines[0]!==header)throw Error('CSVの列が仕様と一致しません。');
  checkPeriods(existing);
  const changes=new Map();
  for(let i=1;i<lines.length;i++) {
    if(!lines[i].trim())continue;
    const fields=lines[i].split(',').map(s=>s.trim());
    if(fields.length!==7)throw Error('CSV '+(i+1)+'行目の列数が違います。');
    const [campaign,placement,language,start,end]=fields;
    if(!campaign)throw Error('CSV '+(i+1)+'行目のキャンペーンIDが空欄です。');
    const row={campaign,placement,language,start,end,impressions:count(fields[5],i+1),clicks:count(fields[6],i+1)};
    const key=period(row),old=changes.get(key);
    if(old && (row.impressions!==old.impressions||row.clicks!==old.clicks))
      throw Error('同じCSV内で同一期間の数値が一致しません。');
    changes.set(key,row);
  }
  if(!changes.size)throw Error('CSVに集計データがありません。');
  const next=new Map(existing.map(row=>[period(row),row]));
  for(const [key,row] of changes)next.set(key,row);
  const result=[...next.values()];
  checkPeriods(result);
  return result;
}
