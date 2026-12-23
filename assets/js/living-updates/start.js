import {articlePath, valid, storeFor, changes, nextSeason, councilStamp, normalizeBaseline} from './state.js';

const route = articlePath(location.pathname.replace(/index\.html$/,''));
const en = document.documentElement.lang === 'en';
const lang = en?'en':'ja';
const t = (ja,eng)=>en?eng:ja;
const base = '/germany/'+lang+'/';
const main = document.querySelector('main');
function el(tag, text, cls){
  const n = document.createElement(tag);
  if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function link(text,href){const a=el('a',text);a.href=href;return a;}
function button(text,run){const b=el('button',text);b.type='button';b.addEventListener('click',run);return b;}
function panel(anchor,title,id,before=false){
  const wrap=el('details',undefined,'jcu');
  wrap.id=id;
  const inside=el('div',undefined,'jcu-inner');
  wrap.append(el('summary',title),inside);
  if(before)anchor.before(wrap);else anchor.after(wrap);
  if(location.hash==='#'+id){
    wrap.open=true;
    requestAnimationFrame(()=>wrap.scrollIntoView({block:'start'}));
  }
  return inside;
}
function status(parent){
  const p=el('div',undefined,'jcu-status');
  p.setAttribute('role','status');parent.append(p);return p;
}
const retry=t('情報を読み込めません。オンラインで再度お試しください。','Could not load updates. Please retry when online.');
const failed=t('この端末に保存できません。ブラウザの保存設定を確認してください。','Cannot save here. Check your browser storage settings.');
const topics={
  'cologne-winter':['ケルンの冬','Cologne in winter','events/cologne-christmas-markets-2026-guide/'],
  registration:['転入届','Residence registration','living/anmeldung-guide/'],
  duesseldorf:['デュッセルドルフの市政','Düsseldorf council','events/#local-fees'],
  'local-trends':['地域の料金推移','Local fee trends','events/#local-fees']
};
// Pin each render/action to one account. A sign-in may finish without navigation.
function currentStorage(){
  try {return storeFor(localStorage,localStorage.getItem('jcr:owner')||'');}
  catch {return {owner:null,load:()=>({}),save:()=>false};}
}
let catalogPromise;
const catalog = ()=> catalogPromise ||= fetch('/assets/data/living-updates/'+lang+'.json',{cache:'no-cache'})
  .then(r=>{if(!r.ok)throw Error();return r.json();}).catch(()=>{catalogPromise=null;return null;});
async function stamp(key, index){
  if (key==='duesseldorf'||key==='local-trends'){
    await import('./news.js');
    return councilStamp(key,window.JCNews.topics,lang,topics[key][Number(en)]);
  }
  const path=topics[key]?.[2]||key;
  const current=index?.[path];
  if(!current)return null;
  return {...current,next:nextSeason(path,index)};
}
function followHandler(note,view){
  return async key=>{
    if(!Object.hasOwn(topics,key)&&!valid(key))return;
    const storage=view||currentStorage();
    const state=storage.load();
    if(!state[key]?.[lang]){
      const snapshot=await stamp(key,await catalog());
      if(!snapshot){note.textContent=retry;return;}
      const latest=storage.load();
      if(!latest[key]?.[lang])latest[key]={...latest[key],[lang]:snapshot};
      if(!storage.save(latest)){note.textContent=failed;return;}
    }
    note.replaceChildren(document.createTextNode(t('この端末でフォロー中。次回の更新は ','Following on this device. Check ')),link('My J-Connect',base+'my/#my-updates'),document.createTextNode(t(' に表示します。',' for changes.')));
  };
}
async function myUpdates(){
  const root=panel(main.querySelector('.jcr-my-header')||main.querySelector('h1'),t('フォロー中の続報・保存した記事の変更','Followed topics and changes to saved guides'),'my-updates');
  const help=el('p',t('フォローした時点と公開中のガイドを比較します。記録はこのブラウザのみ。メールは送信しません。','Compare a guide with the edition you followed. Kept in this browser only. No emails.'));
  const note=status(root);
  const suggestions=el('div',undefined,'jcu-row'), results=el('div');
  root.prepend(help);root.append(results,suggestions);
  const names=[t('日付','Dates'),t('時刻','Times'),t('金額','Prices'),t('予約・販売','Bookings'),t('本文・見出し','Text or title')];
  let serial=0, owner;
  async function render(){
    const n=++serial;
    const storage=currentStorage();
    if(storage.owner!==owner){
      owner=storage.owner;
      results.replaceChildren();suggestions.replaceChildren();note.replaceChildren();
      root.parentElement.querySelector('summary').textContent=t('続報・保存記事の変更','Followed updates');
    }
    const index=await catalog();
    if(n!==serial)return;
    if(!index){note.textContent=retry;return;}
    const state=storage.load();
    const keys=Object.keys(state).filter(k=>valid(k)||Object.hasOwn(topics,k));
    const list=el('div'),choices=el('div',undefined,'jcu-row');
    const candidates=[...new Set([...Object.keys(topics),...(window.JConnectBookmarks?.savedPaths()||[]).map(articlePath).filter(k=>valid(k)&&index[k])])];
    let updated=0;
    for(const key of keys){
      const current=await stamp(key,index);
      if(n!==serial)return;
      const row=el('section',undefined,'jcu-item');
      const old=normalizeBaseline(key,state[key]?.[lang],lang);
      const path=topics[key]?.[2]||key;
      if(current){
        row.append(link(current.title,base+path));
        const diff=changes(old,current);
        const newer=current.next&&old&&old.next!==current.next;
        if(newer||diff.length)updated++;
        if(newer)row.append(link(t('次のシーズンの記事を読む','Open the next season’s guide'),base+current.next));
        const label=!old?t('この言語で比較を開始できます','Start comparing this language'):diff.length?
          t('変更箇所　','Changed · ')+diff.map(i=>names[i]).join(' / '):newer?t('翌年版が公開されました','Next season’s guide is available'):t('比較開始時から変更なし','Unchanged since your last baseline');
        row.append(el('p',label));
        if(!old||diff.length||newer)row.append(button(old?t('確認済みにする','Mark reviewed'):t('比較を開始','Start tracking'),()=>save(key,current)));
      } else row.append(el('p',t('現在の版を確認できません　','Current edition unavailable · ')+(old?.title||key)));
      row.append(button(t('フォローを解除','Unfollow'),()=>save(key,null)));
      if(newerFirst(row))list.prepend(row);else list.append(row);
      function newerFirst(){return !!current && !!old && (old.hash!==current.hash||old.next!==current.next);}
    }
    for (const key of candidates.filter(k=>!keys.includes(k))) {
      const title=topics[key]?.[Number(en)]||index[key]?.title;
      if(title)choices.append(button('+ '+title,async()=>{await followHandler(note,storage)(key);await render();}));
    }
    if(n!==serial)return;
    results.replaceChildren(list);
    suggestions.replaceChildren(choices);
    if(choices.childElementCount)suggestions.prepend(el('strong',t('テーマ・ブックマークから選ぶ','Choose a topic or bookmark')));
    root.parentElement.querySelector('summary').textContent=t('続報・保存記事の変更','Followed updates')+' · '+updated+t('件の変更',' changed');
    function save(k,value){
      const data=storage.load();
      if(value)data[k]={...data[k],[lang]:value};else delete data[k];
      if(!storage.save(data)){note.textContent=failed;return;}
      note.textContent=value?t('比較の基準を更新しました。','Baseline updated.'):t('フォローを解除しました。','Unfollowed.');
      render();
    }
  }
  window.addEventListener('jcr-personal-changed',render);
  window.addEventListener('storage',e=>{if(!e.key||e.key==='jcr:owner'||e.key.endsWith('reader-updates-v1'))render();});
  window.addEventListener('pageshow',e=>{if(e.persisted)render();});
  await render();
}
async function init(){
  if(!main||document.querySelector('[data-jcu-ready]'))return;
  const style=el('link');style.rel='stylesheet';style.href='/assets/js/living-updates/style.css';style.dataset.jcuReady='';document.head.append(style);
  const body=main.querySelector('.article-body');
  const api={t,el,link,button,panel,status,base,main,en,route};
  if(route==='my/')return myUpdates();
  if(route==='living/travel/')return (await import('./explore.js')).photos(api);
  if(route==='community/'||route==='community/post/'){
    if(route==='community/post/'&&!new URLSearchParams(location.search).has('jcVisit'))return;
    const [explore]=await Promise.all([import('./explore.js'),import('./plan.js')]);
    return route==='community/'?explore.reports(api):explore.draft(api);
  }
  if(route==='events/'||route.startsWith('events/news/')){
    const anchor=body||main.querySelector('#news .jc-opening');
    if(!anchor)return;
    const root=panel(anchor,t('地域の続報 ｜ デュッセルドルフ市の料金と決定の経緯','Local follow-up · Düsseldorf fees and decisions'),'local-fees',!!body);
    const card=el('div');root.append(card);
    const note=status(root);
    await import('./news.js');
    window.JCNews.mount(card,{en,onFollow:followHandler(note)});
    return;
  }
  if(!body)return;
  if(/\/(?:elterngeld-guide-germany|birth-procedures-germany)\/$/.test(route))return (await import('./explore.js')).forms(api,body);
  const move=route==='living/anmeldung-guide/';
  const trip=/^events\/(cologne-christmas-markets-2026-guide|nrw-christmas-market-day-trips-2026)\/$/.test(route);
  if(trip||move){
    const root=panel(body,move?t('転入届 ｜ 市と日付で窓口を比較','Registration · Compare offices by city and date'):t('訪問日から開いている会場を探す','Which markets are open on your date?'),'visit-planner',true);
    const card=el('div');root.append(card);
    const note=status(root);
    await import('./plan.js');
    window.JCPlan.mount(card,{en,mode:move?'move':'trip',onFollow:followHandler(note)});
    if(trip)root.append(link(t('ベビーカーでの入口情報・現地報告','Stroller access and local reports'),base+'community/#access-reports'));
  }
  if(!move && /^events\//.test(route)){
    const block=el('div',undefined,'jcu jcu-season');
    const note=status(block);
    block.prepend(button(t('次回開催・予約情報の更新を追う','Track next season and booking updates'),()=>followHandler(note)(route)));
    block.append(el('small',t('同じ特集の更新や翌年版の公開を端末のMyで確認できます。','Check My on this device for revisions and the next annual guide.')));
    body.after(block);
  }
}
init().catch(()=>{ /* The original editorial content stays available. */ });
