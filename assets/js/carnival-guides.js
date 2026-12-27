// Maps are served locally. Distances, labels and chevrons are in screen pixels.
(() => {
  const panel = document.querySelector('.ks-panel');
  if (!panel) return;
  const en = document.documentElement.lang === 'en';
  // Switch the decoration around the same maps. Keep the viewport, pins and paths.
  const modes = document.createElement('div');
  modes.className = 'ks-modes';
  modes.setAttribute('role','group');
  modes.setAttribute('aria-label', en ? 'Map style' : '地図の表示切り替え');
  const note = document.createElement('small');
  note.className = 'ks-illustration-credit';
  note.textContent = en
    ? 'The frame is an AI illustration. Both views use the same map and locations.'
    : '周囲の飾りはAIで作成したイラストです。地図と地点の位置は通常表示と同じです。';
  note.hidden = true;
  const regional = panel.querySelector('[data-sheet="nrw"]');
  const standard = regional ? (en ? 'City map' : '7都市の地図') : (en ? 'Route map' : 'ルート地図');
  let themeSheet, requested = 0;
  function showMode(index) {
    panel.classList.toggle('ks-festival',index===1);
    note.hidden = index===0;
    for (const [i,b] of [...modes.children].entries()) b.setAttribute('aria-pressed',String(i===index));
  }
  function choose(index) {
    requested = index;
    if (!index || themeSheet?.sheet) return showMode(index);
    if (themeSheet) return;
    modes.setAttribute('aria-busy','true');
    themeSheet = document.createElement('link');
    themeSheet.rel = 'stylesheet';
    themeSheet.href = '/assets/css/carnival-festival.css?v=20261227';
    themeSheet.onload = () => {
      modes.removeAttribute('aria-busy');
      showMode(requested);
    };
    themeSheet.onerror = () => {
      modes.removeAttribute('aria-busy');
      themeSheet.remove();
      themeSheet = undefined;
      showMode(0);
    };
    document.head.append(themeSheet);
  }
  [standard, en ? 'Illustrated map' : 'イラスト地図'].forEach((label,i)=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-pressed',String(i===0));
    button.addEventListener('click',()=>choose(i));
    modes.append(button);
  });
  panel.prepend(modes);
  panel.append(note);
  const ns = 'http://www.w3.org/2000/svg';
  function draw(parent, tag, attrs, value) {
    const node = document.createElementNS(ns,tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    if (value !== undefined) node.textContent = value;
    parent.append(node);
    return node;
  }
  const clamp = (x,lo,hi) => Math.min(hi, Math.max(x,lo));
  const measure = document.createElement('canvas').getContext('2d');
  for (const map of panel.querySelectorAll('.ks-map')) {
    const svg = map.querySelector('svg');
    const {width: W, height: H} = svg.viewBox.baseVal;
    const tools = map.querySelector('.ks-tools');
    const marks = svg.querySelector('.ks-marks');
    const leaders = draw(svg,'g',{'pointer-events':'none'});
    marks.before(leaders);
    const paths = [...svg.querySelectorAll('.ks-line')];
    const pins = [...svg.querySelectorAll('a')];
    const minus = tools.querySelector('.ks-minus');
    const plus = tools.querySelector('.ks-plus');
    let zoom = 1, cx = W/2, cy = H/2, drag, frame;
    tools.hidden = false;
    const anchors = pins.map((pin,i)=>({
      pin, x:+pin.dataset.x, y:+pin.dataset.y, name:pin.dataset.name,
      number:pin.getAttribute('href').slice(4)
    }));
    const traces = paths.map(p=>{
      const length = p.getTotalLength(), samples=[];
      for(let d=0; d<length; d+=8) samples.push(p.getPointAtLength(d));
      return {p,length,samples};
    });
    function repaint() {
      const w = svg.clientWidth, h = svg.clientHeight;
      if (!w || !h) return;
      const scale = w*zoom/W;
      const x0 = cx-W/(2*zoom), y0 = cy-H/(2*zoom);
      const screen = p=>[(p.x-x0)*scale, (p.y-y0)*scale];
      const world = (x,y)=>'translate('+(x0+x/scale)+' '+(y0+y/scale)+') scale('+1/scale+')';
      svg.setAttribute('viewBox',[x0,y0,W/zoom,H/zoom].join(' '));
      plus.disabled = zoom >= 4;
      minus.disabled = zoom <= 1;
      map.classList.toggle('ks-zoomed',zoom>1);
      marks.replaceChildren();
      leaders.replaceChildren();
      const compact = w < 475;
      const radius = compact ? 12 : 14;
      const font = compact ? 11 : 13;
      const pts = anchors.map(screen);
      const occupied = [[w-tools.offsetWidth-16,0,w,tools.offsetHeight+16]];
      const dots = traces.flatMap(t=>t.samples.map(screen));
      function inBox([l,t,r,b],[x,y],pad=0) {return x>=l-pad && x<=r+pad && y>=t-pad && y<=b+pad;}
      function place(x,y,width,height,offsets) {
        let best, cost = Infinity;
        for(const [dx,dy] of offsets) {
          const left=clamp(x+dx,4,w-width-4), top=clamp(y+dy,4,h-height-4);
          const box=[left,top,left+width,top+height];
          let score=Math.abs(dx+width/2)+Math.abs(dy+height/2);
          for (const [l,t,r,b] of occupied) {
            if (l<box[2]+3 && r>left-3 && t<box[3]+3 && b>top-3) score+=20000;
            const tx=clamp(x,box[0]+5,box[2]-5), ty=clamp(y,box[1]+5,box[3]-5);
            for (const step of [.25,.5,.75]) if (inBox([l,t,r,b],[x+(tx-x)*step,y+(ty-y)*step],1)) score+=900;
          }
          for(const pt of pts) if(inBox(box,pt,4)) score+=200;
          for(const pt of dots) if(inBox(box,pt,3)) score+=26;
          if(score<cost){best=box;cost=score;}
        }
        occupied.push(best);
        return best;
      }
      function leader(parent,x,y,box,color) {
        const [l,t,r,b]=box;
        const u=clamp(x,l+5,r-5), v=clamp(y,t+5,b-5);
        if(Math.hypot(u-x,v-y)<8) return;
        for(const [stroke,size] of [['white',4],[color,1.8]])
          draw(parent,'line',{x1:0,y1:0,x2:u-x,y2:v-y,stroke,'stroke-width':size});
        draw(parent,'circle',{r:3.5,stroke:'white','stroke-width':1.4,fill:color});
      }
      const offsets=(width,height,distances)=>distances.flatMap(gap=>[
        [gap,-height/2],[-width-gap,-height/2],[-width/2,-height-gap],[-width/2,gap],
        [gap,-height-gap],[-width-gap,-height-gap],[gap,gap],[-width-gap,gap]
      ]);
      for (const {p,length} of traces) {
        const step=compact?48:68;
        for(let distance=step*.6; distance<length*scale-12; distance+=step) {
          const pos = n=>screen(p.getPointAtLength((distance+n)/scale));
          const [x,y]=pos(0),[a,b]=pos(-7),[c,d]=pos(7);
          if(Math.hypot(c-a,d-b)<11) continue;
          const angle=Math.atan2(d-b,c-a)*180/Math.PI;
          draw(marks,'path',{d:'M-6 -7 L8 0 L-6 7 L-3 0Z',fill:'#fff',
            stroke:p.classList.contains('ks-branch')?'#5c2e90':'#b30632','stroke-width':1.8,
            transform:world(x,y)+' rotate('+angle+')'});
        }
      }
      if (traces.length) {
        const {p,length} = traces[0];
        for (const start of [true,false]) {
          const [x,y]=screen(p.getPointAtLength(start?0:length));
          if (x<0 || y<0 || x>w || y>h) continue;
          const value=start?(en?'START':'出発'):(en?'END':'解散');
          const color=start?'#006548':'#941137';
          const width=en && start?56:44, height=22;
          const box=place(x,y,width,height,offsets(width,height,[10,32,55]));
          const g=draw(marks,'g',{transform:world(x,y)});
          leader(g,x,y,box,color);
          draw(g,'rect',{x:box[0]-x,y:box[1]-y,width,height,rx:5,fill:color,stroke:'#fff','stroke-width':2});
          draw(g,'text',{x:box[0]-x+width/2,y:box[1]-y+15,'text-anchor':'middle',fill:'white','font-size':12},value);
        }
      }
      measure.font='bold '+font+'px Arial';
      anchors.forEach(({pin,name,number},i)=>{
        const [x,y]=pts[i];
        pin.setAttribute('transform',world(x,y));
        pin.replaceChildren();
        const off=x<-2 || x>w+2 || y<-2 || y>h+2;
        if(off) {
          draw(pin,'circle',{r:radius,fill:'#132f51'});
          return;
        }
        const label=!compact || map.dataset.sheet==='nrw' || zoom>1.3;
        const width=radius*2+(label?Math.ceil(measure.measureText(name).width)+10:0);
        const box=place(x,y,width,radius*2,offsets(width,radius*2,[6,24,44,68]));
        const [l,t]=box;
        leader(draw(leaders,'g',{transform:world(x,y)}),x,y,box,'#133259');
        const g=draw(pin,'g',{transform:'translate('+(l-x)+' '+(t-y)+')'});
        draw(g,'rect',{x:-1,y:-1,width:width+2,height:radius*2+2,rx:radius+1,fill:'white',stroke:'#16395e','stroke-width':1.5});
        draw(g,'circle',{cx:radius,cy:radius,r:radius,fill:'#122f54'});
        draw(g,'text',{x:radius,y:radius+5,'text-anchor':'middle','font-size':14,fill:'white'},number);
        if(label)draw(g,'text',{x:radius*2+4,y:radius+font*.35,'font-size':font,fill:'#112e52'},name);
      });
    }
    function view(z,x=cx,y=cy){
      zoom=clamp(z,1,4);
      cx=clamp(x,W/(2*zoom),W-W/(2*zoom));
      cy=clamp(y,H/(2*zoom),H-H/(2*zoom));
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(repaint);
    }
    plus.addEventListener('click',()=>view(zoom*1.6));
    minus.addEventListener('click',()=>view(zoom/1.6));
    tools.querySelector('.ks-home').addEventListener('click',()=>view(1));
    svg.addEventListener('keydown',e=>{
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if (!delta || zoom===1) return;
      e.preventDefault();
      view(zoom,cx+delta[0]*W/zoom/6,cy+delta[1]*H/zoom/6);
    });
    svg.addEventListener('pointerdown',e=>{
      if(zoom===1 || e.target.closest('a') || e.button!==0) return;
      svg.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,cx,cy,id:e.pointerId};
    });
    svg.addEventListener('pointermove',e=>{
      if (drag?.id!==e.pointerId) return;
      const f=W/(zoom*svg.clientWidth);
      view(zoom,drag.cx+(drag.x-e.clientX)*f,drag.cy+(drag.y-e.clientY)*f);
    });
    svg.addEventListener('lostpointercapture',()=>{drag=undefined;});
    new ResizeObserver(()=>view(zoom)).observe(svg);
    repaint();
  }
  const grid = panel.nextElementSibling;
  if (grid?.classList.contains('ks-cities')) {
    const english = document.documentElement.lang === 'en';
    const choices = [
      ['全都市','All cities',[]],
      ['1月30日（土）','Sat 30 Jan',[1]],
      ['1月31日（日）','Sun 31 Jan',[6]],
      ['2月4日（木）','Thu 4 Feb',[1,2,3,4,6,7]],
      ['2月5日（金）','Fri 5 Feb',[4,6]],
      ['2月6日（土）','Sat 6 Feb',[1,2,6]],
      ['2月7日（日）','Sun 7 Feb',[1,2,3,4,6]],
      ['2月8日（月）','Mon 8 Feb',[1,2,3,4,5,6,7]],
      ['2月9日（火）','Tue 9 Feb',[1,2,7]]
    ];
    const controls = document.createElement('div');
    controls.className = 'ks-filter';
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label',english ? 'Filter featured events by day' : '日付で主な行事を絞り込む');
    const count = document.createElement('span');
    count.setAttribute('role','status');
    function filter(index) {
      const [, , ids] = choices[index];
      Array.from(grid.children).forEach((el,k)=>{el.hidden = ids.length > 0 && !ids.includes(k+1);});
      controls.querySelectorAll('button').forEach((el,k)=>el.setAttribute('aria-pressed',String(k===index)));
      const n = ids.length || grid.children.length;
      count.textContent = english ? n + (n===1?' city':' cities') : n + '都市';
    }
    choices.forEach(([ja,en],k)=>{
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = english ? en : ja;
      button.addEventListener('click',()=>filter(k));
      controls.append(button);
    });
    controls.append(count);
    grid.before(controls);
    filter(0);
    panel.querySelectorAll('a[href^="#ks-"]').forEach(pin=>pin.addEventListener('click',()=>filter(0)));
    window.addEventListener('hashchange',()=>{if (location.hash.startsWith('#ks-')) filter(0);});
  }
})();
