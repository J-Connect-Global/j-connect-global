import {countReports,reportDay} from './state.js';

// Search approved photos already visible in the travel index. Never infer accessibility from a photo.
const scenes={
  'namibia-travel-guide':'namibia ナミビア 砂丘 砂漠 dune desert',
  'armenia-travel-guide':'armenia アルメニア エレバン モスク 青 ドーム mosque Yerevan blue dome',
  'kenya-travel-guide':'kenya ケニア ゾウ 草原 自然 elephant savanna nature',
  'turkey-travel-guide':'turkey トルコ カッパドキア 気球 岩山 Cappadocia balloon rock Türkiye',
  'egypt-travel-guide':'egypt エジプト ギザ ピラミッド Giza pyramid',
  'south-africa-travel-guide':'south africa 南アフリカ 岩山 湾 海 水辺 mountain bay sea waterfront',
  'tanzania-travel-guide':'tanzania タンザニア 海 砂浜 ヤシ 水辺 beach sea palm waterfront',
  'morocco-travel-guide':'morocco モロッコ 城塞集落 丘 village hill',
  'uae-travel-guide':'uae ドバイ ブルジュ ハリファ 塔 ヤシ Dubai Burj Khalifa tower palm',
  'jordan-travel-guide':'jordan ヨルダン ペトラ 遺跡 岩山 Petra ruins monastery',
  'botswana-travel-guide':'botswana ボツワナ ゾウ 水辺 自然 elephant waterfront nature',
  'zambia-travel-guide':'zambia ザンビア 滝 峡谷 自然 waterfall gorge nature Victoria Falls',
  'zimbabwe-travel-guide':'zimbabwe ジンバブエ 滝 虹 自然 waterfall rainbow nature Victoria Falls',
  'lesotho-travel-guide':'lesotho レソト 円すい 屋根 建築 roof architecture',
  'iran-culture-guide':'iran イラン ペルセポリス 柱 遺跡 Persepolis column ruins',

  'aachen-day-trip':'大聖堂 教会 アーヘン 旧市街 建築 cathedral church old town architecture',
  'cologne-city-guide':'教会 ケルン 旧市街 建築 church old town architecture Köln Cologne',
  'strasbourg-weekend-trip':'運河 水辺 川沿い 木組み 旧市街 ストラスブール canal river waterfront timber old town',
  'duesseldorf-city-guide':'デュッセルドルフ 旧市街 塔 城塔 教会 聖ランベルトゥス Düsseldorf tower church old town',
  'rhine-river-relax-guide':'川沿い ライン川 ぶどう畑 丘 自然 河畔 水辺 river vineyard hills nature rhine',
  'hamburg-weekend-trip':'水辺 川沿い 運河 倉庫 夕暮れ 夕日 赤れんが 港 ハンブルク water sunset canal brick warehouse evening harbour',
  'nrw-nature-relax-guide':'森 林道 緑 自然 ハイキング アイフェル 国立公園 forest green hike nature Eifel national park',
  'cologne-family-trip':'公園 ケルン 川沿い 緑 水辺 大聖堂 ライン公園 ライン川 river park greenery family Köln Rheinpark cathedral',
  'berlin-weekend-trip':'ベルリン 建築 国会議事堂 広場 ドーム square parliament architecture dome',
  'bremen-weekend-trip':'旧市街 広場 ブレーメン 市庁舎 market square town hall old town',
  'munich-weekend-trip':'旧市街 広場 市庁舎 塔 ミュンヘン square town hall tower Munich',
  'warsaw-weekend-trip':'広場 旧市街 色彩 ワルシャワ square old town colourful Warsaw',
  'krakow-weekend-trip':'広場 旧市街 クラクフ square old town Krakow',
  'duesseldorf-weekend-trips':'ストラスブール 運河 川沿い 木組み 旧市街 水辺 timber old town river Strasbourg'
};
// The first two spellings are the labels shown when a filter can be relaxed.
// Fold kana and Latin accents independently so が and か remain distinct.
const fold = text => text.normalize('NFKC').toLowerCase()
  .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
  .replace(/[äöüó]/g,c=>({ä:'a',ö:'o',ü:'u',ó:'o'})[c]).replace(/ß/g,'ss')
  .replace(/['’]s\b/g,'').replace(/[-‐‑–]/g,' ').replace(/\s+/g,' ').trim();
const aliases = [
  '砂漠|desert|wüste|沙漠','草原|savanna|savannah|savanne','砂浜|beach|strand|ビーチ',
  '海|sea|meer|ocean','ヤシ|palm|palm trees|palmen|椰子','ピラミッド|pyramid|pyramids|pyramiden',
  'モスク|mosque|moschee','エジプト|Egypt|Ägypten','トルコ|Turkey|Türkiye|Türkei',
  'ゾウ|elephant|象|elephants|elefant|elefanten','滝|waterfall|たき|waterfalls|wasserfall',
  '砂丘|dune|dunes|düne','気球|balloon|熱気球|hot air balloon|balloons','遺跡|ruins|ruin',
  'ケニア|Kenya','ボツワナ|Botswana','ザンビア|Zambia','ジンバブエ|Zimbabwe',
  '木組み|timber|木組みの家|木組みの建物|木組み家屋|木組みの家屋|木組|きぐみ|きぐみの家|きぐみのいえ|ファッハヴェルク|half timbered houses|half timbered|timber framed houses|timber framed|timber houses|fachwerk|fachwerkhauser',
  '旧市街|old town|きゅうしがい|歴史地区|oldtown|historic centre|historic center|altstadt',
  '川沿い|river|川ぞい|かわぞい|川辺|河畔|riverside|riverbank|flussufer',
  '水辺|waterfront|みずべ|waterside|am wasser',
  '運河|canal|うんが|canals|kanal',
  '夕暮れ|sunset|夕暮|夕方|夕日|夕陽|夕焼け|夕やけ|ゆうぐれ|ゆうひ|ゆうやけ|dusk|evening|sonnenuntergang',
  'ぶどう畑|vineyard|葡萄畑|ブドウばたけ|ワイン畑|vineyards|weinberg|weinberge',
  '広場|square|ひろば|platz','市庁舎|town hall|しちょうしゃ|city hall|rathaus',
  '大聖堂|cathedral|だいせいどう|dom','教会|church|きょうかい|kirche',
  '赤れんが|red brick|赤煉瓦|あかれんが|backstein','倉庫|warehouse|そうこ|warehouses|speicherstadt',
  '港|harbour|みなと|harbor|hafen','公園|park|こうえん','自然|nature|しぜん|natur',
  '森|forest|もり|woodland|wald','塔|tower|とう|turm',
  'ライン川|Rhine|らいんがわ|rhein','アーヘン|Aachen','ケルン|Cologne|köln|koeln|kölner|koelner',
  'ストラスブール|Strasbourg|ストラスブルグ|ストラスブルク|Straßburg',
  'デュッセルドルフ|Düsseldorf|duesseldorf','ハンブルク|Hamburg|ハンブルグ',
  'ベルリン|Berlin','ブレーメン|Bremen','ミュンヘン|Munich|München|Muenchen',
  'ワルシャワ|Warsaw|Warschau|Warszawa','クラクフ|Kraków|Krakau'
].map(group=>group.split('|'));
const vocabulary = new Map(aliases.flatMap(group=>group.map(name=>[fold(name),group])));
const phrases = new RegExp([...vocabulary.keys()].sort((a,b)=>b.length-a.length)
  .map(word=>/^[a-z]/.test(word)?'\\b'+word+'\\b':word).join('|'),'gu');

function photoFilters(value,t) {
  const input=fold(value),filters=new Map();
  function remaining(fragment){
    for(const word of fragment.split(/[\s,、。・/!?;:.]+/)){
      if(!word||/^(?:a|an|in|the|of|by|over|i|want|to|see|show|find|me|and|with|on|at|along|photos?|pictures?|please|der|die|das|mit|am|und|im|vom|の|と|が|で|にある|沿いの|を|な|がある|のある|が見たい|を見たい|が見える|の写真|の写真を見たい|の風景|を探して|を探したい|がみたい|をみたい)$/.test(word))continue;
      filters.set(word,word);
    }
  }
  let offset=0;
  for(const match of input.matchAll(phrases)){
    remaining(input.slice(offset,match.index));
    const [ja,en]=vocabulary.get(match[0]);
    filters.set(fold(ja),t(ja,en));
    offset=match.index+match[0].length;
  }
  remaining(input.slice(offset));
  if(!filters.size && input)filters.set(input,input);
  return filters;
}

export function photos({main,t,panel,el,button,status}){
  const root=panel(main.querySelector('.edition-intro')||main.querySelector('h1'),t('実写で探す ｜ 見たい風景から旅先へ','Find a place by the scenery in its photos'),'photo-search');
  const label=el('label',t('風景や街の名前','Scene or city'));
  const search=el('input');search.type='search';search.maxLength=160;search.placeholder=t('例　川沿いの木組みの家','Try half-timbered houses by the river');
  label.append(search);
  const tags=el('div',undefined,'jcu-row'),grid=el('div',undefined,'jcu-photos');
  root.append(label,tags);
  const message=status(root);
  const options=el('div',undefined,'jcu-row');
  root.append(options,grid,el('small',t('掲載写真を編集部のキーワードで検索。撮影情報・クレジットは各記事で確認できます。','Search selected travel photos by editorial keywords. See each guide for photo credits and details.')));
  const items=[];
  for(const a of main.querySelectorAll('[data-destination] a.hub-story-link')){
    const slug=a.pathname.split('/').filter(Boolean).pop();
    const img=a.querySelector('img');
    if(!Object.hasOwn(scenes,slug)||!img||/placeholder|AI生成|AI[ -]?generated|generated by AI|のイメージ|記事イメージ|illustration|cover image/i.test(img.src+' '+img.alt))continue;
    // Destination titles can include a departure city outside the picture.
    items.push({a,img,terms:fold(scenes[slug]+' '+img.alt)});
  }
  function use(query){search.value=query;show();search.focus();}
  function show(){
    const filters=photoFilters(search.value,t),tokens=[...filters.keys()];
    const matches=items.filter(o=>tokens.every(k=>o.terms.includes(k)));
    const groups=new Map();
    for(const item of matches){
      if(!groups.has(item.img.src))groups.set(item.img.src,[]);
      groups.get(item.img.src).push(item);
    }
    options.replaceChildren();
    message.textContent=groups.size?t('条件に合う写真　'+groups.size+'件',groups.size===1?'1 matching photo':groups.size+' matching photos'):t('一致する写真がありません。','No photos match all filters.');
    if(!matches.length){
      // Suggest only subsets present in a single photo. Never relax silently.
      const subsets=new Map();
      for(const item of items){
        const kept=tokens.filter(k=>item.terms.includes(k));
        if(kept.length)subsets.set(kept.join(' '),kept);
      }
      const choices=[...subsets.values()].sort((a,b)=>b.length-a.length)
        .filter((a,i,all)=>!all.slice(0,i).some(b=>a.every(k=>b.includes(k)))).slice(0,3);
      if(choices.length)options.append(el('strong',t('条件を減らして再検索','Try fewer filters')));
      for(const keys of choices){
        const query=keys.map(k=>filters.get(k)).join(' ');
        options.append(button(query,()=>use(query)));
      }
      if(!choices.length)message.textContent+=t(' 別のキーワードをお試しください。',' Try another keyword.');
    }
    grid.replaceChildren();
    for(const [{a,img},...others] of groups.values()){
      const card=el('a');card.href=a.href;
      const photo=img.cloneNode(false);photo.removeAttribute('onerror');photo.removeAttribute('id');photo.loading='lazy';
      card.append(photo,el('strong',a.querySelector('strong')?.textContent||img.alt),el('small',img.alt));
      const credit=a.querySelector('.edition-thumb-credit');
      if(credit)card.append(el('small',credit.textContent));
      if(!others.length){grid.append(card);continue;}
      // Two approved guides can use the same picture. Keep both links with one image.
      const group=el('div');group.append(card);
      for(const other of others){
        const related=el('a',other.a.querySelector('strong')?.textContent||other.img.alt);
        related.href=other.a.href;
        group.append(related);
      }
      grid.append(group);
    }
  }
  for(const word of [t('水辺','waterfront'),t('夕暮れ','sunset'),t('木組み','timber'),t('旧市街','old town'),t('広場','square'),t('ゾウ','elephant'),t('滝','waterfall'),t('遺跡','ruins'),'']){
    tags.append(button(word||t('すべて','All'),()=>use(word)));
  }
  search.addEventListener('input',e=>{if(!e.isComposing)show();});
  search.addEventListener('compositionend',show);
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
  const history=el('details');
  history.append(el('summary',t('変更点をすべて見る','Review all changes by edition')));
  rows.slice(0,-1).forEach((items,i)=>{
    history.append(el('strong',dates[i]+' → '+dates[i+1]));
    for(const [field,text] of items)history.append(el('p',field+' · '+text));
  });
  root.append(history);
  const annex=el('details');
  annex.append(el('summary',t('別紙を見比べる（NRW公式PDF）','Compare supporting forms (NRW PDFs)')));
  annex.append(el('p',t('出生後の収益計算','Profit after birth')),link('PDF · nach Geburt','https://www.familienportal.nrw/sites/default/files/2024-03/Gewinnermittlung%20nach%20Geburt%20BEEG%20NRW%20Stand%20April%202024.pdf'));
  annex.append(el('p',t('出生前の収益計算','Profit before birth')),link('PDF · vor Geburt','https://www.familienportal.nrw/sites/default/files/2024-03/Gewinnermittlung%20vor%20Geburt%20BEEG%20NRW%20Stand%20April%202024.pdf'));
  annex.append(el('p',t('自営業の税・社会保険料','Taxes and social contributions for self-employment')),link('PDF · Selbstständige','https://www.familienportal.nrw/sites/default/files/2024-03/Angaben%20zu%20Steuern%20und%20Sozialabgaben%20Selbststa%CC%88ndige%20BEEG%20NRW%20Stand%20April%202024_0.pdf'));
  annex.append(el('p',t('国外勤務等の税・社会保険料','Taxes and social contributions for work abroad and related cases')),link('PDF · Ausland','https://www.familienportal.nrw/sites/default/files/2024-03/Angaben%20zu%20Steuern%20und%20Sozialabgaben%20Ausland%20BEEG%20NRW%20Stand%20April%202024.pdf'));
  root.append(annex);
  root.append(el('small',t('空欄の公式様式の主な差です。旧版の受理、個別の受給資格、必要な添付書類は担当窓口に確認してください。','Selected differences in blank official forms. Ask the office about older versions, eligibility and documents for your case.')),link(t('NRW州の申請案内・最新版','NRW application portal and latest forms'),'https://www.familienportal.nrw/de/elterngeld'));
}

const places={mon:['モンシャウ旧市街','Monschau Old Town'],mun:['ミュンスター市庁舎','Münster Town Hall'],mer:['メローデ城','Merode Castle'],val:['ファルケンブルフ市営洞窟','Valkenburg Gemeentegrot'],maa:['マーストリヒトの物販市','Maastricht gift stalls'],dus:['デュッセルドルフ中心部','Central Düsseldorf'],port:['ケルン港','Cologne Harbour'],dom:['大聖堂前','Cathedral market'],heumarkt:['ホイマルクト','Heumarkt']};
function todayBerlin(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());}
export async function reports({main,base,t,el,panel,link,status}){
  // Keep the search, filters and list controls aligned with the jobs directory.
  const guide=main.querySelector('.community-guide');
  const root=panel(guide||main.lastElementChild,t('冬の9会場 ｜ ベビーカーで入れましたか？','Nine winter markets · Could you enter with a stroller?'),'access-reports',!!guide);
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
  const match=new URLSearchParams(location.search).get('jcVisit')?.match(/^(port|heumarkt|dom|dus|mon|mun|mer|val|maa)-(yes|no)$/);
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
