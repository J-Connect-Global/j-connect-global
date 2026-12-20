import {PERSONALIZATION_FAMILIES,personalizationText,validPersonalPreset} from './personalization.mjs';
import {createVisualPresetPicker} from './preset-picker.mjs';
import {activateClickEffects,playClickEffect} from './click-effects.mjs';
import {activateHoverEffects} from './hover-effects.mjs';
import {cursorCSS,cursorImageURI} from './cursor-style.mjs';
import {activateVisualCursor} from './visual-cursor.mjs';
import {photoWallpaperURL,photoWallpaperCredit} from './wallpaper-gallery.mjs';
import {PLAYFUL_KEYS,playfulText,randomizePlayful,resetPlayful} from './playful-settings.mjs';

const root=document.documentElement, lang=root.lang==='en'?'en':'ja';
const t=(ja,en)=>lang==='ja'?ja:en;
const words=personalizationText(lang);
const playful=playfulText(lang);
const key='jcr-appearance-v1';
const quick={
 accent:[['blue','青','Blue'],['mint','ミント','Mint'],['violet','紫','Violet'],['rose','ローズ','Rose'],['gold','ゴールド','Gold']],
 density:[['comfortable','標準','Comfortable'],['compact','コンパクト','Compact']],
 icons:[['emoji','絵文字','Emoji'],['classic','クラシック','Classic'],['minimal','ミニマル','Minimal']],
 brand:[['circle','◉','◉'],['star','★','★'],['leaf','❋','❋'],['diamond','◆','◆'],['infinity','∞','∞']],
 home:[['home','ホーム','Home'],['my','My J-Connect','My J-Connect'],['living','生活・手続き','Living'],['travel','観光・旅行','Travel'],['german','ドイツ語','German'],['events','ニュース・イベント','News & events']]
};
const defaults={accent:'blue',density:'comfortable',icons:'emoji',brand:'circle',home:'home',clickPower:65,hoverPower:50,wallpaperPower:50,wallpaperOpacity:100,cardPower:50,navPower:50,typePower:50,cursorPower:55};
for(const f of PERSONALIZATION_FAMILIES){defaults[f.key]='none';defaults[f.enabled]=false}
let prefs={...defaults};
try {
 const saved=JSON.parse(localStorage.getItem(key)||'{}');
 for(const [k,options] of Object.entries(quick)) if(options.some(([id])=>id===saved[k])) prefs[k]=saved[k];
 if(Number.isFinite(saved.wallpaperOpacity))prefs.wallpaperOpacity=Math.min(100,Math.max(0,saved.wallpaperOpacity));
 for(const f of PERSONALIZATION_FAMILIES){
  if(validPersonalPreset(f.key,saved[f.key])) prefs[f.key]=saved[f.key];
  if(Number.isFinite(saved[f.strength])) prefs[f.strength]=Math.min(100,Math.max(0,saved[f.strength]));
  prefs[f.enabled]=prefs[f.key]!=='none';
 }
} catch { /* Invalid or blocked storage: use safe defaults. */ }
const accents={mint:['#08734d','#7de6bd'],violet:['#6941bb','#b7a4ff'],rose:['#ad285c','#fca5c5'],gold:['#865a00','#f7cf72']};
const paths={home:'',my:'my/',living:'living/',travel:'living/travel/',german:'learn-german/',events:'events/'};
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
const css=document.createElement('link');css.rel='stylesheet';css.href='/assets/css/jc-appearance.css';document.head.append(css);
const seasonalCSS=document.createElement('link');seasonalCSS.rel='stylesheet';seasonalCSS.href='/assets/css/seasonal-wallpapers.css';document.head.append(seasonalCSS);
const backdrop=el('div','jcr-wallpaper-layer');backdrop.setAttribute('aria-hidden','true');
const photo=el('img');photo.alt='';photo.referrerPolicy='no-referrer';photo.hidden=true;backdrop.append(photo);
document.body.prepend(backdrop);
let photoId='';
let refreshPreview=()=>{};
const visual=activateVisualCursor(()=>prefs);
activateClickEffects(()=>prefs);activateHoverEffects(()=>prefs);
function theme(){try{return localStorage.getItem('jconnect-theme')||'light'}catch{return 'light'}}
function apply(save=true){
 if(save){try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}}
 for(const k of ['accent','density','icons','brand','home'])root.dataset['jcr'+k[0].toUpperCase()+k.slice(1)]=prefs[k];
 const dark=root.dataset.theme==='dark', pair=accents[prefs.accent];
 if(pair){root.style.setProperty('--jcr-custom-accent',pair[dark?1:0]);root.style.setProperty('--jcr-accent-ink',dark?'#132034':'#fff')}
 else {root.style.removeProperty('--jcr-custom-accent');root.style.removeProperty('--jcr-accent-ink')}
 for(const f of PERSONALIZATION_FAMILIES){
  const active=prefs[f.enabled]&&prefs[f.strength]>0?prefs[f.key]:'none';
  if(f.id==='wallpaper')root.dataset.wallpaper=active;
  else root.dataset[f.key]=active;
 }
 const set=(name,value)=>root.style.setProperty(name,value);
 set('--jcr-wallpaper-opacity',prefs.wallpaperPower*prefs.wallpaperOpacity/10000);
 set('--wp-tone','100%');
 set('--surface-impact',prefs.cardPower*.45+'%');
 set('--surface-blur',prefs.cardPower*.18+'px');
 set('--nav-impact',prefs.navPower*.35+'%');
 set('--type-impact',prefs.typePower*.5+'%');
 set('--hover-shift',prefs.hoverPower*.08+'px');
 set('--hover-scale',1+prefs.hoverPower*.0006);
 set('--hover-tilt',prefs.hoverPower*.04+'deg');
 const activePhoto=root.dataset.wallpaper;
 if(photoId!==activePhoto){
  photoId=activePhoto;
  const url=photoWallpaperURL(activePhoto);
  photo.hidden=true;photo.removeAttribute('src');
  if(url){
   photo.onload=()=>{if(photoId===activePhoto){photo.hidden=false;refreshPreview()}};
   photo.onerror=()=>{if(photoId===activePhoto){photo.hidden=true;refreshPreview()}};
   photo.src=url;
  }
 }
 const activeCursor=prefs.cursorEnabled&&prefs.cursorPower>0;
 root.dataset.jcrCursor=String(activeCursor);
 set('--jcr-cursor',activeCursor?cursorCSS(prefs.cursorStyle,prefs.cursorPower):'auto');
 visual.refresh();
 const brand=document.querySelector('.site-header a.brand');
 if(brand){
  brand.href='/germany/'+lang+'/'+paths[prefs.home];
  let mark=brand.querySelector('.jcr-brand-mark');
  if(!mark){mark=el('span','jcr-brand-mark');mark.setAttribute('aria-hidden','true');brand.append(mark)}
  mark.textContent=quick.brand.find(([v])=>v===prefs.brand)[1];
  mark.hidden=prefs.brand==='circle';
 }
 document.querySelectorAll('.category-dropdown a>span[aria-hidden],.jcr-profile-menu :is(a,button)>span[aria-hidden]').forEach(icon=>{
  if(!icon.dataset.emoji)icon.dataset.emoji=icon.textContent;
  icon.textContent=prefs.icons==='classic'?'▪':icon.dataset.emoji;
 });
 refreshPreview();
}
window.addEventListener('jcr-theme-changed',()=>apply(false));
apply(false);

export { apply as refreshAppearance };

export function mountAppearance(panel){
 const top=el('div','settings-preview-dock');
 const title=el('p','',t('プレビュー','Live preview')+'　'+words.sampleHint);
 const row=el('div','settings-preview-row');
 const stage=el('div','settings-live-stage');
 const nav=el('div','settings-stage-navigation');for(const symbol of ['◉','▤','✦'])nav.append(el('span','',symbol));
 const preview=el('img','settings-photo-preview');preview.alt='';preview.referrerPolicy='no-referrer';preview.hidden=true;
 const card=el('div','settings-stage-card card');card.append(el('small','',t('文字・数字・カードの見本','Text, numbers and card sample')),el('strong','settings-stage-metric','12,345.67'),el('strong','settings-stage-typography','日本語 Aa 123'));
 const cursor=el('div','settings-stage-cursor');cursor.append(el('small','',words.cursor));const symbol=el('strong','','↖');cursor.append(symbol);
 const replay=el('button','jcr-secondary settings-preview-all','▶ '+words.previewAll);replay.type='button';
 replay.onclick=()=>{
  const rect=stage.getBoundingClientRect();
  playClickEffect(prefs,rect.left+rect.width/2,rect.top+rect.height/2);
  card.classList.add('univita-hover-active');
  setTimeout(()=>card.classList.remove('univita-hover-active'),800);
 };
 stage.append(preview,nav,card,cursor);row.append(stage,replay);
 const credit=el('a','settings-photo-credit',t('写真出典：Unsplash（写真を開く）','Photo: Unsplash (view source)'));credit.target='_blank';credit.rel='noopener noreferrer';credit.hidden=true;
 top.append(title,row,credit);
 const basic=el('section','jcr-appearance-section');basic.append(el('h2','',playful.basic),el('p','jcr-muted',t('この端末に自動保存されます。','Automatically saved on this device.')));
 const grid=el('div','jcr-appearance-quick');
 const controls={};
 function select(k,label,options,value,change,parent=grid){
  const wrap=el('label','',label),input=el('select');input.dataset.settingsKey=k;
  for(const [id,ja,en] of options){const option=el('option','',t(ja,en));option.value=id;input.append(option)}
  input.value=value;input.onchange=()=>change(input.value);wrap.append(input);parent.append(wrap);controls[k]=input;
 }
 select('lang',t('言語','Language'),[['ja','日本語','Japanese'],['en','英語','English']],lang,v=>{
  if(v!==lang)location.href=document.querySelector('.edition-link[data-edition]')?.href||'/germany/'+v+'/';
 });
 select('theme',t('テーマ','Theme'),[['light','ライト','Light'],['dark','ダーク','Dark'],['system','システム','System']],theme(),v=>window.JCONNECT_THEME?.applyTheme(v,true));
 const names={accent:t('アクセントカラー','Accent color'),density:t('表示密度','Density'),icons:t('アイコンスタイル','Icon style'),brand:t('アプリマーク','App mark'),home:t('ホーム','Home')};
 for(const k of ['density','icons'])select(k,names[k],quick[k],prefs[k],v=>{prefs[k]=v;apply()});
 basic.append(grid);
 const fun=el('section','jcr-appearance-section');
 const funHead=el('div','settings-playful-heading');
 const actions=el('div','settings-playful-actions');
 const random=el('button','jcr-primary',playful.random),clear=el('button','jcr-secondary',playful.reset);
 random.type=clear.type='button';
 random.dataset.settingsKey='randomPlayful';clear.dataset.settingsKey='resetPlayful';
 actions.append(random,clear);funHead.append(el('h2','',words.title),actions);
 fun.append(funHead,el('p','jcr-muted',playful.intro));
 const funQuick=el('div','jcr-appearance-quick settings-playful-quick');
 for(const k of PLAYFUL_KEYS)select(k,names[k],quick[k],prefs[k],v=>{prefs[k]=v;apply()},funQuick);
 fun.append(funQuick);
 const features=el('div','settings-feature-grid');
 const drawFamily=(f,target)=>{
  const wrap=el('div','settings-feature-item');wrap.append(el('h3','',f.icon+' '+words[f.id]));
  const picker=createVisualPresetPicker({family:f,language:lang,value:prefs[f.key],onChoose:value=>{
   prefs[f.key]=value;prefs[f.enabled]=value!=='none';apply();drawFamily(f,wrap);
   features.querySelector('[data-settings-key="'+f.key+'"] summary')?.focus({preventScroll:true});
  }});
  const label=el('label','',words.strength),bar=el('div','settings-strength'),range=el('input');range.type='range';range.min='0';range.max='100';range.value=prefs[f.strength];range.setAttribute('aria-label',words[f.id]+' '+words.strength);const output=el('output','',range.value+'%');
  range.oninput=()=>{prefs[f.strength]=Number(range.value);output.textContent=range.value+'%';apply()};bar.append(range,output);label.append(bar);wrap.append(picker,label);
  if(f.id==='wallpaper'){
   const opacityLabel=el('label','',playful.opacity),opacityBar=el('div','settings-strength'),opacity=el('input');opacity.type='range';opacity.min='0';opacity.max='100';opacity.value=prefs.wallpaperOpacity;opacity.dataset.settingsKey='wallpaperOpacity';opacity.setAttribute('aria-label',playful.opacity);
   const opacityOutput=el('output','',opacity.value+'%');
   opacity.oninput=()=>{prefs.wallpaperOpacity=Number(opacity.value);opacityOutput.textContent=opacity.value+'%';apply()};
   opacityBar.append(opacity,opacityOutput);opacityLabel.append(opacityBar);wrap.append(opacityLabel);
  }
  if(target)target.replaceWith(wrap);else features.append(wrap);
 };
 for(const f of PERSONALIZATION_FAMILIES)drawFamily(f);
 function refreshPlayful(next){
  prefs=next;for(const k of PLAYFUL_KEYS)controls[k].value=prefs[k];
  features.replaceChildren();for(const f of PERSONALIZATION_FAMILIES)drawFamily(f);apply();
 }
 random.onclick=()=>refreshPlayful(randomizePlayful(prefs,Object.fromEntries(PLAYFUL_KEYS.map(k=>[k,quick[k].map(row=>row[0])]))));
 clear.onclick=()=>refreshPlayful(resetPlayful(prefs,defaults));
 fun.append(features,el('p','jcr-muted',words.desktopOnly));
 panel.append(top,basic,fun);
 const header = document.querySelector('.site-header');
 if (header) new ResizeObserver(() => {
  panel.style.setProperty('--appearance-header-height', header.offsetHeight + 'px');
 }).observe(header);
 refreshPreview=()=>{
  controls.theme.value=theme();
  const uri=cursorImageURI(prefs.cursorStyle,prefs.cursorPower);
  symbol.replaceChildren();
  if(uri&&prefs.cursorEnabled){const img=el('img');img.src=uri;img.alt='';symbol.append(img)}else symbol.textContent='↖';
  const link=photoWallpaperCredit(root.dataset.wallpaper);
  credit.hidden=!link;if(link)credit.href=link;
  preview.hidden=photo.hidden;if(!photo.hidden&&preview.src!==photo.src)preview.src=photo.src;
 };
 apply(false);
}
