import test from 'node:test';
import assert from 'node:assert/strict';
import {photos} from '../assets/js/living-updates/explore.js';

// Exercise the real input, buttons, caption and credit handling without a browser dependency.
function mount(en=false,shared=false){
  const el=(tag,textContent='',className='')=>({
    tag,textContent,className,children:[],value:'',
    append(...nodes){this.children.push(...nodes);},
    replaceChildren(...nodes){this.children=nodes;},
    get childElementCount(){return this.children.length;},
    addEventListener(key,run){this[key]=run;},
    focus(){this.focused=true;},
    removeAttribute(key){delete this[key];},
    cloneNode(){return {...this};}
  });
  const root=el('div');root.parentElement=el('details');root.parentElement.open=true;
  const card=(slug,alt,source=slug,title='guide')=>{
    const img=Object.assign(el('img'),{src:'/assets/'+source+'.webp',alt,id:'orig',onerror:'fallback'});
    const nodes={'img':img,'strong':el('strong',title),'.edition-thumb-credit':el('small','Photo credit')};
    const pathname='/germany/'+(en?'en':'ja')+'/living/'+slug+'/';
    return {pathname,href:pathname,querySelector:id=>nodes[id],textContent:title};
  };
  const cards=[
    card('strasbourg-weekend-trip','Strasbourg'),
    card('duesseldorf-weekend-trips','Petite France',shared?'strasbourg-weekend-trip':'petite-france','Düsseldorf departures'),
    card('duesseldorf-city-guide','St Lambertus'),
    card('hamburg-weekend-trip','Hamburg'),
    card('cologne-city-guide','Köln'),
    card('cologne-family-trip','Rheinpark'),
    card('rhine-river-relax-guide','Rhine'),
    card('munich-weekend-trip','Munich'),
    card('krakow-weekend-trip','Kraków'),
    card('bremen-weekend-trip','Bremen'),
    card('warsaw-weekend-trip','AI-generated image'),
    card('berlin-weekend-trip','記事イメージ'),
    card('aachen-day-trip','Aachen','placeholders/card'),
    card('unlisted','Canal and timber in Strasbourg')
  ];
  photos({
    el,t:(ja,english)=>en?english:ja,panel:()=>root,
    button:(label,click)=>Object.assign(el('button',label),{click}),
    status:parent=>{const p=el('p');parent.append(p);return p;},
    main:{querySelector:()=>null,querySelectorAll:()=>cards}
  });
  const [label,tags,status,options,grid]=root.children,input=label.children[0];
  const slugs=()=>grid.children.flatMap(n=>n.tag==='a'?[n]:n.children).map(a=>a.href.split('/').at(-2));
  function search(query){input.value=query;input.input({});return slugs();}
  return {search,slugs,grid,input,tags,status,options};
}

const timber=['strasbourg-weekend-trip','duesseldorf-weekend-trips'];
test('Japanese phrases, kana, kanji, full-width and mixed queries keep all requested conditions',()=>{
  const {search}=mount();
  for(const query of ['川沿い 木組み','川沿いの木組みの家が見たい','かわぞいのきぐみのいえ','ｽﾄﾗｽﾌﾞｰﾙ・木組み','ストラスブルク　木組み','ＴＩＭＢＥＲ 旧市街'])
    assert.deepEqual(search(query),timber,query);
  assert.deepEqual(search('夕暮れの赤レンガ倉庫'),['hamburg-weekend-trip']);
  assert.deepEqual(search('ゆうやけと運河の写真を見たい'),['hamburg-weekend-trip']);
  assert.deepEqual(search('ライン川の葡萄畑'),['rhine-river-relax-guide']);
  assert.deepEqual(search('ケルン 教会 旧市街'),['cologne-city-guide']);
});
test('English requests and German names match across spelling variants without mixing departure and subject',()=>{
  const {search}=mount(true);
  for(const query of ['river timber','Show me photos of half-timbered houses by the river.','Fachwerkhäuser in Straßburg'])
    assert.deepEqual(search(query),timber,query);
  for(const query of ['Köln Altstadt','Koeln church','Cologne’s old town','ケルンの旧市街'])
    assert.deepEqual(search(query),['cologne-city-guide'],query);
  assert.deepEqual(search('Kölner Dom'),['cologne-family-trip']);
  assert.deepEqual(search('Düsseldorf'),['duesseldorf-city-guide']);
  assert.deepEqual(search('duesseldorf tower'),['duesseldorf-city-guide']);
  assert.deepEqual(search('dusseldorf timber'),[]);
  assert.deepEqual(search('sunset over the canal'),['hamburg-weekend-trip']);
  assert.deepEqual(search('Sonnenuntergang am Hafen'),['hamburg-weekend-trip']);
  for(const query of ['München Rathaus','Muenchen town hall','Munich city hall'])
    assert.deepEqual(search(query),['munich-weekend-trip']);
  assert.deepEqual(search('Kraków square'),['krakow-weekend-trip']);
});
for(const en of [false,true]) test((en?'EN':'JA')+' conflicting filters stay empty until the reader selects a valid subset',()=>{
  const {search,slugs,input,status,options}=mount(en);
  const initial=en?'river timber sunset':'川沿い 木組み 夕暮れ';
  assert.deepEqual(search(initial),[]);
  assert.equal(input.value,initial);
  assert.match(status.textContent,en?/No photos/:/一致する写真/);
  const actions=options.children.filter(n=>n.tag==='button');
  assert.deepEqual(actions.map(n=>n.textContent),en?['river timber','river sunset']:['川沿い 木組み','川沿い 夕暮れ']);
  actions[0].click();
  assert.equal(input.focused,true);
  assert.deepEqual(slugs(),timber);
  assert.equal(options.childElementCount,0);
  assert.deepEqual(search('timber accessibility'),[]);
  assert.deepEqual(search('wheelchair access'),[]);
  assert.equal(options.childElementCount,0);
});
test('unapproved and illustrative images stay excluded, and cards keep the local URL and photo credit',()=>{
  const {search,slugs,grid,input,tags}=mount(true);
  assert.equal(slugs().length,10);
  for(const query of ['Warsaw','Berlin','Aachen','unlisted'])assert.deepEqual(search(query),[]);
  tags.children.find(n=>n.textContent==='timber').click();
  assert.deepEqual(slugs(),timber);
  const card=grid.children[0],image=card.children[0];
  assert.match(card.href,/^\/germany\/en\//);
  assert.equal(image.loading,'lazy');
  assert.ok(!image.id&&!image.onerror);
  assert.equal(card.children.at(-1).textContent,'Photo credit');
  input.value='夕暮れ';
  input.input({isComposing:true});assert.deepEqual(slugs(),timber);
  input.compositionend();assert.deepEqual(slugs(),['hamburg-weekend-trip']);
  tags.children.at(-1).click();assert.equal(slugs().length,10);
});

test('the same approved photograph appears once, with both guide links',()=>{
  const {search,status,grid}=mount(true,true);
  search('timber');
  assert.equal(status.textContent,'1 matching photo');
  assert.equal(grid.children.length,1);
  assert.deepEqual(grid.children[0].children.map(a=>a.href.split('/').at(-2)),timber);
});
