import { open } from './session.mjs';
import fs from 'node:fs';
const [,, tag, w, h, mob] = process.argv;
const b = await open(+w,+h,mob==='1');
const log=[]; const steps=(process.argv[6]||'').split('|');
for (const [i,s] of steps.entries()) {
  const [kind,arg]=s.split('=');
  if(kind==='click'){ const r=await b.clickText(arg); log.push('CLICK '+arg+' -> '+r); await b.sleep(1500);}
  if(kind==='shot'){ await b.shot(tag+'-'+arg); log.push('SHOT '+arg);}
  if(kind==='text'){ log.push('TEXT['+arg+']\n'+(await b.text()).replace(/\n+/g,' / ').slice(0,3500)); }
  if(kind==='btn'){ log.push('BTNS '+(await b.buttons()).join(' | ')); }
  if(kind==='eval'){ log.push('EVAL '+await b.ev(arg)); }
  if(kind==='scroll'){ await b.ev(`document.querySelectorAll('*').forEach(e=>{if(e.scrollHeight>e.clientHeight+50&&getComputedStyle(e).overflowY.match(/auto|scroll/))e.scrollTop=${arg}})`); await b.sleep(500);}
  if(kind==='wait'){ await b.sleep(+arg);}
}
fs.writeFileSync('docs/milestones/book/F6/agent-gpt-ux/evidence/'+tag+'.log.txt',log.join('\n'));
console.log(log.join('\n')); b.close();
