'use strict';
const byId=id=>document.getElementById(id);
const token=document.querySelector('meta[name=jc-csrf]').content;
const status=byId('status'),form=byId('form'),editor=byId('editor');
let store,slugs,house,totals,editing=null;
const money=c=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(c/100);
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const plusDays=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
const api=async(url,options={})=>{const r=await fetch(url,{...options,headers:{'X-JConnect-Admin':token,'Content-Type':'application/json'}});const data=await r.json();if(!r.ok)throw Error(data.error||'通信エラー');return data;};
function message(str,error=false){status.textContent=str;status.classList.toggle('error',error);}
function td(row,v){const cell=document.createElement('td');cell.textContent=String(v??'');row.append(cell);return cell;}
function button(text,action){const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',action);return b;}
function render(){
  byId('count').textContent=store.contracts.length;
  byId('outstanding').textContent=money(store.contracts.filter(c=>['issued','overdue'].includes(c.invoiceStatus)).reduce((a,c)=>a+c.amountCents,0));
  const soon=store.contracts.filter(c=>c.status!=='ended'&&c.renewal&&c.renewal<=plusDays(today(),30));
  byId('renewals').textContent=soon.length;
  const rows=byId('contracts');rows.replaceChildren();
  for(const c of store.contracts){const row=document.createElement('tr');for(const v of [c.advertiser,c.kind,c.status,c.start+' – '+c.end,money(c.amountCents),c.invoiceStatus,c.renewal])td(row,v);td(row,'').append(button('編集',()=>edit(c)));rows.append(row);}
  const alerts=byId('alerts');alerts.replaceChildren();
  for(const c of store.contracts.filter(c=>c.status!=='ended'&&(c.end<=plusDays(today(),30)||(c.renewal&&c.renewal<=plusDays(today(),30))))){
    const li=document.createElement('li');li.textContent=c.advertiser+'：掲載終了 '+c.end+' / 更新連絡 '+(c.renewal||'未設定');alerts.append(li);
  }
  if(!alerts.children.length){const li=document.createElement('li');li.textContent='現在、30日以内の期限はありません。';alerts.append(li);}
  const reports=byId('reports');reports.replaceChildren();
  for(const a of totals){const row=document.createElement('tr');for(const v of [a.campaign,a.placement,a.language,a.impressions,a.clicks,a.ctr===null?'—':a.ctr.toFixed(2)+'%'])td(row,v);reports.append(row);}
}
const el=name=>form.elements.namedItem(name);
function edit(c){
  editing=c?.id||null;form.reset();el('id').readOnly=!!c;
  for(const name of ['id','advertiser','contact','kind','status','start','end','renewal','invoiceNumber','invoiceStatus','note'])el(name).value=c?.[name]??({kind:'banner',status:'inquiry',invoiceStatus:'not-issued',start:today(),end:plusDays(today(),90)}[name]||'');
  el('amount').value=c?c.amountCents/100:0;
  const campaign=c?.campaign;el('campaignEnabled').checked=!!campaign;el('list').checked=!!campaign?.list;
  el('startsAt').value=campaign?.startsAt||'';el('endsAt').value=campaign?.endsAt||'';
  for(const option of el('articleSlugs').options)option.selected=campaign?.articleSlugs.includes(option.value)||false;
  for(const lang of ['ja','en']){el(lang).checked=!!campaign?.languages.includes(lang);for(const field of ['Desktop','Mobile','Alt','Url'])el(lang+field).value=campaign?.creatives[lang]?.[field.toLowerCase()]||'';}
  editor.hidden=false;editor.scrollIntoView({block:'start'});
}
async function persist(next){const response=await api('/api/save',{method:'POST',body:JSON.stringify(next)});store=next;totals=response.totals;render();message('非公開台帳を保存しました。');}
form.addEventListener('submit',async e=>{
  e.preventDefault();try{
    const c={};for(const name of ['id','advertiser','contact','kind','status','start','end','renewal','invoiceNumber','invoiceStatus','note'])c[name]=el(name).value.trim();
    c.amountCents=Math.round(Number(el('amount').value)*100);c.campaign=null;
    if(c.kind==='banner'&&el('campaignEnabled').checked){
      const languages=['ja','en'].filter(lang=>el(lang).checked),creatives={};
      for(const lang of languages){creatives[lang]={};for(const field of ['Desktop','Mobile','Alt','Url'])creatives[lang][field.toLowerCase()]=el(lang+field).value.trim();}
      c.campaign={id:c.id,enabled:true,languages,list:el('list').checked,articleSlugs:[...el('articleSlugs').selectedOptions].map(o=>o.value),startsAt:el('startsAt').value.trim(),endsAt:el('endsAt').value.trim(),creatives};
    }
    const next={...store,contracts:editing?store.contracts.map(row=>row.id===editing?c:row):[...store.contracts,c]};
    await persist(next);editor.hidden=true;
  }catch(error){message(error.message,true);}
});
byId('cancel').onclick=()=>editor.hidden=true;byId('new').onclick=()=>edit(null);
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
byId('backup').onclick=()=>download('jconnect-advertising-PRIVATE-'+today()+'.json',store);
byId('public-export').onclick=async()=>{try{download('campaigns.json',await api('/api/public-export'));message('公開候補のみを出力しました。署名・CI・公開手順は別途実行します。');}catch(e){message(e.message,true);}};
byId('metrics').onchange=async e=>{
  try{
    const file=e.target.files[0];if(!file)return;
    const lines=(await file.text()).replace(/^\uFEFF/,'').trim().split(/\r?\n/);const fields='campaign,placement,language,start,end,impressions,clicks';
    if(lines.shift()!==fields)throw Error('CSVの列が仕様と一致しません。');
    const rows=lines.filter(Boolean).map(line=>{const a=line.split(',');if(a.length!==7)throw Error('CSV列数エラー');return{campaign:a[0],placement:a[1],language:a[2],start:a[3],end:a[4],impressions:Number(a[5]),clicks:Number(a[6])};});
    const next=[...store.reports];
    for(const row of rows){const conflict=next.findIndex(v=>v.campaign===row.campaign&&v.placement===row.placement&&v.language===row.language&&v.start<=row.end&&row.start<=v.end);if(conflict>=0){const prev=next[conflict];if(prev.start!==row.start||prev.end!==row.end)throw Error('重複する集計期間があります。');next[conflict]=row;}else next.push(row);}
    await persist({...store,reports:next});
  }catch(e){message(e.message,true);}finally{byId('metrics').value='';}
};
(async()=>{try{const data=await api('/api/data');({store,slugs,house,totals}=data);for(const slug of slugs){const option=document.createElement('option');option.value=option.textContent=slug;el('articleSlugs').append(option);}render();message('ローカル台帳を読み込みました。');}catch(e){message(e.message,true);}})();
