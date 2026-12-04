import {PERSONALIZATION_FAMILIES,PERSONALIZATION_OPTIONS} from './personalization.mjs';

// Shared across J-Connect and Univita. The user explicitly chooses Random;
// basic settings, records, account information and module visibility stay intact.
export const PLAYFUL_KEYS=Object.freeze(['accent','brand','home']);
export const PLAYFUL_TEXT=Object.freeze({
 ja:{basic:'基本設定',random:'🎲 ランダム',reset:'↺ 初期化',opacity:'不透明度（Opacity）',intro:'カラーや演出を自由に組み合わせられます。ランダムと初期化はこの枠だけに適用します。'},
 en:{basic:'Basic settings',random:'🎲 Random',reset:'↺ Reset',opacity:'Opacity',intro:'Mix colors and effects freely. Random and Reset apply only to this section.'},
 es:{basic:'Configuración básica',random:'🎲 Aleatorio',reset:'↺ Restablecer',opacity:'Opacidad',intro:'Combina colores y efectos libremente. Aleatorio y Restablecer solo afectan a esta sección.'},
 de:{basic:'Grundeinstellungen',random:'🎲 Zufällig',reset:'↺ Zurücksetzen',opacity:'Deckkraft',intro:'Kombiniere Farben und Effekte. Zufällig und Zurücksetzen gelten nur für diesen Bereich.'}
});
export const playfulText=lang=>PLAYFUL_TEXT[lang]||PLAYFUL_TEXT.en;
export function randomizePlayful(prefs,choices,rng=Math.random){
 const next={...prefs};
 const choose=(values,current)=>{
  const alternatives=values.filter(value=>value!==current);
  const pool=alternatives.length?alternatives:values;
  return pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))];
 };
 for(const key of PLAYFUL_KEYS)next[key]=choose(choices[key],prefs[key]);
 const powers=Array.from({length:12},(_,i)=>35+i*5);
 for(const family of PERSONALIZATION_FAMILIES){
  const ids=PERSONALIZATION_OPTIONS[family.key].map(row=>row[0]).filter(id=>
   id!=='none' && (family.id!=='wallpaper'||!id.startsWith('photo-')) &&
   (family.id!=='cursor'||id.startsWith('art-')));
  next[family.key]=choose(ids,prefs[family.key]);
  next[family.enabled]=true;
  next[family.strength]=choose(powers,prefs[family.strength]);
 }
 next.wallpaperOpacity=choose([40,45,50,55,60,65,70,75,80,85,90,95,100],prefs.wallpaperOpacity);
 return next;
}
export function resetPlayful(prefs,defaults){
 const next={...prefs};
 for(const key of [...PLAYFUL_KEYS,'wallpaperOpacity'])next[key]=defaults[key];
 for(const family of PERSONALIZATION_FAMILIES){
  for(const key of [family.key,family.enabled,family.strength])next[key]=defaults[key];
 }
 return next;
}
