import { open } from './session.mjs';
const b = await open(390,844,true);
await b.ev(`document.querySelector('[aria-label="Open card audio controls"]').click()`); await b.sleep(2000);
await b.shot('m6-card-audio-controls');
await b.ev(`document.querySelectorAll('*').forEach(e=>{if(e.scrollHeight>e.clientHeight+50&&/auto|scroll/.test(getComputedStyle(e).overflowY))e.scrollTop=900})`); await b.sleep(500);
await b.shot('m6b-card-audio-controls-scrolled');
console.log((await b.text()).slice(0,900));
b.close();
