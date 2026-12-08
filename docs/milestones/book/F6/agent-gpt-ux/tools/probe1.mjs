import { open } from './session.mjs';
const b = await open(1440,900,false);
await b.shot('01-desktop-first-screen');
console.log((await b.text()).slice(0,3000)); console.log((await b.buttons()).join(' | '));
b.close();
