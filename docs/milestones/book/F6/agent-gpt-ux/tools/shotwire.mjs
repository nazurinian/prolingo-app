import { launch } from './cdp.mjs';
const b = await launch({w:1500,h:900}, 'docs/milestones/book/F6/agent-gpt-ux/evidence');
await b.send('Page.navigate',{url:'file:///'+process.cwd().replace(/\\/g,'/')+'/docs/milestones/book/F6/agent-gpt-ux/wireframes.html'}); await b.sleep(1200);
const h = await b.ev('document.documentElement.scrollHeight');
await b.send('Emulation.setDeviceMetricsOverride',{width:1500,height:h,deviceScaleFactor:1,mobile:false}); await b.sleep(500);
await b.shot('wireframes'); b.close();
