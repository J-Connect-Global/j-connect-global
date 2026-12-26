import {mkdir,readFile,rename,writeFile,stat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {validateConfig} from '../assets/js/advertising-policy.mjs';
export const emptyStore=()=>({version:1,contracts:[],reports:[]});
const isoDate=/^\d{4}-\d{2}-\d{2}$/;
const day=v=>typeof v==='string'&&isoDate.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const short=(v,n=250)=>typeof v==='string'&&v.length<=n&&!/[\x00-\x1f\x7f]/.test(v);
export function validateStore(store,slugs,house) {
  if(!store||store.version!==1||!Array.isArray(store.contracts)||!Array.isArray(store.reports)||store.contracts.length>2000||store.reports.length>10000)throw Error('Invalid private record file');
  const ids=new Set();
  for(const item of store.contracts) {
    if(!item||!short(item.id,80)||!item.id||ids.has(item.id)||!short(item.advertiser)||!item.advertiser||
       !short(item.contact)||!short(item.invoiceNumber,80)||!short(item.note,2000)||
       !['inquiry','draft','agreed','active','paused','ended'].includes(item.status)||
       !['not-issued','issued','paid','overdue','cancelled'].includes(item.invoiceStatus)||
       !['banner','pr-article'].includes(item.kind)||!Number.isSafeInteger(item.amountCents)||item.amountCents<0||
       !day(item.start)||!day(item.end)||item.end<item.start||!(item.renewal===''||day(item.renewal)))throw Error('Invalid contract '+String(item?.id||''));
    ids.add(item.id);
    // Draft records may keep an incomplete campaign (null), never publish them.
    if(item.campaign!==null) {
      if(item.kind!=='banner'||item.campaign.id!==item.id)throw Error('Campaign ID does not match the contract');
      validateConfig({schemaVersion:1,house,campaigns:[item.campaign],approval:null},slugs);
      // Dates in the contract are Berlin business dates; campaign exact UTC times
      // must refer to the same calendar days or the following exclusive end.
      const berlin=iso=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
      if(berlin(item.campaign.startsAt)!==item.start || ![item.end,new Date(Date.parse(item.end)+86400000).toISOString().slice(0,10)].includes(berlin(item.campaign.endsAt)))throw Error('Campaign dates disagree with contract '+item.id);
    }
  }
  for(const row of store.reports) {
    if(!row||!short(row.campaign,80)||!['family-list','family-article'].includes(row.placement)||!['ja','en'].includes(row.language)||
       !day(row.start)||!day(row.end)||row.end<row.start||!Number.isSafeInteger(row.impressions)||row.impressions<0||
       !Number.isSafeInteger(row.clicks)||row.clicks<0)throw Error('Invalid aggregate metrics');
  }
  return store;
}
export function publicExport(store,slugs,house) {
  // A record cannot publish itself: an owner explicitly exports the candidate,
  // then the release signer approves exact config and creative bytes.
  const campaigns=store.contracts.filter(c=>c.kind==='banner'&&c.campaign&&['agreed','active'].includes(c.status))
    .map(c=>({...c.campaign,enabled:true}));
  return validateConfig({schemaVersion:1,house,campaigns,approval:null},slugs);
}
export function reportTotals(rows) {
  const sums=new Map();
  for(const row of rows) {
    const key=[row.campaign,row.placement,row.language].join('|');
    const data=sums.get(key)||{campaign:row.campaign,placement:row.placement,language:row.language,impressions:0,clicks:0};
    data.impressions+=row.impressions;data.clicks+=row.clicks;sums.set(key,data);
  }
  return [...sums.values()].map(v=>({...v,ctr:v.impressions?100*v.clicks/v.impressions:null}));
}
export async function readStore(dir) {
  try{return JSON.parse(await readFile(path.join(dir,'private-records.json'),'utf8'));}
  catch(error){if(error.code==='ENOENT')return emptyStore();throw error;}
}
export async function saveStore(dir,store) {
  await mkdir(dir,{recursive:true,mode:0o700});
  const file=path.join(dir,'private-records.json'), temp=path.join(dir,'.records-'+randomUUID());
  try {
    const old=await readFile(file);
    await writeFile(path.join(dir,'private-records.previous.json'),old,{mode:0o600});
  }catch(error){if(error.code!=='ENOENT')throw error;}
  await writeFile(temp,JSON.stringify(store,null,2)+'\n',{mode:0o600,flag:'wx'});
  await rename(temp,file);
}
