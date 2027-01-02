(() => {
  const B='https://j-connect-global.com/germany/';
  const cities=[
    {landmark:'tower',name:{ja:'デュッセルドルフ',en:'Düsseldorf'},x:24,y:43,description:{ja:'ライン川と日本文化。街歩きの入口。',en:'Discover the Rhine and Japanese culture.'},url:{ja:B+'ja/living/duesseldorf-city-guide/',en:B+'en/living/duesseldorf-city-guide/'}},
    {landmark:'cathedral',name:{ja:'ケルン',en:'Cologne'},x:29,y:65,description:{ja:'大聖堂とライン川の街。',en:'The cathedral and the Rhine.'},url:{ja:B+'ja/living/cologne-city-guide/',en:B+'en/living/cologne-city-guide/'}},
    {landmark:'harbor',name:{ja:'ハンブルク',en:'Hamburg'},x:50,y:18,description:{ja:'港と水辺の文化。',en:'Harbour and waterfront culture.'},url:{ja:B+'ja/living/hamburg-weekend-trip/',en:B+'en/living/hamburg-weekend-trip/'}},
    {landmark:'gate',name:{ja:'ベルリン',en:'Berlin'},x:76,y:34,description:{ja:'ドイツの歴史と現代文化。',en:'History and contemporary culture.'},url:{ja:B+'ja/living/berlin-weekend-trip/',en:B+'en/living/berlin-weekend-trip/'}},
    {landmark:'church',name:{ja:'ミュンヘン',en:'Munich'},x:66,y:84,description:{ja:'バイエルンの都市文化。',en:'Bavarian city culture.'},url:{ja:B+'ja/living/munich-weekend-trip/',en:B+'en/living/munich-weekend-trip/'}}
  ];
  const experiences=[
    ['snow','雪と光','Winter lights','雪の結晶と暖色の光。冬の特集を彩る10秒間。','Snow crystals and warm light for a winter feature.'],
    ['sakura','桜吹雪','Cherry blossoms','奥行きのある花びらが柔らかく舞う。','Layered petals drift softly in the spring breeze.'],
    ['japan','日本デー','Japan Day','赤い提灯と金箔の舞。文化が出会う瞬間。','Red lanterns and golden foil celebrate cultural connections.'],
    ['easter','春の目覚め','Easter awakening','花と装飾された卵が春を届ける。','Spring flowers and decorated eggs.'],
    ['autumn','黄金色の紅葉','Golden autumn','赤と金の葉が風に乗る。','Red and golden leaves ride the wind.'],
    ['map','生きている地図','Living map','都市を選んで記事を発見する。','Select a city and discover its guide.'],
    ['history','タイムトラベル','Time travel','スライダーで過去と現在を比較する。','Slide between a historical and contemporary view.'],
    ['cinema','シネマティック・スクロール','Cinematic scroll','スクロールに応じて風景をゆっくり映し出す。','A gentle scroll-linked view of the landscape.'],
    ['route','動く旅行ルート','Animated route','列車の移動とともに都市の紹介を表示する。','Discover the stops as the train moves.'],
    ['passport','デジタルパスポート','Digital passport','16州の発見スタンプを集める。','Collect discovery stamps for all 16 states.']
  ];
  let lang='ja',selected=0,destroy;const $=id=>document.getElementById(id);
  function render(){if(destroy)destroy();document.documentElement.lang=lang;$('language').textContent=lang==='ja'?'English':'日本語';$('subtitle').textContent=lang==='ja'?'10種類の演出・公開前プレビュー':'Ten experiences · pre-release preview';$('tabs').replaceChildren();experiences.forEach((v,i)=>{const b=document.createElement('button');b.type='button';b.className='jcx-btn';b.textContent=v[lang==='ja'?1:2];b.setAttribute('aria-pressed',String(i===selected));b.onclick=()=>{selected=i;render();$('heading').focus()};$('tabs').append(b)});
    const v=experiences[selected],type=v[0];$('heading').textContent=v[lang==='ja'?1:2];$('heading').tabIndex=-1;$('description').textContent=v[lang==='ja'?3:4];$('hero').replaceChildren();$('footnote').textContent=lang==='ja'?'公開前の試作。演出は実記事に読み込ませていません。':'Pre-release prototype. No live article loads this engine yet.';
    let config={type,lang};if(selected<5){const box=document.createElement('div');box.className='season-img';box.dataset.kind=type;const strong=document.createElement('strong');strong.textContent=v[lang==='ja'?1:2];box.append(strong);$('hero').append(box)}
    if(type==='map')config.cities=cities;
    if(type==='history')Object.assign(config,{before:{kind:'before'},after:{kind:'after'},caption:{ja:'ベルリンの歴史を示す模式イラスト。実写・史料として使用しないでください。',en:'Illustrative Berlin comparison, not archival imagery.'}});
    if(type==='cinema')Object.assign(config,{image:{kind:'rhine'},caption:{ja:'ライン川をイメージしたオリジナルの模式イラスト。',en:'Original schematic illustration inspired by the Rhine.'}});
    if(type==='route')config.stops=[cities[0],cities[1],cities[4]];
    if(type==='passport')config.demo=true;
    destroy=window.JConnectExperience.mount($('experience'),config);$('footer').textContent=lang==='ja'?'音声・外部APIなし。端末の動き軽減設定を尊重します。':'Silent, no external APIs. Respects reduced-motion preferences.';
  }$('language').onclick=()=>{lang=lang==='ja'?'en':'ja';render();$('language').focus()};render();
})();
