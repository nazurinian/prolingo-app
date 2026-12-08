import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export async function launch(viewport, outDir) {
  const profile = path.join(os.tmpdir(), 'f6ux-profile-'+viewport.w); await fs.mkdir(profile,{recursive:true}); await fs.rm(path.join(profile,'DevToolsActivePort'),{force:true});
  const proc = spawn(EDGE, ['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], { stdio: 'ignore' });
  let port; for (let i=0;i<60&&!port;i++){ await new Promise(r=>setTimeout(r,250)); try { port=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]; } catch {} }
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const ws = new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise(r=>ws.onopen=r);
  let id=0; const pend=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
  const send=(method,params={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:viewport.w,height:viewport.h,deviceScaleFactor:1,mobile:!!viewport.mobile});
  const ev = async (expr)=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true}); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result.result.value;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'}); await fs.writeFile(path.join(outDir,name+'.png'),Buffer.from(r.result.data,'base64'));};
  const goto=async u=>{await send('Page.navigate',{url:u}); await sleep(2500);};
  const clickText=async (t,sel='button,[role=button],a,label,summary,[role=tab]')=>ev(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetParent&&(e.innerText||e.getAttribute('aria-label')||'').trim().toLowerCase().includes(${JSON.stringify(t.toLowerCase())}));if(!els.length)return false;els[0].click();return els[0].innerText.slice(0,60)})()`);
  const buttons=()=>ev(`[...document.querySelectorAll('button,[role=button],[role=tab],a,input,select,summary')].filter(e=>e.offsetParent).map(e=>(e.tagName+':'+(e.innerText||e.getAttribute('aria-label')||e.value||e.placeholder||'').trim().replace(/\\s+/g,' ').slice(0,60)))`);
  const text=()=>ev(`document.body.innerText`);
  return { send, ev, sleep, shot, goto, clickText, buttons, text, close:()=>{ws.close();proc.kill();} };
}

