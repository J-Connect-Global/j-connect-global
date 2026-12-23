import {countReports,reportDay} from './state.js';

// Search approved photos already visible in the travel index. Never infer accessibility from a photo.
const scenes={
  'aachen-day-trip':'大聖堂 教会 アーヘン 旧市街 建築 cathedral church old town architecture',
  'cologne-city-guide':'教会 ケルン 旧市街 建築 church old town architecture Köln Cologne',
  'strasbourg-weekend-trip':'運河 水辺 川沿い 木組み 旧市街 ストラスブール canal river waterfront timber old town',
  'rhine-river-relax-guide':'川沿い ライン川 ぶどう畑 丘 自然 河畔 水辺 river vineyard hills nature rhine',
  'hamburg-weekend-trip':'水辺 川沿い 運河 倉庫 夕暮れ 夕日 赤れんが 港 ハンブルク water sunset canal brick warehouse evening harbour',
  'nrw-nature-relax-guide':'森 林道 緑 自然 ハイキング forest green hike nature',
  'cologne-family-trip':'公園 ケルン 川沿い 緑 水辺 river park greenery family Köln',
  'berlin-weekend-trip':'ベルリン 建築 国会議事堂 広場 ドーム square parliament architecture dome',
  'bremen-weekend-trip':'旧市街 広場 ブレーメン 市庁舎 market square town hall old town',
  'munich-weekend-trip':'旧市街 広場 市庁舎 塔 ミュンヘン square town hall tower Munich',
  'warsaw-weekend-trip':'広場 旧市街 色彩 ワルシャワ square old town colourful Warsaw',
  'krakow-weekend-trip':'広場 旧市街 クラクフ square old town Krakow',
  'duesseldorf-weekend-trips':'ストラスブール 川沿い 木組み 旧市街 水辺 timber old town river Strasbourg'
};
export function photos({main,t,panel,el,button,status}){
  const root=panel(main.querySelector('.edition-intro')||main.querySelector('h1'),t('実写で探す ｜ 見たい風景から旅先へ','Find a place by the scenery in its photos'),'photo-search');
  const label=el('label',t('風景や街の名前','Scene or city'));
  const search=el('input');search.type='search';search.placeholder=t('例　川沿い 木組み','Try river timber');
  label.append(search);
  const tags=el('div',undefined,'jcu-row'),grid=el('div',undefined,'jcu-photos');
  root.append(label,tags);
  const message=status(root);
  root.append(grid,el('small',t('掲載写真を編集部のキーワードで検索。撮影情報・クレジットは各記事で確認できます。','Search selected travel photos by editorial keywords. See each guide for photo credits and details.')));
  const items=[];
  for(const a of main.querySelectorAll('[data-destination] a.hub-story-link')){
    const slug=a.pathname.split('/').filter(Boolean).pop();
    const img=a.querySelector('img');
    if(!Object.hasOwn(scenes,slug)||!img||/placeholder|(?:AI生成|AI.generated|のイメージ|illustration)/i.test(img.src+' '+img.alt))continue;
    items.push({a,img,terms:(scenes[slug]+' '+img.alt+' '+a.textContent).toLowerCase()});
  }
  function show(){
    const tokens=search.value.toLowerCase().trim().split(/[\s,、・]+/).filter(Boolean);
    const matches=items.filter(o=>tokens.every(k=>o.terms.includes(k)));
    message.textContent=matches.length?t('条件に合う写真　'+matches.length+'件',matches.length+' matching photos'):t('別のキーワードを試してください。','Try another keyword.');
    grid.replaceChildren();
    for(const {a,img} of matches){
      const card=el('a');card.href=a.href;
      const photo=img.cloneNode(false);photo.removeAttribute('onerror');photo.removeAttribute('id');photo.loading='lazy';
      card.append(photo,el('strong',a.querySelector('strong')?.textContent||img.alt),el('small',img.alt));
      const credit=a.querySelector('.edition-thumb-credit');
      if(credit)card.append(el('small',credit.textContent));
      grid.append(card);
    }
  }
  for(const word of [t('水辺','river'),t('夕暮れ','sunset'),t('木組み','timber'),t('旧市街','old town'),t('広場','square'),'']){
    tags.append(button(word||t('すべて','All'),()=>{search.value=word;show();}));
  }
  search.addEventListener('input',show);
  root.parentElement.addEventListener('toggle',()=>{if(root.parentElement.open&&!grid.childElementCount)show();});
  if(root.parentElement.open)show();
}

export function forms({t,panel,el,link,button},body){
  const root=panel(body,t('NRWの育児手当申請書 ｜ 版による変更点','NRW Elterngeld forms · What changed between editions?'),'form-changes',true);
  const urls=[
    'https://www.familienportal.nrw/sites/default/files/2024-02/Antrag%20auf%20Elterngeld%20fuer%20Geburten%20bis%20310324.pdf',
    'https://www.familienportal.nrw/sites/default/files/2024-03/Antragsformular%20BEEG%20NRW%20Stand%20April%202024.pdf',
    'https://www.familienportal.nrw/sites/default/files/2026-09/Antrag%20auf%20Elterngeld%20(f%C3%BCr%20Geburten%20ab%20Mai%202025).pdf'
  ];
  const bar=el('div',undefined,'jcu-row'), result=el('div');
  result.setAttribute('aria-live','polite');
  root.append(el('p',t('手元の様式の表紙で「ab」の後の日付を選ぶと、次の版で確認したい箇所を表示します。','Choose the date after “ab” on the cover to see selected changes in the following edition.')),bar,result);
  const dates=['01.09.2021','01.04.2024','01.05.2025'];
  const rows=[
    [['1.1',t('子どもの情報にGdB（障害の程度）の確認欄が加わりました。','The child details now include a GdB disability rating check.')],['1.3.1',t('両親が同時に基本手当を受け取る月についての説明と例外が追加されています。','The instructions add restrictions and exceptions for months when both parents claim the basic allowance.')]],
    [['1.5',t('所得の選択肢が変更され、課税所得が175,000ユーロ以下か、超えるかを選ぶ形式です。前年の税務資料と照らしてください。','The taxable income field now asks whether the amount was at or below €175,000 or above it. Check the prior year’s tax records.')]],
    [['',t('2026年12月23日時点で州の案内に掲載されている版です。これより後の変更は州のサイトで確認してください。','This was the edition listed by NRW on 23 December 2026. Check the state portal for any newer version.')]]
  ];
  function render(i){
    Array.from(bar.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
    result.replaceChildren(el('strong',dates[i]+(i<2?' → '+dates[i+1]:'')));
    for(const [field,text] of rows[i])result.append(el('p',(field?field+' · ':'')+text));
    const links=el('div',undefined,'jcu-row');
    for(let j=i;j<Math.min(i+2,3);j++)links.append(link('PDF · '+dates[j],urls[j]));
    result.append(links);
  }
  dates.forEach((s,i)=>bar.append(button('ab '+s,()=>render(i))));
  render(1);
  root.append(el('small',t('空欄の公式様式の主な差です。旧版の受理、個別の受給資格、必要な添付書類は担当窓口に確認してください。','Selected differences in blank official forms. Ask the office about older versions, eligibility and documents for your case.')),link(t('NRW州の申請案内・最新版','NRW application portal and latest forms'),'https://www.familienportal.nrw/de/elterngeld'));
}

const places={port:['ケルン港','Cologne Harbour'],dom:['大聖堂前','Cathedral market'],heumarkt:['ホイマルクト','Heumarkt']};
function todayBerlin(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());}
export async function reports({main,base,t,el,panel,link,status}){
  // Keep the search, filters and list controls aligned with the jobs directory.
  const guide=main.querySelector('.community-guide');
  const root=panel(guide||main.lastElementChild,t('ケルンの冬 ｜ ベビーカーで入れましたか？','Cologne in winter · Could you enter with a stroller?'),'access-reports',!!guide);
  root.append(el('p',t('2026/27年冬の各会場の開催日で、過去90日以内の訪問報告を集計。読者の訪問時の経験で、公式の通行保証ではありません。','Public visits reported for scheduled market days in winter 2026/27 within the past 90 days. Individual visits do not establish current accessibility.')));
  const summary=status(root);
  root.append(link(t('ケルン港のバリアフリー案内','Official harbour access information'),'https://hafen-weihnachtsmarkt.de/de/besuch'),
    el('p',t('入口を利用できたか、訪問日と一緒に共有できます。次の画面で内容を確認してから掲示板に投稿してください。','Share the date and whether you could enter. Review your draft on the board before submitting.')));
  const grid=el('div',undefined,'jcu-row');
  for(const [id,names] of Object.entries(places)){
    const row=el('div',undefined,'jcu-item');row.append(el('strong',t(...names)));
    for(const choice of ['yes','no']){
      const label=choice==='yes'?t('入れた','Yes'):t('入れなかった','No');
      const action=link(label,base+'community/post/?jcVisit='+id+'-'+choice);
      action.setAttribute('aria-label',label+' · '+t(...names)+' · '+t('ベビーカーでの入場','Stroller access'));
      row.append(action);
    }
    grid.append(row);
  }
  root.append(grid);
  async function load(){
    if(!root.parentElement.open)return;
    try{
      const data=await fetch('/assets/data/community/posts.json',{cache:'no-cache'});
      if(!data.ok)throw Error();
      const rows=(await data.json()).items;
      if(!Array.isArray(rows))throw Error();
      const totals=countReports(rows,window.JCONNECT_COMMUNITY_SHARED.isPubliclyVisible,todayBerlin(),window.JCPlan.trip);
      summary.replaceChildren();
      for(const [place,n] of totals){
        const flags=n.yes&&n.no?t(' · 報告が分かれています',' · Mixed reports'):'';
        summary.append(el('p',t(...places[place])+' · '+t('入れた ','Yes ')+n.yes+' / '+t('入れなかった ','No ')+n.no+' · '+n.latest+flags));
      }
      if(!totals.size)summary.textContent=t('該当する公開報告はまだありません。','No matching published reports yet.');
    }catch{summary.textContent=t('現地報告を取得できませんでした。','Unable to check local reports.');}
  }
  root.parentElement.addEventListener('toggle',load);load();
}
export function draft({t,el,button,status}){
  const match=new URLSearchParams(location.search).get('jcVisit')?.match(/^(port|heumarkt|dom)-(yes|no)$/);
  const form=document.querySelector('#postForm');
  if(!match||!form)return;
  const [,site,choice]=match;
  const topic=t(...places[site])+' · '+(choice==='yes'?t('ベビーカーで入れた','Stroller entry possible'):t('ベビーカーで入れなかった','Could not enter with a stroller'));
  const box=el('div',undefined,'jcu');
  const label=el('label',t('訪問日','Visit date'));
  const date=el('input');date.type='date';date.max=todayBerlin();label.append(date);
  box.append(el('strong',topic),label,el('p',t('公開投稿に集計用の会場・日付・回答コードが入ります。個人情報を書かず、必要項目を確認してください。','The public post will include a venue, date and answer code for aggregation. Avoid personal details and review all required fields.')));
  const note=status(box);
  box.append(button(t('タイトルと本文の下書きを入れる','Fill in a draft'),()=>{
    const title=form.elements.namedItem('title'),body=form.elements.namedItem('body');
    if(!date.value||!date.validity.valid){note.textContent=t('訪問日を確認してください。','Check the visit date.');return;}
    if(!reportDay(site,date.value,todayBerlin(),window.JCPlan.trip)){
      note.textContent=t('2026/27年冬のこの会場の開催日のうち、過去90日以内の訪問日を選んでください。','Choose a visit in the past 90 days on a scheduled market day for this venue in winter 2026/27.');
      return;
    }
    if(!title||!body||title.value||body.value){note.textContent=t('既存の入力を保持しました。','Existing draft left unchanged.');return;}
    title.value=topic;
    body.value=topic+' · '+date.value+'\n[JC-ACCESS '+site+' '+date.value+' '+choice+']\n';
    for(const field of [title,body])field.dispatchEvent(new Event('input',{bubbles:true}));
    note.textContent=t('下書きが入りました。まだ送信していません。','Draft inserted. Nothing has been sent.');
  }));
  form.before(box);
}
