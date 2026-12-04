// Viewport-fixed, pointer-transparent cosmetic effects. No network or audio.
// The global listener runs in CAPTURE phase before navigation rerenders/removes
// the clicked node, so sidebar, mobile menus, dialogs and other modules work.
const styles=new Set(['ripple','glow','spark','burst','confetti','pop','pulse','ring','stars','hearts','bubbles','comet']);
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
export function playClickEffect(config,x,y,host=document.body){
 if(!config||!config.clickEnabled||!(config.clickPower>0)||
  !styles.has(config.clickStyle)||reduced())return false;
 if(!Number.isFinite(x)||!Number.isFinite(y)||!host)return false;
 const old=host.querySelectorAll('.univita-click-fx');
 if(old.length>=5)old[0].remove();
 const layer=document.createElement('span');
 layer.className='univita-click-fx fx-'+config.clickStyle;
 layer.setAttribute('aria-hidden','true');
 layer.style.left=Math.round(x)+'px';layer.style.top=Math.round(y)+'px';
 const strength=Math.min(100,Math.max(0,config.clickPower))/100;
 layer.style.setProperty('--fx-distance',Math.round(22+strength*60)+'px');
 layer.style.setProperty('--fx-size',Math.round(24+strength*56)+'px');
 layer.style.setProperty('--fx-duration',Math.round(400+strength*350)+'ms');
 const core=document.createElement('span');core.className='fx-core';layer.append(core);
 const count=['spark','burst','confetti','stars','hearts','bubbles','comet'].includes(config.clickStyle)?8:0;
 for(let i=0;i<count;i++){
  const p=document.createElement('span');p.className='fx-particle';
  const a=2*Math.PI*i/count,r=Math.round(22+strength*62);
  p.style.setProperty('--dx',Math.round(Math.cos(a)*r)+'px');
  p.style.setProperty('--dy',Math.round(Math.sin(a)*r)+'px');
  p.style.setProperty('--delay',Math.round((i%3)*30)+'ms');
  if(config.clickStyle==='stars')p.textContent='✦';
  if(config.clickStyle==='hearts')p.textContent='♥';
  layer.append(p)
 }
 host.append(layer);
 setTimeout(()=>layer.remove(),1200);
 return true
}
export function activateClickEffects(getPrefs){
 if(typeof getPrefs!=='function')throw Error('invalid_effect_source');
 const handle=event=>{
  const node=event.target instanceof Element?
   event.target.closest('button,a[href],summary,[role="button"],[role="tab"],label,input[type="checkbox"],input[type="radio"],select'):null;
  if(!node||node.matches(':disabled,[aria-disabled="true"]')||node.closest('[inert]')||
   node.closest('.settings-preview-all'))return;
  // Use capture phase: don't check body.contains(node) after handlers rerender.
  const rect=node.getBoundingClientRect(),keyboard=event.detail===0;
  const x=keyboard?rect.left+rect.width/2:event.clientX;
  const y=keyboard?rect.top+rect.height/2:event.clientY;
  const host=node.closest('dialog[open]')||document.body;
  playClickEffect(getPrefs(),x,y,host)
 };
 document.addEventListener('click',handle,{capture:true,passive:true});
 return ()=>document.removeEventListener('click',handle,{capture:true})
}

