const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
const script=fs.readFileSync('assets/js/jconnect-experience.js','utf8');
for(const lang of ['ja','en'])for(const width of [360,768,1440])for(const type of ['snow','sakura','japan','easter','autumn']){
 let time=0,raf,layer,draws=0;
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),clearRect(){draws=0},fill(){draws++},stroke(){draws++},fillRect(){draws++}}, {get:(o,k)=>k in o?o[k]:()=>{}});
 class E{constructor(){this.children=[];this.style={};this.dataset={};this.className='';this.hidden=false;this.classList={add(){},remove(){}}}append(...e){this.children.push(...e);for(const n of e)if(n.className==='jcx-layer')layer=n}remove(){if(this===layer)layer=null}setAttribute(){}addEventListener(){}removeEventListener(){}focus(){}getContext(){return ctx}replaceChildren(){this.children=[]}}
 const document={documentElement:{lang},createElement:()=>new E(),body:new E(),hidden:false,addEventListener(){},removeEventListener(){}};
 const m={matches:false,addEventListener(){},removeEventListener(){}},window={};
 vm.runInNewContext(script,{document,window,HTMLElement:E,matchMedia:()=>m,innerWidth:width,innerHeight:800,devicePixelRatio:1,performance:{now:()=>time},requestAnimationFrame:f=>(raf=f,1),cancelAnimationFrame(){},addEventListener(){},removeEventListener(){},Math});
 const root=new E();window.JConnectExperience.mount(root,{type,lang,autoplay:true});assert(layer);
 for(const sec of [1.9,3.5,5.1,8.3,10.1]){time=sec*1000;raf(time);if(sec>=10){assert.equal(layer,null);continue}const [veil,canvas,title]=layer.children;assert.equal(title.hidden,sec<2||sec>=5);assert(draws>0);if(sec>=5)assert.equal(veil.style.opacity,'0')}
}
console.log('PASS: 30 seasonal timing contracts (5 × JA/EN × 3 widths).');
