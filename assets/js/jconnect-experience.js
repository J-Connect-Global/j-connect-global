/* J-Connect Experience Engine v1. Original local-only, opt-in experiences. */
(() => {
  'use strict';
  const C = {ja:{play:'演出を再生',stop:'演出を終了',preview:'イメージ図',open:'記事を読む',before:'以前',after:'現在',pause:'一時停止',next:'次へ',prev:'前へ',stamp:'スタンプを集める',clear:'記録をリセット',saved:'この端末に保存',memory:'この画面内のみ',confirm:'スタンプをすべて削除しますか？',schematic:'位置・経路は模式図です。実際の経路・所要時間は記事を確認してください。',discovery:'記事の発見記録（実際の訪問証明ではありません）'},en:{play:'Play experience',stop:'End experience',preview:'Illustration',open:'Read guide',before:'Then',after:'Now',pause:'Pause',next:'Next',prev:'Previous',stamp:'Collect stamp',clear:'Reset collection',saved:'Saved on this device',memory:'Only for this session',confirm:'Reset all collected stamps?',schematic:'Schematic locations and routes. Consult the guide for real routes and journey times.',discovery:'Article discovery record, not proof of travel.'}};
  const seasons={
    snow:{ja:'Frohe Weihnachten!',en:'Frohe Weihnachten!',sub:['冬の光と雪','Winter lights & snow'],colors:['#ffffff','#d9edff','#ffe4a3']},
    sakura:{ja:'春の訪れ',en:'Welcome, spring',sub:['桜の花びら','Cherry blossoms'],colors:['#ffb9cf','#ffeced','#d74783']},
    japan:{ja:'日本とドイツをつなぐ',en:'Japan meets Germany',sub:['日本デー','Japan Day'],colors:['#c42437','#efd28a','#fff3dc','#be242d']},
    easter:{ja:'Frohe Ostern!',en:'Frohe Ostern!',sub:['春の目覚め','Spring awakening'],colors:['#f9b9ba','#b9dfab','#e5c4ff','#ffdb79','#aadbef']},
    autumn:{ja:'黄金色の秋',en:'Golden autumn',sub:['秋のドイツ','Autumn in Germany'],colors:['#c34b22','#ef9d22','#face59','#a63232','#e6762b']}
  };
  const motion=()=>matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const smooth=n=>(n=clamp(n),n*n*(3-2*n));
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  const btn=(txt,fn)=>{const n=el('button','jcx-btn',txt);n.type='button';n.addEventListener('click',fn);return n};
  const safeURL=(v)=>{try{const u=new URL(v,location.href);return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null}};
  const link=(text,url)=>{const a=el('a','jcx-link',text);const href=safeURL(url);if(href)a.href=href;return a};
  const pick=(data,lang)=>typeof data==='string'?data:data?.[lang]??data?.en??'';
  const random=(seed=2027)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  let active=null;
  function season(root,config,lang){
    const t=C[lang], s=seasons[config.type], media=motion();
    let pending=true,layer,raf=0,cleanup=()=>{},localStart=null;
    const play=btn(t.play,()=>{pending=false;layer?stop(true):start()});root.append(play);
    function stop(restore=false){
      if(!layer)return;cancelAnimationFrame(raf);cleanup();layer.remove();layer=null;play.textContent=t.play;
      if(active===stop)active=null;if(restore)play.focus({preventScroll:true});
    }
    function start(){
      if(layer||media.matches||document.hidden)return;
      if(active)active();active=stop;pending=false;
      layer=el('div','jcx-layer');layer.dataset.jcxScene=config.type;
      const veil=el('div','jcx-veil'), canvas=el('canvas','jcx-canvas'), title=el('div','jcx-greeting');
      veil.setAttribute('aria-hidden','true');canvas.setAttribute('aria-hidden','true');title.setAttribute('aria-hidden','true');
      title.append(el('strong','',s[lang]),el('span','',s.sub[lang==='ja'?0:1]));
      title.hidden=true;
      const end=btn(t.stop,()=>stop(true));end.classList.add('jcx-dismiss');
      layer.append(veil,canvas,title,end);document.body.append(layer);play.textContent=t.stop;
      const ctx=canvas.getContext('2d');if(!ctx){stop();return}
      let w=1,h=1,dpr=1;
      function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,2.0,Math.sqrt(3000000/(w*h)));canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
      resize();addEventListener('resize',resize,{passive:true});cleanup=()=>removeEventListener('resize',resize);
      const rng=random(), particles=Array.from({length:Math.min(190,w<600?86:170)},(_,i)=>({x:rng(),y:rng(),z:.25+rng()*.75,a:rng()*6.28,spin:rng()*2-1,color:s.colors[i%s.colors.length],phase:rng()*6.28}));
      function paint(p,sec){
        const z=p.z,x=((p.x+.035*Math.sin(sec*.7+p.phase)+sec*(config.type==='autumn'?.045:.008)*(p.spin+.5))%1+1)%1*w;
        const y=((p.y+sec*(.025+z*.064))%1.14)*h-.09*h;
        const side=Math.abs(x/w-.5)*2;
        const edge=1-smooth((sec-4.1)/.9)*(1-smooth((side-.42)/.43))*.98;
        const opacity=edge*(1-smooth((sec-9.15)/.85))*smooth(sec/.18)*(.50+z*.50);
        if(opacity<.02)return;
        ctx.save();ctx.translate(x,y);ctx.rotate(p.a+sec*p.spin);ctx.globalAlpha=opacity;ctx.fillStyle=p.color;ctx.strokeStyle=p.color;
        const size=(3+z*9)*(w<600?.76:1);
        if(config.type==='snow'){
          if(z>.83){ctx.lineWidth=1.2;ctx.beginPath();for(let j=0;j<6;j++){const a=j*Math.PI/3;ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*size,Math.sin(a)*size)}ctx.stroke()}
          else{const g=ctx.createRadialGradient(0,0,0,0,0,size);g.addColorStop(0,p.color);g.addColorStop(1,p.color+'00');ctx.fillStyle=g;ctx.fillRect(-size,-size,size*2,size*2)}
        }else if(config.type==='sakura'){
          ctx.scale(.55+.45*Math.abs(Math.sin(sec*2+p.phase)),1);ctx.beginPath();ctx.moveTo(0,size*.9);ctx.bezierCurveTo(-size,-size*.3,-size*.7,-size,0,-size*.57);ctx.bezierCurveTo(size*.7,-size,size,-size*.3,0,size*.9);ctx.fill();ctx.strokeStyle='#ffedf7';ctx.lineWidth=.6;ctx.stroke()
        }else if(config.type==='autumn'){
          ctx.beginPath();ctx.moveTo(0,-size*1.35);for(let j=1;j<=10;j++){let a=j*Math.PI/6-Math.PI/2,r=j%2?size*.52:size;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}ctx.closePath();ctx.fill();ctx.strokeStyle='#8c452c';ctx.globalAlpha*=.6;ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(0,size*1.2);ctx.stroke()
        }else if(config.type==='japan'){
          if(z>.88){ctx.rotate(-p.a-sec*p.spin);ctx.fillStyle='#be2536';ctx.beginPath();ctx.ellipse(0,0,size*.85,size*1.13,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffda91';ctx.lineWidth=1;for(let j=-2;j<=2;j++){ctx.beginPath();ctx.ellipse(0,0,size*.85*(1-Math.abs(j)*.25),size*1.13,0,-Math.PI/2,Math.PI/2);ctx.stroke()}ctx.fillStyle='#b48a3a';ctx.fillRect(-size*.45,-size*1.2,size*.9,2);ctx.fillRect(-size*.45,size*1.05,size*.9,2)}
          else{ctx.fillRect(-size*.4,-size*.2,size*.8,size*.4)}
        }else{
          if(z>.84){ctx.beginPath();ctx.ellipse(0,0,size*.74,size*1.07,0,0,Math.PI*2);ctx.fill();ctx.save();ctx.clip();ctx.strokeStyle='#fff9e9';ctx.lineWidth=2;for(let j=-1;j<2;j++){ctx.beginPath();ctx.moveTo(-size,j*size*.45);ctx.lineTo(size,j*size*.45);ctx.stroke()}ctx.restore()}
          else{for(let j=0;j<5;j++){const a=j*6.28/5;ctx.beginPath();ctx.ellipse(Math.cos(a)*size*.38,Math.sin(a)*size*.38,size*.4,size*.25,a,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#fff1a0';ctx.beginPath();ctx.arc(0,0,size*.2,0,6.28);ctx.fill()}
        }ctx.restore()
      }
      localStart=performance.now();
      function frame(now){if(!layer)return;const sec=(now-localStart)/1000;if(sec>=10){stop();return}
        veil.style.opacity=String(sec>=5?0:.66*smooth(sec/.28)*(1-smooth((sec-.28)/4.72)));
        const alpha=sec<2||sec>=5?0:smooth((sec-2)/.4)*(1-smooth((sec-4.15)/.85));
        title.hidden=alpha===0;title.style.opacity=String(alpha);ctx.clearRect(0,0,w,h);
        for(const p of particles)paint(p,sec);raf=requestAnimationFrame(frame)
      }raf=requestAnimationFrame(frame);
    }
    function onMedia(){play.hidden=media.matches;if(media.matches){pending=false;stop()}}
    function key(e){if(e.key==='Escape')stop()}
    function visibility(){if(document.hidden)stop();else if(config.autoplay&&pending)start()}
    media.addEventListener('change',onMedia);document.addEventListener('keydown',key);document.addEventListener('visibilitychange',visibility);addEventListener('pagehide',stop);
    play.hidden=media.matches;if(config.autoplay&&!media.matches)start();
    return ()=>{stop();media.removeEventListener('change',onMedia);document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',visibility);removeEventListener('pagehide',stop);play.remove()}
  }
  // Coordinates are editorial schematics, not navigation data.
  function cityMap(root,config,lang){
    const t=C[lang],canvas=el('canvas','jcx-map-art'),map=el('div','jcx-map'),detail=el('div','jcx-detail');canvas.width=700;canvas.height=600;canvas.setAttribute('aria-hidden','true');map.append(canvas);
    const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#e7eee6';ctx.fillRect(0,0,700,600);ctx.fillStyle='#c1d9bf';ctx.strokeStyle='#6c9079';ctx.lineWidth=4;ctx.beginPath();[[.40,.06],[.55,.09],[.57,.18],[.75,.19],[.87,.31],[.82,.48],[.70,.57],[.77,.75],[.69,.91],[.42,.97],[.35,.86],[.17,.82],[.14,.67],[.08,.56],[.19,.41],[.18,.25],[.35,.21]].forEach(([x,y],i)=>i?ctx.lineTo(x*700,y*600):ctx.moveTo(x*700,y*600));ctx.closePath();ctx.fill();ctx.stroke()}
    const buttons=[];
    // Small original architectural silhouettes. The map stays schematic, while
    // the selected destination reveals a separate, readable landmark portrait.
    function landmark(city){
      const art=el('canvas','jcx-landmark');art.width=560;art.height=190;art.setAttribute('aria-hidden','true');const x=art.getContext('2d');if(!x)return art;
      const sky=x.createLinearGradient(0,0,0,190);sky.addColorStop(0,'#d9ecee');sky.addColorStop(1,'#faf0cf');x.fillStyle=sky;x.fillRect(0,0,560,190);
      x.fillStyle='#b8cdbb';x.beginPath();x.ellipse(280,158,240,24,0,0,6.28);x.fill();
      function block(a,b,w,h,c){x.fillStyle=c;x.fillRect(a,b,w,h);x.fillStyle='#73868a';x.beginPath();x.moveTo(a+w,b);x.lineTo(a+w+17,b-10);x.lineTo(a+w+17,b+h-10);x.lineTo(a+w,b+h);x.fill();x.fillStyle='#f9edcf';x.beginPath();x.moveTo(a,b);x.lineTo(a+17,b-10);x.lineTo(a+w+17,b-10);x.lineTo(a+w,b);x.fill()}
      function peak(a,b,w,h){x.fillStyle='#53686d';x.beginPath();x.moveTo(a,b);x.lineTo(a+w/2,b-h);x.lineTo(a+w,b);x.closePath();x.fill()}
      if(city.landmark==='cathedral'){block(207,89,145,67,'#b8a99a');for(const a of [200,329]){block(a,54,30,102,'#aba59c');peak(a,54,30,42)}}
      else if(city.landmark==='tower'){block(272,43,14,114,'#a4a8a2');x.fillStyle='#657f87';x.beginPath();x.ellipse(279,64,36,13,0,0,6.28);x.fill();x.fillStyle='#e2d2b2';x.fillRect(276,14,5,39)}
      else if(city.landmark==='gate'){block(172,67,211,89,'#bba58c');x.fillStyle='#f3dfb6';for(let i=0;i<6;i++)x.fillRect(185+i*33,78,13,72);block(163,52,229,20,'#bba58c')}
      else if(city.landmark==='harbor'){block(196,88,172,68,'#b88c69');x.fillStyle='#9fbfc1';x.beginPath();x.moveTo(196,88);for(let i=0;i<9;i++)x.lineTo(196+i*21,46+18*Math.sin(i));x.lineTo(384,88);x.fill()}
      else{block(213,86,134,70,'#c7af91');for(const a of [220,311]){block(a,48,29,108,'#bc9c87');x.fillStyle='#66816e';x.beginPath();x.ellipse(a+14,43,18,14,0,0,6.28);x.fill()}}
      return art;
    }
    const choose=(city,b)=>{buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));detail.replaceChildren(landmark(city),el('h3','',pick(city.name,lang)),el('p','',pick(city.description,lang)),link(t.open,pick(city.url,lang)))};
    for(const city of config.cities){const b=btn(pick(city.name,lang),()=>choose(city,b));b.classList.add('jcx-city');b.style.left=clamp(city.x,12,88)+'%';b.style.top=clamp(city.y,10,90)+'%';b.setAttribute('aria-pressed','false');map.append(b);buttons.push(b)}
    root.append(map,detail,el('small','jcx-note',t.schematic));if(buttons.length)choose(config.cities[0],buttons[0]);return ()=>{map.remove();detail.remove()}
  }
  function picture(data,lang){const box=el('div','jcx-picture');if(data?.src&&safeURL(data.src)){const img=el('img');img.src=safeURL(data.src);img.alt=pick(data.alt,lang);img.loading='lazy';box.append(img)}else{const c=el('canvas');c.width=760;c.height=380;c.setAttribute('aria-hidden','true');box.append(c);const x=c.getContext('2d');if(x)illustration(x,c.width,c.height,data?.kind||'rhine')}return box}
  function illustration(x,w,h,kind){
    const old=kind==='before',berlin=old||kind==='after';let g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,old?'#82878a':'#a0c9d9');g.addColorStop(1,old?'#dadbd6':'#f3d9a1');x.fillStyle=g;x.fillRect(0,0,w,h);
    if(berlin){x.fillStyle=old?'#666':'#937856';x.fillRect(0,h*.74,w,h*.26);x.fillStyle=old?'#9c9b95':'#d7c19a';x.fillRect(w*.23,h*.25,w*.54,h*.43);x.fillRect(w*.19,h*.22,w*.62,h*.055);x.fillRect(w*.19,h*.68,w*.62,h*.045);for(let i=0;i<6;i++){x.fillStyle=old?'#c6c6bd':'#f2dfb6';x.fillRect(w*(.25+i*.098),h*.29,w*.035,h*.39)}if(old){x.fillStyle='#c0c2be';x.fillRect(0,h*.58,w,h*.30);x.strokeStyle='#7d807c';for(let i=1;i<12;i++){x.beginPath();x.moveTo(i*w/12,h*.58);x.lineTo(i*w/12,h*.88);x.stroke()}}}
    else{for(let j=0;j<3;j++){x.fillStyle=['#7b9b8c','#547d69','#355b48'][j];x.beginPath();x.moveTo(0,h*(.50+j*.12));for(let i=0;i<=12;i++)x.lineTo(w*i/12,h*(.38+j*.13+.11*Math.sin(i*1.6+j)));x.lineTo(w,h);x.lineTo(0,h);x.fill()}x.fillStyle='#7cb5c6';x.beginPath();x.moveTo(w*.55,h*.50);x.bezierCurveTo(w*.13,h*.81,w*.92,h*.77,w*.79,h);x.lineTo(w*.30,h);x.bezierCurveTo(w*.88,h*.79,w*.05,h*.8,w*.50,h*.50);x.fill();x.fillStyle='#bd9d78';x.fillRect(w*.21,h*.38,w*.12,h*.18);x.fillRect(w*.23,h*.30,w*.035,h*.15);x.fillRect(w*.30,h*.32,w*.028,h*.14);x.fillStyle='#4b4d48';for(const a of [.23,.30]){x.beginPath();x.moveTo(w*(a-.01),h*.32);x.lineTo(w*(a+.017),h*.25);x.lineTo(w*(a+.045),h*.32);x.fill()}}
  }
  function history(root,config,lang){
    const t=C[lang],stage=el('div','jcx-compare'),a=picture(config.before,lang),b=picture(config.after,lang);b.classList.add('jcx-after');stage.append(a,b);
    const label=el('label','jcx-range-label',t.before+' ↔ '+t.after),range=el('input');range.type='range';range.min='0';range.max='100';range.value='50';label.append(range);const value=el('output','jcx-value','50%');label.append(value);
    function update(){b.style.clipPath='inset(0 0 0 '+range.value+'%)';value.textContent=range.value+'%'}
    range.addEventListener('input',update);update();root.append(stage,label,el('p','jcx-note',pick(config.caption,lang)));return ()=>{stage.remove();label.remove()}
  }
  function cinema(root,config,lang){
    const stage=picture(config.image,lang);stage.classList.add('jcx-cinema');const caption=el('p','jcx-note',pick(config.caption,lang));root.append(stage,caption);
    const media=motion();let raf=0;const img=stage.firstElementChild;
    const update=()=>{raf=0;if(media.matches){img.style.transform='none';return}const r=stage.getBoundingClientRect();const progress=clamp((innerHeight-r.top)/(innerHeight+r.height));img.style.transform='scale('+ (1.04+progress*.10)+') translateY('+ ((progress-.5)*4)+'%)'};
    const scroll=()=>{if(!raf)raf=requestAnimationFrame(update)};addEventListener('scroll',scroll,{passive:true});addEventListener('resize',scroll,{passive:true});media.addEventListener('change',scroll);update();
    return ()=>{cancelAnimationFrame(raf);removeEventListener('scroll',scroll);removeEventListener('resize',scroll);media.removeEventListener('change',scroll);stage.remove();caption.remove()}
  }
  function route(root,config,lang){
    const t=C[lang],media=motion(),stage=el('div','jcx-route'),track=el('div','jcx-track'),train=el('span','jcx-train','ICE'),names=el('div','jcx-stations'),info=el('div','jcx-detail'),controls=el('div','jcx-controls');train.setAttribute('aria-hidden','true');stage.append(track,train,names);
    let at=0,raf=0,playing=false,progress=0,started=0;const stops=config.stops;
    function draw(){train.style.left=(5+progress*90)+'%';info.replaceChildren(el('h3','',pick(stops[at].name,lang)),el('p','',pick(stops[at].description,lang)),link(t.open,pick(stops[at].url,lang)));Array.from(names.children).forEach((n,i)=>n.setAttribute('aria-pressed',String(i===at)))}
    function pause(){playing=false;cancelAnimationFrame(raf);play.textContent=t.play}
    function go(i){pause();at=clamp(i,0,stops.length-1);progress=at/(stops.length-1);draw()}
    const play=btn(t.play,()=>{if(playing){pause();return}if(media.matches){go((at+1)%stops.length);return}if(progress>=1)go(0);started=performance.now()-progress*6500;playing=true;play.textContent=t.pause;function tick(now){if(!playing)return;progress=clamp((now-started)/6500);train.style.left=(5+progress*90)+'%';const next=Math.min(stops.length-1,Math.floor(progress*(stops.length-1)+.0001));if(next!==at){at=next;draw()}if(progress>=1)pause();else raf=requestAnimationFrame(tick)}raf=requestAnimationFrame(tick)});
    stops.forEach((s,i)=>names.append(btn(pick(s.name,lang),()=>go(i))));controls.append(btn(t.prev,()=>go(at-1)),play,btn(t.next,()=>go(at+1)));root.append(stage,info,controls,el('small','jcx-note',t.schematic));draw();const stopMotion=()=>{if(media.matches)pause()};media.addEventListener('change',stopMotion);addEventListener('pagehide',pause);return ()=>{pause();media.removeEventListener('change',stopMotion);removeEventListener('pagehide',pause);stage.remove();info.remove();controls.remove()}
  }
  const states=[['BW','Baden-Württemberg'],['BY','Bayern'],['BE','Berlin'],['BB','Brandenburg'],['HB','Bremen'],['HH','Hamburg'],['HE','Hessen'],['MV','Mecklenburg-Vorpommern'],['NI','Niedersachsen'],['NW','Nordrhein-Westfalen'],['RP','Rheinland-Pfalz'],['SL','Saarland'],['SN','Sachsen'],['ST','Sachsen-Anhalt'],['SH','Schleswig-Holstein'],['TH','Thüringen']];
  function passport(root,config,lang){
    const t=C[lang],key='jconnect.experience.passport.v1'+(config.demo?'.demo':''),grid=el('div','jcx-passport'),status=el('p','jcx-note'),controls=el('div','jcx-controls');status.setAttribute('role','status');
    let collected=new Set(),persisted=true;try{const value=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(value))collected=new Set(value.filter(id=>states.some(s=>s[0]===id)))}catch{persisted=false}
    const save=()=>{try{localStorage.setItem(key,JSON.stringify([...collected]));persisted=true}catch{persisted=false}};
    const allowed=config.demo?states.map(s=>s[0]):[config.state].filter(id=>states.some(s=>s[0]===id));
    function paint(){grid.replaceChildren();for(const [id,name] of states){const b=btn(id+' · '+name,()=>{collected.add(id);save();paint()});b.classList.add('jcx-stamp');b.setAttribute('aria-pressed',String(collected.has(id)));b.disabled=!allowed.includes(id)||collected.has(id);grid.append(b)}status.textContent=collected.size+'/16 · '+(persisted?t.saved:t.memory)}
    controls.append(btn(t.clear,()=>{if(confirm(t.confirm)){collected.clear();save();paint()}}));root.append(el('p','jcx-note',t.discovery),status,grid,controls);paint();return ()=>{grid.remove();status.remove();controls.remove()}
  }
  const mounts={map:cityMap,history,cinema,route,passport};
  const mounted=new WeakMap();
  function mount(root,config){if(!(root instanceof HTMLElement)||!config||(!seasons[config.type]&&!mounts[config.type]))throw Error('Unknown experience');if(mounted.has(root))return mounted.get(root);const lang=(config.lang||document.documentElement.lang).startsWith('ja')?'ja':'en';root.classList.add('jcx');const dispose=seasons[config.type]?season(root,config,lang):mounts[config.type](root,config,lang);const destroy=()=>{dispose();mounted.delete(root);root.replaceChildren();root.classList.remove('jcx')};mounted.set(root,destroy);return destroy}
  window.JConnectExperience=Object.freeze({mount,stop:()=>active?.(),types:Object.freeze([...Object.keys(seasons),...Object.keys(mounts)])});
})();
