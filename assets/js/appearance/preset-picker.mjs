// Accessible visual style picker; samples live INSIDE the choice list.
// Each option is an actual keyboard-usable button, not a decorative mock.
import {personalPresetChoices} from './personalization.mjs';
import {WALLPAPER_GROUPS,wallpaperGroup,wallpaperGroupLabel,photoWallpaperURL} from './wallpaper-gallery.mjs';
import {cursorCSS,cursorImageURI} from './cursor-style.mjs';
const glyphs={
 click:{none:'−',ripple:'◎',glow:'✦',spark:'✧',burst:'✹',confetti:'▣',pop:'●',pulse:'◉',ring:'◌',stars:'★',hearts:'♥',bubbles:'○',comet:'☄'},
 hover:{none:'−',lift:'⬆',glow:'✦',zoom:'⤢',outline:'□',shadow:'▣',tilt:'◩',slide:'→',underline:'_',shine:'◈',soft:'◐',neon:'✺',focus:'⌗'},
 wallpaper:{none:'−',aurora:'✧',ocean:'≈',sunset:'◒',forest:'♣',grid:'▦',stardust:'✦',sunrise:'☀',midnight:'☾',paper:'▤',nebula:'✺',sakura:'✿',minted:'❋',desert:'◔',horizon:'━',lattice:'▧',rainbow:'◕',minimal:'◌'},
 card:{none:'−',default:'▣',glass:'◇',soft:'◐',solid:'■',outlined:'□',paper:'▤',elevated:'▣',flat:'▭',round:'▢',sharp:'▥',neon:'✦',gradient:'◈'},
 nav:{none:'−',standard:'☷',pill:'●',lined:'┃',floating:'▣',minimal:'··',solid:'■',underlined:'_',tiled:'▦',compact:'≡',contrast:'◧',soft:'◐',accented:'◆'},
 type:{none:'−',rounded:'Aa',serif:'Ag',mono:'01',wide:'A A',condensed:'AA',soft:'Aa',bold:'AB',light:'Aa',retro:'79',tech:'01',outline:'AB',gradient:'Aa'},
 cursor:{none:'↖',pointer:'☝',crosshair:'⊕',cell:'▦',help:'?',wait:'◷',progress:'◔',text:'I', 'vertical-text':'↕',alias:'↗',copy:'⧉',move:'✥','all-scroll':'✛',grab:'✋',grabbing:'✊','zoom-in':'⊕','zoom-out':'⊖','context-menu':'☰','not-allowed':'⊘','ew-resize':'↔','ns-resize':'↕','nesw-resize':'⤢',star:'★',heart:'♥',diamond:'◆',sparkle:'✧',leaf:'❋',orbit:'◎',pixel:'▣',comet:'☄',ring:'◉',compass:'✥'}
};
export function presetSwatch(family,style){
 const span=document.createElement('span');span.className='settings-preset-swatch';
 span.dataset.sampleFamily=family;span.dataset.sampleStyle=style;
 span.setAttribute('aria-hidden','true');
 span.textContent=glyphs[family]?.[style]||'◉';
 if(family==='cursor'){
  const imageURI=cursorImageURI(style,55);
  if(imageURI){
   const img=document.createElement('img');img.src=imageURI;img.alt='';
   img.setAttribute('aria-hidden','true');
   span.classList.add('settings-art-cursor-swatch');
   span.replaceChildren(img)
  }
 }

 if(family==='wallpaper'){
  const url=photoWallpaperURL(style,200);
  if(url){
   const image=document.createElement('img');
   image.referrerPolicy='no-referrer';image.loading='lazy';image.decoding='async';image.alt='';
   image.setAttribute('aria-hidden','true');
   image.addEventListener('error',()=>{image.hidden=true;span.dataset.photoUnavailable='true'});
   image.src=url;
   span.classList.add('settings-photo-swatch');span.append(image)
  }
 }
 return span
}
const labelsFor={
 en:{search:'Filter styles',empty:'No matching styles',count:'Styles'},
 ja:{search:'デザインを検索',empty:'一致するデザインがありません',count:'デザイン'},
 es:{search:'Filtrar estilos',empty:'No hay estilos coincidentes',count:'Estilos'},
 de:{search:'Designs filtern',empty:'Keine passenden Designs',count:'Designs'}
};
const folded=text=>String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
export function createVisualPresetPicker({family,language='en',value,onChoose,state={},onStateChange}){
 if(!family||typeof onChoose!=='function')throw Error('invalid_style_picker');
 const labels=personalPresetChoices(family.key,language),words=labelsFor[language]||labelsFor.en;
 const detail=document.createElement('details');detail.className='settings-preset-dropdown';
 detail.dataset.settingsKey=family.key;detail.open=state.open===true;
 const summary=document.createElement('summary');summary.className='settings-preset-current';
 const selected=labels.find(([id])=>id===value)||labels[0];
 summary.append(presetSwatch(family.id,selected[0]));
 const selectedName=document.createElement('span');selectedName.className='settings-preset-current-name';
 selectedName.textContent=selected[1];summary.append(selectedName);
 detail.append(summary);
 const options=document.createElement('div');options.className='settings-preset-options';
 options.setAttribute('role','listbox');options.setAttribute('aria-label',family.id);
 let activeGroup=family.id==='wallpaper'&&WALLPAPER_GROUPS.some(g=>g.id===state.group)?
  state.group:family.id==='wallpaper'?wallpaperGroup(value):null;
 let query=typeof state.query==='string'?state.query.slice(0,80):'';
 let tabs=null,filter=null;
 const remember=()=>{
  if(detail.isConnected)onStateChange?.({open:detail.open,group:activeGroup,query,scroll:options.scrollTop})
 };
 detail.addEventListener('toggle',remember);
 if(family.id==='wallpaper'){
  tabs=document.createElement('div');tabs.className='settings-wallpaper-tabs';
  tabs.setAttribute('role','tablist');
  tabs.setAttribute('aria-label',({ja:'背景の種類',en:'Background categories',es:'Categorías de fondo',de:'Hintergrundkategorien'}[language]||'Background categories'));
  detail.append(tabs)
 }
 if(labels.length>18){
  filter=document.createElement('input');filter.type='search';
  filter.className='settings-preset-filter';filter.dataset.settingsKey=family.key+'-search';
  filter.placeholder=words.search;filter.setAttribute('aria-label',words.search);
  filter.autocomplete='off';filter.value=query;
  filter.addEventListener('input',()=>{query=filter.value.slice(0,80);draw();remember()});
  detail.append(filter)
 }
 const counter=document.createElement('small');counter.className='settings-preset-count';
 const draw=()=>{
  const oldScroll=options.scrollTop;options.replaceChildren();
  if(tabs){
   tabs.replaceChildren();
   for(const group of WALLPAPER_GROUPS){
    const tab=document.createElement('button');tab.type='button';
    tab.className='settings-wallpaper-tab';
    tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(group.id===activeGroup));
    tab.dataset.wallpaperGroup=group.id;
    tab.textContent=wallpaperGroupLabel(group.id,language);
    tab.onclick=()=>{activeGroup=group.id;options.scrollTop=0;draw();remember()};
    tabs.append(tab)
   }
  }
  const subset=family.id==='wallpaper'?labels.filter(([id])=>wallpaperGroup(id)===activeGroup):labels;
  const visible=subset.filter(([id,name])=>!query||folded(name).includes(folded(query))||folded(id).includes(folded(query)));
  counter.textContent=words.count+': '+visible.length+'/'+subset.length;
  if(!visible.length){
   const empty=document.createElement('p');empty.className='settings-preset-empty';
   empty.textContent=words.empty;options.append(empty)
  }
  for(const [style,name] of visible){
   const option=document.createElement('button');option.type='button';
   option.className='settings-preset-option';option.dataset.styleOption=style;
   if(family.id==='cursor'){
    option.dataset.cursorPreview='true';
    option.style.setProperty('--cursor-preview',cursorCSS(style,55))
   }
   option.setAttribute('role','option');option.setAttribute('aria-selected',String(style===value));
   option.setAttribute('aria-label',name);
   option.append(presetSwatch(family.id,style));
   const label=document.createElement('span');label.textContent=name;option.append(label);
   option.addEventListener('click',()=>{
    remember();
    onChoose(style)
   });
   options.append(option)
  }
  options.scrollTop=oldScroll
 };
 draw();
 options.addEventListener('scroll',remember,{passive:true});
 options.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
   event.preventDefault();event.stopPropagation();detail.open=false;summary.focus();return
  }
  if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();
  const buttons=[...options.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);
  const offset=event.key==='ArrowUp'||event.key==='ArrowLeft'?-1:1;
  buttons[(index+offset+buttons.length)%buttons.length]?.focus()
 });
 detail.append(counter,options);
 if(detail.open&&state.scroll>0)options.scrollTop=state.scroll;
 return detail
}

