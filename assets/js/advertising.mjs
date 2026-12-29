import {routeSlot, resolveAd, mayMeasure, validateConfig, AD_ORIGIN} from './advertising-policy.mjs';

const lang = document.documentElement.lang === 'en' ? 'en' : 'ja';
const t = (ja,en) => lang === 'ja' ? ja : en;
const main = document.querySelector('main');
let manifest, cssReady=false, currentNode, currentAd, observer, expiry, visibilityTimer;
const impressions = new Set(), clicks = new Set();
let visibleSince = 0;
const key = ad=>[ad.type, ad.id, ad.lang, ad.slot, ad.slug].join('|');
function scheduledAd() {
  return resolveAd(manifest.config,routeSlot(location.pathname,location.search,manifest.familySlugs));
}
function stillActive(ad) {
  if (!ad || ad.type!=='paid' || ad!==currentAd) return false;
  const active=scheduledAd();
  return !!active && key(active)===key(ad);
}
function allowed(ad) {
  try {
    return stillActive(ad) && mayMeasure({origin:location.origin,consent:localStorage.getItem('jconnect_cookie_consent'),adConsent:localStorage.getItem('jconnect_ad_metrics_consent_v1'),
      gaLoaded:window.JCONNECT_GA_LOADED,ownerOptOut:localStorage.getItem('jconnect_analytics_optout')==='true',visible:document.visibilityState==='visible',ad}) && typeof window.gtag==='function';
  } catch { return false; }
}
function record(kind, ad) {
  const seen=kind==='impression'?impressions:clicks;
  if (!allowed(ad) || seen.has(key(ad))) return;
  window.gtag('event','jc_ad_'+kind,{
    ad_campaign:ad.id,ad_placement:ad.slot,ad_language:ad.lang,
    page_location:AD_ORIGIN+location.pathname,page_referrer:''
  });
  seen.add(key(ad));
}
function resetTimer() {
  clearTimeout(visibilityTimer); visibilityTimer=null; visibleSince=0;
}
function visibleFraction(el) {
  if (!el?.isConnected || el.hidden || document.visibilityState!=='visible') return 0;
  const rect=el.getBoundingClientRect();
  if (!rect.width || !rect.height) return 0;
  return Math.max(0,Math.min(rect.right,innerWidth)-Math.max(rect.left,0)) *
    Math.max(0,Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0)) / (rect.width*rect.height);
}
function considerVisibility() {
  const img=currentNode?.querySelector('img');
  if (!currentAd || !allowed(currentAd) || !img?.complete || !img.naturalWidth || visibleFraction(img)<0.5) { resetTimer();return; }
  if (impressions.has(key(currentAd))) {resetTimer();return;}
  if (!visibleSince) visibleSince=performance.now();
  clearTimeout(visibilityTimer);
  const observed=currentAd, node=currentNode;
  visibilityTimer=setTimeout(()=>{
    if (currentNode===node && currentAd===observed && visibleFraction(img)>=0.5) record('impression',observed);
    resetTimer();
  },Math.max(0,1000-(performance.now()-visibleSince)));
}
function remove() { observer?.disconnect(); clearTimeout(expiry); resetTimer(); currentNode?.remove();currentAd=null;currentNode=null; }
function make(ad) {
  const aside=document.createElement('aside');
  aside.className='jc-ad jc-ad--'+ad.type;
  aside.dataset.adSlot=ad.slot;
  aside.setAttribute('aria-label',t('広告','Advertisement'));
  const label=document.createElement('span');label.className='jc-ad__label';
  label.textContent=ad.type==='house'?t('広告掲載のご案内','Advertise with us'):t('広告・PR','Advertisement');
  aside.append(label);
  const link=document.createElement('a'); link.className='jc-ad__link';
  if (ad.type==='house') {
    link.href='/germany/'+lang+'/advertising/';
    const copy=document.createElement('span');copy.className='jc-ad__copy';
    const title=document.createElement('strong');title.textContent=t('子育て・家族向けのサービスを届けませんか？','Reach families living in Germany');
    const desc=document.createElement('small');desc.textContent=t('広告掲載のご相談を受け付けています。','Explore advertising options.');
    const cta=document.createElement('span');cta.className='jc-ad__cta';cta.textContent=t('詳しく見る ›','Details ›');
    copy.append(title,desc);link.append(copy,cta);
  } else {
    link.href=ad.creative.url;link.rel='sponsored noopener noreferrer';link.target='_blank';link.referrerPolicy='no-referrer';
    const picture=document.createElement('picture'), source=document.createElement('source'), image=document.createElement('img');
    source.media='(max-width:767px)';source.srcset=ad.creative.mobile;source.width=320;source.height=100;
    image.src=ad.creative.desktop;image.alt=ad.creative.alt;image.width=728;image.height=90;image.decoding='async';image.loading='lazy';
    image.addEventListener('load',considerVisibility);
    image.addEventListener('error',()=>{if(currentNode===aside)remove();});
    picture.append(source,image);link.append(picture);
    function follow(event) {
      // A suspended tab may receive input before its expiry timer runs.
      if (!stillActive(ad)) {
        event.preventDefault();
        render();
        return;
      }
      if (event.type==='click' || event.button===1) record('click',ad);
    }
    link.addEventListener('click',follow);
    link.addEventListener('auxclick',follow);
  }
  aside.append(link);return aside;
}
function render() {
  if (!manifest || !main || !cssReady) return;
  const ad=scheduledAd();
  if (currentAd && ad && key(currentAd)===key(ad)) {considerVisibility();return;}
  remove();
  if (!ad) return;
  const anchor=ad.slot==='family-list'?main.querySelector('[data-living-hub] form'):main.querySelector('.article-opening-context');
  if (!anchor) return;
  currentNode=make(ad);currentAd=ad;
  anchor.after(currentNode);
  if(ad.type==='paid') {
    if(typeof IntersectionObserver==='function') {
      observer=new IntersectionObserver(considerVisibility,{threshold:[0,0.5,1]});
      observer.observe(currentNode.querySelector('img'));
    }
    // Chain long delays so campaigns over the browser timer limit expire on time.
    function scheduleEnd() {
      if (currentAd!==ad) return;
      const remaining=Date.parse(ad.endsAt)-Date.now();
      if (remaining<=0) { render();return; }
      expiry=setTimeout(scheduleEnd,Math.min(remaining,2147483647));
    }
    scheduleEnd();
  }
  considerVisibility();
}
if (main && window.top===window.self) {
  const refreshMs=5*60*1000;
  let nextCheck=Infinity, generation=0, css;
  function invalidate() {
    generation++;
    manifest=null;
    remove();
  }
  async function loadManifest() {
    const request=++generation;
    nextCheck=Infinity;
    // Ignore late responses, including ones from before a history restoration.
    const fail=()=>{
      if(request!==generation)return;
      invalidate();
      nextCheck=Date.now()+refreshMs;
    };
    const timeout=setTimeout(fail,10000);
    try {
      const response=await fetch('/assets/data/advertising.json',{cache:'no-store',credentials:'omit'});
      if(!response.ok)throw Error('Unavailable');
      const value=await response.json();
      if(request!==generation)return;
      if(value?.schemaVersion!==1 || !Array.isArray(value.familySlugs))throw Error('Invalid manifest');
      validateConfig(value.config,value.familySlugs);
      // A replacement may reuse an ID with different dates, images or destination.
      if(JSON.stringify(manifest)!==JSON.stringify(value))remove();
      manifest=value;
      if(value.config.campaigns.some(c=>c.enabled))nextCheck=Date.now()+refreshMs;
      if(!css) {
        css=document.createElement('link');css.rel='stylesheet';css.href='/assets/css/advertising.css';
        css.onload=()=>{cssReady=true;render();};css.onerror=()=>remove();document.head.append(css);
      }
      render();
    } catch { fail(); }
    finally { clearTimeout(timeout); }
  }
  function recheck() {
    if(document.visibilityState!=='visible')return;
    if(Date.now()>=nextCheck)loadManifest();
    render();
  }
  loadManifest();
  for(const name of ['popstate','jconnect:header-filter']) window.addEventListener(name,render);
  window.addEventListener('pagehide',event=>{
    if(event.persisted){invalidate();nextCheck=Infinity;}
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted){invalidate();loadManifest();}
    else render();
  });
  for(const name of ['scroll','resize','focus']) window.addEventListener(name,considerVisibility,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible'){
      if(Date.now()>=nextCheck)invalidate();
      recheck();
    } else resetTimer();
  });
  // Consent acceptance and revocation without relying on or writing any new storage.
  document.addEventListener('click',()=>setTimeout(considerVisibility,0));
  // House-only pages need no periodic network requests.
  setInterval(recheck,30000);
}
