const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync('ios/App/App/MobileAssets/mobile-layout.js','utf8');
assert.equal(script,fs.readFileSync('android/app/src/main/assets/mobile-layout.js','utf8'));
let button, notice, tick, now = 10000;
const document = Object.assign(new EventTarget(), {
  documentElement:{lang:'en'}, head:{appendChild(){}}, getElementById(){},
  querySelector(selector){if(selector.includes('login-button')) return button},
  createElement(){return {setAttribute(){},remove(){notice=null}}}
});
vm.runInNewContext(script,{document,Date: {now:()=>now,parse:Date.parse},
  setInterval(fn){tick=fn},clearInterval(){tick=null}});
function send(status,headers={}) {
  const e = new Event('inertia:httpException',{cancelable:true});
  e.detail = {response:{status,headers}};
  return document.dispatchEvent(e);
}
assert.ok(send(429));
const form = Object.assign(new EventTarget(),{isConnected:true,before(p){notice=p},classList:{add(){},remove(){}}});
button={form,textContent:'Sign in'};
assert.ok(send(422));
assert.equal(send(429,{'retry-after':'30'}),false);
assert.match(notice.textContent,/30s/);
assert.equal(form.dispatchEvent(new Event('submit',{cancelable:true})),false);
now+=30000;
tick();
assert.equal(notice,null);
document.documentElement.lang='my';
assert.equal(send(429),false);
assert.match(notice.textContent,/ခဏ/);
assert.ok(form.dispatchEvent(new Event('submit',{cancelable:true})));
