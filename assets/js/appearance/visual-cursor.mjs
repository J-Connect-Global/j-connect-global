// Cross-browser visual cursor. Some browsers show SVG in img but reject
// the same SVG as a CSS cursor URL. Use a transparent follower for SVG.
// Never hide the native pointer until its replacement is actually attached.
import {cursorImageURI} from './cursor-style.mjs';
export function activateVisualCursor(getPrefs){
 if(typeof getPrefs!=='function')throw Error('invalid_cursor_source');
 const root=document.documentElement;
 let pointer=null,overlay=null,icon=null,selected='',destroyed=false,lastTouch=-Infinity;
 const safeMouse=()=>performance.now()-lastTouch>1300;
 const deactivate=()=>{
  root.removeAttribute('data-visual-cursor');
  overlay?.remove();overlay=null;icon=null;selected=''
 };
 const currentHost=()=>{
  const dialogs=document.querySelectorAll('dialog[open]');
  return dialogs.length?dialogs[dialogs.length-1]:document.body
 };
 const refresh=()=>{
  if(destroyed)return;
  const prefs=getPrefs();
  if(!pointer||!safeMouse()||document.visibilityState==='hidden'||!prefs?.cursorEnabled||
   !(prefs.cursorPower>0)||prefs.cursorStyle==='none'){deactivate();return}
  const under=document.elementFromPoint(pointer.x,pointer.y);
  const sample=under?.closest?.('.settings-preset-option[data-cursor-preview=true]');
  const style=sample?.dataset.styleOption||prefs.cursorStyle;
  const power=sample?55:prefs.cursorPower;
  const uri=cursorImageURI(style,power);
  if(!uri){deactivate();return}
  const host=currentHost();
  if(!overlay){
   overlay=document.createElement('span');overlay.className='univita-visual-cursor';
   overlay.setAttribute('aria-hidden','true');
   icon=document.createElement('img');icon.alt='';icon.draggable=false;
   icon.addEventListener('error',deactivate);
   icon.addEventListener('load',()=>{
    if(overlay?.isConnected&&pointer&&safeMouse()&&icon?.naturalWidth>0){
     overlay.style.visibility='visible';root.dataset.visualCursor='active'
    }
   });
   overlay.append(icon)
  }
  if(overlay.parentNode!==host)host.append(overlay);
  const key=style+'|'+power;
  if(key!==selected){
   selected=key;overlay.style.visibility='hidden';root.removeAttribute('data-visual-cursor');
   icon.src=uri;overlay.dataset.cursorStyle=style;
   const size=Math.max(20,Math.min(48,Math.round(24+power*.20)));
   overlay.style.width=size+'px';overlay.style.height=size+'px'
  }
  overlay.style.left=Math.round(pointer.x)+'px';
  overlay.style.top=Math.round(pointer.y)+'px';
  if(icon.complete&&icon.naturalWidth>0){overlay.style.visibility='visible';root.dataset.visualCursor='active'}
 };
 const moveMouse=(x,y)=>{
  if(!safeMouse())return;
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  root.dataset.mouseInput='true';
  pointer={x,y};refresh()
 };
 const onMove=e=>{
  if(e.pointerType==='mouse'){moveMouse(e.clientX,e.clientY);return}
  if(e.pointerType==='touch'||e.pointerType==='pen'){
   lastTouch=performance.now();pointer=null;root.removeAttribute('data-mouse-input');deactivate()
  }
 };
 const onMouseMove=e=>{
  // MouseEvents are emitted by real mice even on hybrid Windows devices
  // whose primary pointer media queries report hover:none/pointer:coarse.
  if(e.sourceCapabilities?.firesTouchEvents)return;
  moveMouse(e.clientX,e.clientY)
 };
 const onTouch=()=>{
  lastTouch=performance.now();pointer=null;root.removeAttribute('data-mouse-input');deactivate()
 };
 const onLeave=e=>{if(e.relatedTarget===null){pointer=null;deactivate()}};
 const onVisibility=()=>{if(document.visibilityState==='hidden'){pointer=null;deactivate()}};
 const onBlur=()=>{pointer=null;root.removeAttribute('data-mouse-input');deactivate()};
 const onDialogClosed=()=>{if(pointer)queueMicrotask(refresh)};
 document.addEventListener('pointermove',onMove,{capture:true,passive:true});
 document.addEventListener('mousemove',onMouseMove,{capture:true,passive:true});
 document.addEventListener('touchstart',onTouch,{capture:true,passive:true});
 document.addEventListener('pointerdown',onMove,{capture:true,passive:true});
 document.addEventListener('mouseout',onLeave,{passive:true});
 document.addEventListener('visibilitychange',onVisibility);
 document.addEventListener('close',onDialogClosed,true);
 window.addEventListener('blur',onBlur);
 return {
  refresh,
  stop(){
   destroyed=true;root.removeAttribute('data-mouse-input');deactivate();
   document.removeEventListener('pointermove',onMove,true);
   document.removeEventListener('mousemove',onMouseMove,true);
   document.removeEventListener('touchstart',onTouch,true);
   document.removeEventListener('pointerdown',onMove,true);
   document.removeEventListener('mouseout',onLeave);
   document.removeEventListener('visibilitychange',onVisibility);
   document.removeEventListener('close',onDialogClosed,true);
   window.removeEventListener('blur',onBlur)
  }
 }
}

