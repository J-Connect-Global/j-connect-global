(() => {
  const n=navigator,h=document.querySelector(".jc-pwa-home");
  if("serviceWorker"in n&&isSecureContext)
    n.serviceWorker.register("/germany/app-worker.js",{scope:"/germany/"}).catch(()=>{});
  if(!h)return;
  if(n.standalone){h.hidden=true;return;}
  const u=n.userAgent,ios=/iPhone|iPad|iPod/i.test(u)||n.platform==="MacIntel"&&n.maxTouchPoints>1;
  const platform=ios?"ios":/Android/i.test(u)?"android":n.userAgentData?.mobile?"mobile":/Macintosh.*Version\/.*Safari/.test(u)?"mac":"desktop";
  h.dataset.platform=platform;
  const mobile=/ios|android|mobile/.test(platform),cs=[...h.querySelectorAll("details")];
  const close=()=>cs.forEach(c=>c.open=false),done=()=>{pending=null;close();h.querySelector("[data-pwa-installed]").hidden=false;};
  let pending;
  addEventListener("beforeinstallprompt",e=>{e.preventDefault();pending=e;});
  for(const c of cs)c.querySelector("summary").onclick=async e=>{
    cs.forEach(d=>{if(d!==c)d.open=false;});
    if((c.dataset.pwaDevice==="mobile")!==mobile||!pending&&typeof n.install!=="function")return;
    e.preventDefault();c.open=false;
    try{
      if(pending){
        const p=pending;pending=null;
        await p.prompt();if((await p.userChoice)?.outcome==="dismissed")c.open=true;
      }else{await n.install();done();}
    }catch{c.open=true;}
  };
  document.addEventListener("click",e=>{if(!h.contains(e.target))close();});
  h.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
  addEventListener("appinstalled",done);
})();
