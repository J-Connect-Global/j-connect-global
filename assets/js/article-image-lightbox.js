// Article-only media viewer: no gallery/card navigation is intercepted.
(function () {
  'use strict';
  function init() {
    const en = document.documentElement.lang === 'en';
    const copy = en ? {
      preview:'Enlarge image', fit:'Fit to screen', actual:'Actual size', close:'Close image',
      viewport:'Scrollable image preview', loading:'Loading image…', error:'Could not load the image.'
    } : {
      preview:'画像を拡大', fit:'全体表示', actual:'原寸表示', close:'画像を閉じる',
      viewport:'拡大画像の表示領域', loading:'画像を読み込んでいます…', error:'画像を読み込めませんでした。'
    };
    function sourceOf(trigger) {
      const raw = trigger.getAttribute(trigger.matches('a') ? 'href' : 'src');
      if (!raw) return null;
      try {
        const url = new URL(raw, location.href);
        const local = url.origin === location.origin && /^\/assets\/(?:img|images)\/.+\.(?:svg|webp|png|jpe?g|avif|gif)$/i.test(url.pathname);
        const mirror = url.origin === 'https://jconnect-media-germany.pages.dev' && /^\/assets\/images\/(?:events|living)\/.+\.webp$/i.test(url.pathname);
        return local || mirror ? url : null;
      } catch { return null; }
    }
    const links = [...document.querySelectorAll('a.article-inline-image-zoom[href]')].filter(a => sourceOf(a) && a.querySelector('img'));
    for (const link of links) link.removeAttribute('target');
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function') return;
    const images = [...document.querySelectorAll('img.article-hero-image,.article-body img')].filter(img =>
      img.alt.trim() && sourceOf(img) && !img.hasAttribute('tabindex') &&
      !img.closest('a,button,[role="button"],[role="link"],.learn-dialogue-character,[data-conversation-id],.christmas-atlas-card--linked')
    );
    const triggers = [...new Set([...links,...images])];
    if (!triggers.length) return;

    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/assets/css/article-image-lightbox.css';
    const ready = new Promise(resolve => {
      css.addEventListener('load', () => resolve(true), { once:true });
      css.addEventListener('error', () => resolve(false), { once:true });
    });
    document.head.append(css);

    function element(tag, className, parent) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (parent) parent.append(node);
      return node;
    }
    dialog.id = 'jc-article-image-dialog';
    dialog.className = 'jc-article-lightbox';
    dialog.setAttribute('aria-label',copy.preview);
    const toolbar = element('div','jc-article-lightbox-toolbar',dialog);
    function button(label,text=label) {
      const b = element('button','',toolbar);
      b.type='button'; b.textContent=text; b.setAttribute('aria-label',label); b.title=label;
      return b;
    }
    const fit=button(copy.fit), actual=button(copy.actual), close=button(copy.close,'×');
    close.className='jc-article-lightbox-close';
    const viewport=element('div','jc-article-lightbox-viewport',dialog);
    viewport.setAttribute('role','region');
    viewport.setAttribute('aria-label',copy.viewport);
    viewport.tabIndex=0;
    const canvas=element('div','jc-article-lightbox-canvas',viewport);
    const status=element('p','jc-article-lightbox-status',dialog);
    status.setAttribute('role','status');
    document.body.append(dialog);

    let lastTrigger, lastScroll, currentImage, gallery, opening=false;
    const altOf = trigger => trigger.matches('img') ? trigger.alt : (trigger.querySelector('img')?.alt || '');
    function setActualSize(enabled) {
      dialog.classList.toggle('is-actual-size',enabled);
      fit.setAttribute('aria-pressed',String(!enabled));
      actual.setAttribute('aria-pressed',String(enabled));
      viewport.scrollLeft=viewport.scrollTop=0;
    }
    function openImage(trigger) {
      const source=sourceOf(trigger);
      if (!source) return false;
      if (dialog.open || opening) return true;
      opening=true;
      ready.then(styled => {
        opening=false;
        if (!trigger.isConnected) return;
        if (!styled) { location.assign(source.href); return; }
        lastScroll={left:window.scrollX,top:window.scrollY};
        try { dialog.showModal(); }
        catch { location.assign(source.href); return; }
        lastTrigger=trigger;
        document.documentElement.classList.add('jc-article-lightbox-open');
        close.focus({preventScroll:true});
        showImage(trigger);
      });
      return true;
    }
    function showImage(trigger) {
      const image=document.createElement('img');
      image.alt=altOf(trigger); image.hidden=true;
      currentImage=image;
      canvas.replaceChildren(image);
      status.hidden=false; status.textContent=copy.loading;
      fit.disabled=actual.disabled=true;
      setActualSize(false);
      gallery?.select(trigger);
      image.addEventListener('load',()=>{
        if(currentImage!==image || !dialog.open)return;
        image.hidden=false; status.hidden=true; fit.disabled=actual.disabled=false;
      },{once:true});
      image.addEventListener('error',()=>{
        if(currentImage===image && dialog.open) status.textContent=copy.error;
      },{once:true});
      image.src=sourceOf(trigger).href;
    }
    function enhanceTrigger(trigger, label) {
      const isImage=trigger.matches('img');
      trigger.setAttribute('role','button');
      trigger.setAttribute('aria-haspopup','dialog');
      trigger.setAttribute('aria-controls',dialog.id);
      trigger.title=label||copy.preview;
      trigger.setAttribute('aria-label',label||copy.preview+(altOf(trigger)?': '+altOf(trigger):''));
      if(isImage){trigger.tabIndex=0;trigger.classList.add('jc-article-image-trigger');}
      trigger.addEventListener('click',event=>{
        if(!event.defaultPrevented && event.button===0 && openImage(trigger))event.preventDefault();
      });
      trigger.addEventListener('keydown',event=>{
        if(event.key===' ' || (isImage && event.key==='Enter')){event.preventDefault();openImage(trigger);}
      });
    }
    for (const trigger of triggers) enhanceTrigger(trigger);
    const groups = document.querySelectorAll('[data-article-gallery]');
    if (groups.length) import('/assets/js/cologne-venue-gallery.js').then(({ mount }) => {
      gallery = mount({ groups, dialog, toolbar, fit, showImage, enhanceTrigger, en });
      if (dialog.open && lastTrigger) gallery.select(lastTrigger);
    }).catch(() => {});
    const guides = document.querySelectorAll('[data-guide-gallery]');
    if (guides.length) import('/assets/js/guide-gallery.js').then(({ mountGuide }) => {
      gallery = mountGuide({ groups: guides, dialog, toolbar, fit, showImage, enhanceTrigger, en });
      if (dialog.open && lastTrigger) gallery.select(lastTrigger);
    }).catch(() => {});
    fit.addEventListener('click',()=>setActualSize(false));
    actual.addEventListener('click',()=>setActualSize(true));
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      document.documentElement.classList.remove('jc-article-lightbox-open');
      currentImage=null; canvas.replaceChildren();
      if(lastTrigger?.isConnected)lastTrigger.focus({preventScroll:true});
      if(lastScroll)window.scrollTo({...lastScroll,behavior:'instant'});
      lastTrigger=lastScroll=null;
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
})();
