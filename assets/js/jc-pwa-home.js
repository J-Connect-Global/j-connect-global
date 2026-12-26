(() => {
  if ("serviceWorker" in navigator && isSecureContext)
    navigator.serviceWorker.register("/germany/app-worker.js",{scope:"/germany/"}).catch(()=>{});
  const home=document.querySelector(".jc-pwa-home");
  if(!home)return;
  if(navigator.standalone){home.hidden=true;return;}
  const choices=[...home.querySelectorAll("details")];
  const close=()=>choices.forEach(choice=>choice.open=false);
  const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1) || navigator.userAgentData?.mobile;
  let pending;
  addEventListener("beforeinstallprompt",event=>{event.preventDefault();pending=event;});
  for(const choice of choices){
    choice.querySelector("summary").onclick=async event=>{
      choices.forEach(other=>{if(other!==choice)other.open=false;});
      if(!pending || (choice.dataset.pwaDevice==="mobile")!==Boolean(mobile))return;
      event.preventDefault();
      choice.open=false;
      const prompt=pending;
      pending=null;
      try{await prompt.prompt();if((await prompt.userChoice)?.outcome==="dismissed")choice.open=true;}
      catch{choice.open=true;}
    };
  }
  document.addEventListener("click",event=>{if(!home.contains(event.target))close();});
  home.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
  addEventListener("appinstalled",()=>{close();home.querySelector("[data-pwa-installed]").hidden=false;});
})();
