import { open } from './session.mjs';
const b = await open(1440,900,false);
const click=(label,idx)=>b.ev(`(()=>{const x=[...document.querySelectorAll('button')].filter(e=>e.innerText.trim()===${JSON.stringify(label)}&&e.offsetParent);x[${idx}].click();return x.length})()`);
console.log(await click('Audio',1)); await b.sleep(1500); await b.shot('d9-conv-card-audio');
console.log((await b.text()).slice(-1800));
await b.ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await b.sleep(500);
b.close();
