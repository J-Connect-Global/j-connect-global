import {suggestQuestions, articlePath, valid, storeFor, changes, nextSeason, councilStamp, normalizeBaseline, feeDifferences, withSections, changedSections} from './state.js';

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
  'nrw-winter':['NRW発・子連れ7会場','Seven family outings from NRW','events/nrw-christmas-market-day-trips-2026/'],
  registration:['転入届','Residence registration','living/anmeldung-guide/'],
  duesseldorf:['デュッセルドルフの市政','Düsseldorf council','events/'],
  'local-trends':['地域の料金推移','Local fee trends','events/']
};
// Pin each render/action to one account. A sign-in may finish without navigation.
function currentStorage(){
  try {return storeFor(localStorage,localStorage.getItem('jcr:owner')||'');}
  catch {return {owner:null,load:()=>({}),save:()=>false};}
}
let catalogPromise;
const catalog = ()=> catalogPromise ||= fetch('/assets/data/living-updates/'+lang+'.json',{cache:'no-cache'})
  .then(r=>{if(!r.ok)throw Error();return r.json();}).catch(()=>{catalogPromise=null;return null;});
// One optional, language-wide resource. Never put a followed path, visit or
// user identifier in a request. Unchanged guides need no additional download.
let sectionsPromise;
async function loadSections(key,snapshot){
  if(!snapshot?.sectionRef)return snapshot;
  const path=topics[key]?.[2]||key;
  sectionsPromise ||= fetch('/assets/data/living-updates/'+lang+'-sections.json',{
    cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',
    signal:globalThis.AbortSignal?.timeout?.(3000)
  }).then(r=>r.ok?r.json():null).catch(()=>null);
  const index=await sectionsPromise;
  return withSections(snapshot,index?.[path]);
}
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
  return async (key,visit)=>{
    if(!Object.hasOwn(topics,key)&&!valid(key))return;
    const storage=view||currentStorage();
    const state=storage.load();
    if(!state[key]?.[lang]||visit){
      const snapshot=await loadSections(key,await stamp(key,await catalog()));
      if(!snapshot){note.textContent=retry;return;}
      const latest=storage.load();
      const baseline=latest[key]?.[lang]||snapshot;
      latest[key]={...latest[key],[lang]:visit?{...baseline,visit}:baseline};
      if(!storage.save(latest)){note.textContent=failed;return;}
    }
    const saved=visit?visit.day+(visit.hour===null?'':' '+visit.hour+':00')+' · ':'';
    note.replaceChildren(document.createTextNode(saved+t('この端末でフォロー中。次回の更新は ','Following on this device. Check ')),link('My J-Connect',base+'my/#my-updates'),document.createTextNode(t(' に表示します。',' for changes.')));
  };
}
async function myUpdates(){
  const root=panel(main.querySelector('.jcr-my-header')||main.querySelector('h1'),t('フォロー中の続報・保存した記事の変更','Followed topics and changes to saved guides'),'my-updates');
  const help=el('p',t('フォローした時点と公開中のガイドを比較します。記録はこのブラウザのみ。メールは送信しません。','Compare a guide with the edition you followed. Kept in this browser only. No emails.'));
  const note=status(root);
  const suggestions=el('div',undefined,'jcu-row'), results=el('div');
  root.prepend(help);root.append(results,suggestions);
  const names=[t('日付','Dates'),t('時刻','Times'),t('金額','Prices'),t('予約・販売','Bookings'),t('本文・見出し','Text or title')];
  const refresh=button(t('変更を再確認','Check for updates'),()=>{
    catalogPromise=null;
    sectionsPromise=null;
    render();
  });
  root.insertBefore(refresh,results);
  // Opt in per tab only. No subscription, account identifier or article details leave My.
  let serial=0, owner, timer, lastCheck=0;
  const watch=button(t('このタブで更新を見守る','Watch for changes in this tab'),()=>{
    if(timer)stopWatching();
    else {
      lastCheck=Date.now();
      timer=setInterval(()=>{if(!document.hidden)checkAgain();},15*60*1000);
      watch.setAttribute('aria-pressed','true');
      watch.textContent=t('自動確認を停止','Stop watching');
      refresh.click();
    }
  });
  const title=document.title;
  function stopWatching(){
    clearInterval(timer);
    timer=null;
    document.title=title;
    watch.textContent=t('このタブで更新を見守る','Watch for changes in this tab');
    watch.setAttribute('aria-pressed','false');
  }
  function checkAgain(){
    if(!timer||Date.now()-lastCheck<60000)return;
    lastCheck=Date.now();
    refresh.click();
  }
  watch.setAttribute('aria-pressed','false');
  results.before(watch,el('small',t('Myの表示中は15分ごと、タブに戻ったときは前回から1分以上で再確認します。変更件数はタブ名に表示します。','Checks every 15 minutes while My is visible and on return after a minute. The tab title shows the change count.')));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkAgain();});
  async function render(){
    const n=++serial;
    const storage=currentStorage();
    if(storage.owner!==owner){
      if(owner!==undefined)stopWatching();
      owner=storage.owner;
      results.replaceChildren();suggestions.replaceChildren();note.replaceChildren();
      root.parentElement.querySelector('summary').textContent=t('続報・保存記事の変更','Followed updates');
    }
    const index=await catalog();
    if(n!==serial)return;
    if(!index){note.textContent=retry;return;}
    const state=storage.load();
    const keys=Object.keys(state).filter(k=>valid(k)||Object.hasOwn(topics,k));
    if(keys.some(k=>state[k]?.[lang]?.visit))await import('./plan.js');
    if(n!==serial)return;
    const list=el('div'),choices=el('div',undefined,'jcu-row');
    const urgent=[],revised=[];
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
    const candidates=[...new Set([...Object.keys(topics),...(window.JConnectBookmarks?.savedPaths()||[]).map(articlePath).filter(k=>valid(k)&&index[k])])];
    let updated=0;
    for(const key of keys){
      const current=await stamp(key,index);
      if(n!==serial)return;
      const row=el('section',undefined,'jcu-item');
      const old=normalizeBaseline(key,state[key]?.[lang],lang);
      const path=topics[key]?.[2]||key;
      let priority=false,changed=false;
      if(current){
        row.append(link(current.title,base+path));
        const diff=changes(old,current);
        const newer=current.next&&old&&old.next!==current.next;
        const visit=old?.visit && window.JCPlan?.reviewVisit(key,old.visit,en);
        const scheduleChange=!!visit?.changed.length;
        changed=!!(newer||diff.length||scheduleChange);
        if(changed)updated++;
        if(visit){
          const past=visit.current.day<today;
          priority=scheduleChange&&!past;
          const heading=past?t('過去の予定','Past visit'):t('保存した予定','Saved visit');
          row.append(el('strong',heading+' · '+visit.when));
          if(scheduleChange){
            row.append(el('p',t('選んだ日時の変更','Changes affecting this visit')));
            visit.changed.forEach(line=>row.append(el('p',line)));
          }
          const detail=el('details');
          detail.append(el('summary',t('当日の注意・公表日程','Visit notes and published schedule')));
          detail.open=!past;
          for(const text of [...visit.matches,...visit.notes])detail.append(el('p',text));
          row.append(detail,link(t('別の日を調べる','Check another date'),base+path+'#visit-planner'));
          current.visit=visit.current;
        }else if(old?.visit){
          row.append(el('p',t('保存した日時の予定は現在確認できません。','The saved visit is outside the verified schedule.')));
          current.visit=old.visit;
        }
        if(newer)row.append(link(t('次のシーズンの記事を読む','Open the next season’s guide'),base+current.next));
        const label=!old?t('この言語で比較を開始できます','Start comparing this language'):diff.length?
          t('変更箇所　','Changed · ')+diff.map(i=>names[i]).join(' / '):newer?t('翌年版が公開されました','Next season’s guide is available'):t('比較開始時から変更なし','Unchanged since your last baseline');
        if(!scheduleChange||diff.length||newer)row.append(el('p',label));
        if(diff.length && old?.sections && current.sectionRef){
          const links=el('div');row.append(links);
          // Show the article-level notice immediately, even offline or if
          // the optional section list is still downloading.
          loadSections(key,current).then(latest=>{
            if(n!==serial || storage.owner!==currentStorage().owner)return;
            const sections=changedSections(old,latest);
            if(!sections.length)return;
            links.append(el('strong',t('変更のあった節を読む','Read updated sections')));
            for(const [id,title] of sections){
              const entry=el('div');
              entry.append(link(title,base+path+'#'+encodeURIComponent(id)));
              links.append(entry);
            }
          });
        }
        if(diff.includes(2)&&(key==='duesseldorf'||key==='local-trends')){
          for(const line of feeDifferences(old,current,window.JCNews.topics,en))row.append(el('p',line));
        }
        if(!old||changed)row.append(button(old?t('確認済みにする','Mark reviewed'):t('比較を開始','Start tracking'),()=>save(key,current)));
      } else row.append(el('p',t('現在の版を確認できません　','Current edition unavailable · ')+(old?.title||key)));
      row.append(button(t('フォローを解除','Unfollow'),()=>save(key,null)));
      if(priority)urgent.push(row);else if(changed)revised.push(row);else list.append(row);
    }
    for (const key of candidates.filter(k=>!keys.includes(k))) {
      const title=topics[key]?.[Number(en)]||index[key]?.title;
      if(title)choices.append(button('+ '+title,async()=>{await followHandler(note,storage)(key);await render();}));
    }
    if(n!==serial)return;
    list.prepend(...urgent,...revised);
    if(updated){
      const alert=el('p',urgent.length?
        t('予定に影響する変更が'+urgent.length+'件あります。日時を再確認してください。',urgent.length+' saved visit(s) affected. Check the dates and times.'):
        t('フォロー中の更新が'+updated+'件あります。',updated+' followed update(s).'),'jcu-status');
      alert.setAttribute('role','status');
      list.prepend(alert);
    }
    if(timer)document.title=updated?'('+updated+') '+title:title;
    results.replaceChildren(list);
    suggestions.replaceChildren(choices);
    if(choices.childElementCount)suggestions.prepend(el('strong',t('テーマ・ブックマークから選ぶ','Choose a topic or bookmark')));
    root.parentElement.querySelector('summary').textContent=t('続報・保存記事の変更','Followed updates')+' · '+updated+t('件の変更',' changed');
    async function save(k,value){
      if(value?.sectionRef){
        value=await loadSections(k,value);
        if(n!==serial)return;
      }
      const data=storage.load();
      if(value)data[k]={...data[k],[lang]:value};else delete data[k];
      if(!storage.save(data)){note.textContent=failed;return;}
      note.textContent=value?t('比較の基準を更新しました。','Baseline updated.'):t('フォローを解除しました。','Unfollowed.');
      render();
    }
  }
  window.addEventListener('jcr-personal-changed',render);
  window.addEventListener('storage',e=>{if(!e.key||e.key==='jcr:owner'||e.key.endsWith('reader-updates-v1'))render();});
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh.click();});
  await render();
}
async function init(){
  if(!main||document.querySelector('[data-jcu-ready]'))return;
  // The regional council panel is no longer shown above public news content.
  if(route==='events/'||route.startsWith('events/news/'))return;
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
  if(!body)return;
  if(/\/(?:elterngeld-guide-germany|birth-procedures-germany)\/$/.test(route))return (await import('./explore.js')).forms(api,body);
  const move=route==='living/anmeldung-guide/';
  const trip=/^events\/(cologne-christmas-markets-2026-guide|nrw-christmas-market-day-trips-2026)\/$/.test(route);
  if(!move && /^(?:events\/|living\/[^/]+-(?:travel-guide|weekend-trip)\/)/.test(route)){
    const headings=[...body.querySelectorAll('h2[id],h3[id]')].filter(h=>h.textContent.trim());
    if(headings.length){
      const box=panel(body,t('旅の条件から記事内を探す','Find sections for your trip'),'trip-interests',true);
      const controls=el('div',undefined,'jcu-row'), hits=status(box);
      hits.before(controls);
      // Match the whole railway term so bigrams like 中央 in 中央広場 do not count as transit.
      const searchHeadings=headings.map(h=>h.textContent
        .replace(/中央駅|地下鉄/g,'鉄道')
        .replace(/\bgetting (?:around|there)\b/gi,'transport'));
      const choices=[
        [t('雨の日','Rainy day'),'雨天 雨の日 屋内 室内 美術館 博物館 rainy rain indoor indoors museum museums'],
        [t('子連れ','With children'),'子連れ 子ども ベビーカー family children kids stroller'],
        [t('公共交通','Public transport'),'アクセス 交通 電車 列車 鉄道 バス トラム 最寄駅 乗換 train trains bus buses transport transportation transit station stations tram trams subway metro railway'],
        [t('予算','Budget'),'無料 料金 予算 入場料 cost costs budget prices free tickets']
      ];
      for(const [label,terms] of choices){
        const control=button(label,()=>{
          control.setAttribute('aria-pressed',String(control.getAttribute('aria-pressed')!=='true'));
          const query=choices.filter((_,i)=>controls.children[i].getAttribute('aria-pressed')==='true').map(c=>c[1]).join(' ');
          for(const b of controls.children)b.textContent=(b.getAttribute('aria-pressed')==='true'?'✓ ':'')+b.textContent.replace(/^✓ /,'');
          hits.replaceChildren();
          if(!query)return;
          const ranked=suggestQuestions(searchHeadings,query);
          if(!ranked.length)hits.textContent=t('該当する見出しがありません。','No matching headings.');
          for(const i of ranked){
            const h=headings[i];
            hits.append(el('p'));
            hits.lastElementChild.append(link(h.textContent.trim(),'#'+encodeURIComponent(h.id)));
          }
        });
        control.setAttribute('aria-pressed','false');
        controls.append(control);
      }
      box.prepend(el('small',t('複数選択できます。選んだ条件に近い見出しを最大2件表示します。天気はご自身で選択してください。','Select one or more interests for up to two related headings. Weather is a manual choice.')));
    }
  }
  if(trip||move){
    const root=panel(body,move?t('転入届 ｜ 市と日付で窓口を比較','Registration · Compare offices by city and date'):t('訪問日から開いている会場を探す','Which markets are open on your date?'),'visit-planner',true);
    const card=el('div');root.append(card);
    const note=status(root);
    await import('./plan.js');
    const questions=[...body.querySelectorAll('h2[id],h3[id]')].filter(h=>/[？?]$/.test(h.textContent.trim()));
    const next=el('div',undefined,'jcu-row');
    root.append(next);
    function onContext({day,family,stroller,late}){
      next.replaceChildren();
      if(!day||!questions.length)return;
      const terms=[
        family||stroller?'子ども 赤ちゃん 連れ ベビーカー babies children stroller family':'',
        day.startsWith('2027-01')?'年始 何日 January':'',
        /^2026-12-2[45]$/.test(day)?'12月24 25日 営業 Christmas December 24 25':'',
        late?'夜 閉場 日帰り evening closing day trip':'',
        '入場料 現金 cash admission'
      ];
      const indices=suggestQuestions(questions.map(h=>h.textContent),terms.join(' '));
      if(indices.length)next.append(el('strong',t('この条件でよくある質問','Questions for this visit')));
      for(const i of indices){
        const h=questions[i];
        next.append(link(h.textContent.trim(),'#'+encodeURIComponent(h.id)));
      }
    }
    window.JCPlan.mount(card,{en,mode:move?'move':'trip',onFollow:followHandler(note),onContext});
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
