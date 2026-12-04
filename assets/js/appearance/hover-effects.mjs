// Applies to live elements through delegated pointer events, including elements
// replaced by navigation. Pointer effects are decoration; accessibility wins.
const targetSelector='button,a[href],summary,select,input,textarea,label,[role="button"],[role="tab"],.card,.news-card,.article-card,.feature-card,.jcr-my-card,.module-card,.record-line,.life-list-row,.life-view-option,.settings-feature-item,.settings-stage-card,.settings-preset-option,.mobile-nav-button,.module-tabs button';
const disabled=(node)=>node.matches(':disabled,[aria-disabled="true"]')||!!node.closest('[inert]');
export function activateHoverEffects(getPrefs){
 if(typeof getPrefs!=='function')throw Error('invalid_hover_source');
 let active=null;
 const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const onOver=event=>{
  if(event.pointerType==='touch'||reduce())return;
  const prefs=getPrefs();
  if(!prefs?.hoverEnabled||prefs.hoverStyle==='none'||!prefs.hoverPower){active?.classList.remove('univita-hover-active');active=null;return}
  const el=event.target instanceof Element?event.target.closest(targetSelector):null;
  if(!el||disabled(el)||!document.contains(el))return;
  if(active===el)return;
  active?.classList.remove('univita-hover-active');
  active=el;active.classList.add('univita-hover-active')
 };
 const onOut=event=>{
  if(!active||!(event.target instanceof Element))return;
  const el=event.target.closest(targetSelector);
  if(el!==active||event.relatedTarget instanceof Node&&el.contains(event.relatedTarget))return;
  active.classList.remove('univita-hover-active');active=null
 };
 document.addEventListener('pointerover',onOver,{passive:true});
 document.addEventListener('pointermove',onOver,{passive:true});
 document.addEventListener('pointerout',onOut,{passive:true});
 return ()=>{document.removeEventListener('pointerover',onOver);document.removeEventListener('pointermove',onOver);document.removeEventListener('pointerout',onOut);active?.classList.remove('univita-hover-active')}
}

