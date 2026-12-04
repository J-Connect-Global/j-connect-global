import {COLOR_CURSOR_STYLES,colorCursorSVG} from './cursor-art.mjs';
// Pure, safely allowlisted CSS cursor definitions. Custom variants are local
// SVG data URLs, no external downloads or JavaScript in the SVG.
const native=new Set(['pointer','crosshair','cell','help','wait','progress','text','vertical-text','alias','copy','move','all-scroll','grab','grabbing','zoom-in','zoom-out','context-menu','not-allowed','ew-resize','ns-resize','nesw-resize']);
const shapes={
 star:'<polygon points="16,2 19,12 30,12 21,19 25,30 16,23 7,30 11,19 2,12 13,12"/>',
 heart:'<path d="M16 28 C7 22 2 16 4 10 C6 3 13 4 16 9 C21 3 29 6 28 13 C28 20 21 25 16 28Z"/>',
 diamond:'<polygon points="16,2 30,16 16,30 2,16"/>',
 sparkle:'<path d="M16 2 L20 12 30 16 20 20 16 30 12 20 2 16 12 12Z"/>',
 leaf:'<path d="M3 27 C7 10 15 3 29 4 C29 20 19 29 3 27Z"/><path d="M5 26 L26 7" fill="none" stroke="#063c33" stroke-width="2"/>',
 orbit:'<circle cx="16" cy="16" r="12" fill="none" stroke="#28d6b0" stroke-width="3"/><circle cx="16" cy="16" r="4"/><circle cx="27" cy="7" r="4"/>',
 pixel:'<path d="M4 2 H18 V7 H23 V13 H28 V18 H19 V28 H14 V18 H8 V23 H4Z"/>',
 comet:'<path d="M3 3 L18 14 29 12 22 20 24 30 14 23Z"/>',
 ring:'<circle cx="16" cy="16" r="11" fill="none" stroke="#27d7b1" stroke-width="6"/><circle cx="16" cy="16" r="3"/>',
 compass:'<polygon points="16,1 20,12 31,16 20,20 16,31 12,20 1,16 12,12"/><circle cx="16" cy="16" r="4" fill="#163e3c"/>'
};
export const safeCursorStyles=Object.freeze(['none',...native,...Object.keys(shapes),...COLOR_CURSOR_STYLES]);
export function cursorImageURI(style,power=55){
 const size=Math.max(20,Math.min(48,Math.round(24+Math.max(0,Math.min(100,power))*.20)));
 const art=colorCursorSVG(style,size);
 if(art)return 'data:image/svg+xml,'+encodeURIComponent(art);
 if(!Object.hasOwn(shapes,style))return null;
 const markup='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+
 '" viewBox="0 0 32 32"><g fill="#30d6ae" stroke="#0a3432" stroke-width="1.4" stroke-linejoin="round">'+shapes[style]+'</g></svg>';
 return 'data:image/svg+xml,'+encodeURIComponent(markup)
}
export function cursorCSS(style,power=55){
 if(native.has(style))return style;
 const data=cursorImageURI(style,power);
 if(!data)return 'auto';
 return 'url("'+data+'") 12 12, pointer'
}

