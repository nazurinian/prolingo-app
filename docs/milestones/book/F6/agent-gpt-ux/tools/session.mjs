import { launch } from './cdp.mjs';
export async function open(w,h,mobile){
  const b = await launch({w,h,mobile}, 'docs/milestones/book/F6/agent-gpt-ux/evidence');
  const DB='prolingo_text_library_d3b_qa_f6ux';
  await b.goto('http://localhost:5173/?qa=book-qa&db='+DB); await b.sleep(4000);
  if ((await b.text()).includes('Load / Connect')) {
    await b.ev(`(()=>{const c=document.querySelector('input[type=checkbox]'); if(c&&!c.checked)c.click()})()`); await b.sleep(300);
    if ((await b.text()).includes('Initialize A2')) { await b.clickText('Initialize A2 demo library'); await b.sleep(9000);} if ((await b.text()).includes('Load / Connect')) { await b.clickText('Load / Connect existing v2 library'); await b.sleep(6000);}
  }
  return b;
}

