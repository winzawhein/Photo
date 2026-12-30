const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code = fs.readFileSync(__dirname+'/../ios/App/App/MobileAssets/photo-zoom.js','utf8');
assert.equal(code,fs.readFileSync(__dirname+'/../android/app/src/main/assets/photo-zoom.js','utf8'));
const handlers = {}, events = {}, timers = new Map();
const controls = [{style:{}},{style:{}}];
const frame = {querySelectorAll:()=>controls, addEventListener(type,fn){events[type]=fn}};
const run = ms => {for(const [fn,delay] of [...timers]) if(delay===ms){timers.delete(fn);fn()}};

const img = {style:{},naturalWidth:600,naturalHeight:400};
let current = img, change;
const stage = {closest:()=>frame,style:{}, clientWidth:300,clientHeight:200,
  getBoundingClientRect:()=>({left:0,top:0,width:300,height:200}),
  querySelector(selector){assert.ok(selector.includes('aria-hidden'));return current},
  addEventListener(type,fn){handlers[type]=fn},setPointerCapture(){}};
vm.runInNewContext(code,{window:{matchMedia:()=>({matches:false})},setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)},document:{documentElement:{},querySelectorAll(selector){
  assert.equal(selector,'.photo-full-view .photo-full-stage');return [stage];
}},MutationObserver:class{constructor(fn){this.fn=fn} observe(el){if(el===stage)change=this.fn}},
ResizeObserver:class{observe(){}}});
let time=0;
function fire(type,id,x,y=100){
  let stopped=false;
  const e={target:{closest:()=>null},type:'pointer'+type,pointerId:id,pointerType:'touch',clientX:x,clientY:y,
    timeStamp:time+=30,stopPropagation(){stopped=true}};
  events[e.type]?.(e);
  handlers[e.type](e);
  return stopped;
}
const check = opacity => controls.forEach(c=>assert.equal(c.style.opacity,opacity));
check('1');run(3000);check('0');
function singleTap(){fire('down',1,150);fire('up',1,150);run(320);time+=350;}
singleTap();check('1');singleTap();check('0');singleTap();check('1');
fire('down',1,80);assert.equal(fire('move',1,160),false);fire('up',1,160);
run(320);check('1');
function doubleTap(){for(let i=0;i<2;i++){fire('down',1,150);fire('up',1,150)}}
doubleTap();assert.match(img.style.transform,/scale\(2.5\)/);
assert.ok(fire('down',1,150));assert.ok(fire('move',1,180,120));fire('up',1,180,120);
assert.match(img.style.transform,/translate\(30px,20px\)/);
doubleTap();assert.equal(img.style.transform,'');
fire('down',1,100);fire('down',2,200);assert.ok(fire('move',2,300));
assert.match(img.style.transform,/scale\(2\)/);
fire('move',2,800);assert.match(img.style.transform,/scale\(5\)/);
fire('up',2,800);fire('up',1,100);
current=null;change();assert.equal(img.style.transform,'');
