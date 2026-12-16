import assert from 'node:assert/strict';
import { bindNowPlayingRuntime, captureLastStartedClock, readOwnedNowPlaying, playerEvidence, seekOwnedNowPlayingMedia } from '../src/domain/playback/nowPlayingDomain.js';
import { presentGlobalPlayer } from '../src/domain/playback/globalPlayerPresentationDomain.js';

const item = { id: 2, word: 'Read', sentence: 'Read a book' };
const owner = { context: 'master', sessionId: 1, continuousPresentation: true, orderedList: [item] };
const refs = { playbackContextRef: {current:owner}, playbackSessionRef:{current:1}, stopSignalRef:{current:false} };
const sample = () => playerEvidence(refs.playbackContextRef.current, readOwnedNowPlaying(refs,'main',{isPlaying:true}), false);
const media = { duration:10,currentTime:2,seekable:{length:1,start:()=>0,end:()=>10} };
const publish = bindNowPlayingRuntime(refs,{item,part:'sentence',playedText:item.sentence});
publish({source:'local', media, voice:'Recorded'});
assert.equal(sample().timeline.durationSeconds,10);
assert.ok(seekOwnedNowPlayingMedia(refs,media,3));
publish(null);
assert.equal(sample().timeline,null);
assert.equal(sample().voice,'Recorded');
assert.equal(sample().lastClock.elapsedSeconds,3);
assert.equal(sample().lastClock.seekable,false);
assert.equal(presentGlobalPlayer({nowPlaying:sample(),transport:{phase:'waiting'}}).playedText,item.sentence);
assert.equal(seekOwnedNowPlayingMedia(refs,media,4),false);
const speech = bindNowPlayingRuntime(refs,{item,part:'word'});
speech({source:'tts',voice:'Speech'});
assert.equal(sample().voice,'Speech');
assert.equal(sample().timeline,null);
speech(null);
refs.stopSignalRef.current = true;
refs.playbackContextRef.current = null;
assert.equal(sample().state,'idle');
console.log('Playback evidence OK');

import { executeSidebarHeaderVisibilityEffect as header } from '../src/services/navigation/appWindowLifecycleService.js';
import { executeMobileHeaderScroll as scroll } from '../src/services/navigation/scrollViewportService.js';
globalThis.window = {innerHeight:800};
globalThis.document = {documentElement:{scrollHeight:1600}};
let shown;
const inputs = {isMobile:true, isPlaying:true, mobileTab:'player', isAutoScrolling:{current:false},
  setShowAppBar:v=>shown=v, lastScrollY:{current:200}};
header(inputs);
assert.equal(shown,false);
for(let i=195;i>=150;i-=5){window.scrollY=i;scroll(inputs);}
assert.equal(shown,true);
header({...inputs,isPaused:true});
assert.equal(shown,true);
header({...inputs,isPlaying:false});
assert.equal(shown,true);
document.documentElement.scrollHeight=805;
header(inputs);
assert.equal(shown,true);
console.log('Header recovery OK');

import { adaptiveOffset, tableParking } from '../src/services/navigation/readingGeometry.js';
const zone = {top:50,bottom:1050};
const offset = (height,top=50,entry=true) => adaptiveOffset({height,top,bottom:top+height},zone,entry);
assert.equal(offset(200),-400);
assert.equal(offset(600),-130);
assert.equal(offset(850),0);
assert.equal(offset(1300),0);
assert.equal(offset(200,400,false),0);
assert.equal(offset(200,950,false),700);
assert.equal(offset(200,-50,false),-700);
const list = {querySelector:s=>s==='[data-table-rows]'?{getBoundingClientRect:()=>({top:152})}:null};
document.scrollingElement = {scrollTop:0,scrollHeight:1500,clientHeight:800};
const park = index=>tableParking({list,isMobile:true,index,stride:236});
assert.equal(park(1),378);
assert.equal(park(4),700);
assert.equal(park(-1),null);
console.log('Adaptive offsets and Table natural clamp OK');

import { returnNeeded } from '../src/services/navigation/readingGeometry.js';
const coverage = (visible,shown) => returnNeeded({height:1500,top:1050-visible,bottom:2550-visible},zone,shown);
assert.equal(coverage(340,false),true);
assert.equal(coverage(440,true),true);
assert.equal(coverage(440,false),false);
assert.equal(coverage(550,true),false);
assert.equal(coverage(1000,false),false);
assert.equal(returnNeeded({height:200,top:44,bottom:244},zone,false),false);
assert.equal(returnNeeded({height:200,top:43,bottom:243},zone,false),true);
assert.equal(returnNeeded({height:200,top:47,bottom:247},zone,true),true);
assert.equal(returnNeeded({height:200,top:48,bottom:248},zone,true),false);
console.log('Return hysteresis OK');

// Exercise the player boundary with two different started sources and an internal restart.
refs.stopSignalRef.current = false;
const book = { context:'text-structured', continuousPresentation:true, sessionId:1,
  book:{plan:{policy:{sequence:'text-meaning'},cardOrder:['a','b']}},
  documentTree:{ id:'demo', blocks:[{id:'a',blockType:'paragraph'},{id:'b',blockType:'paragraph'}] } };
refs.playbackContextRef.current = book;
const local = bindNowPlayingRuntime(refs,{cardId:'a',channel:'text',representation:'full'});
local({source:'local',media,voice:'One'});
assert.equal(sample().precision,'card');
assert.equal(sample().segment,null);
local(null);
refs.playbackSessionRef.current = 2;
refs.playbackContextRef.current = {...book,sessionId:2,presentationSessionId:1};
const second = bindNowPlayingRuntime(refs,{cardId:'b',channel:'meaning',representation:'full'});
assert.equal(sample().channel,'text');
assert.equal(sample().card.id,'a');
assert.equal(sample().lastClock.seekable,false);
second({source:'tts',voice:'Two'});
local({source:'local',media,voice:'Stale'});
assert.equal(sample().sessionId,1);
assert.equal(sample().channel,'meaning');
assert.equal(sample().card.id,'b');
assert.equal(sample().voice,'Two');
assert.equal(sample().timeline,null);
assert.equal(sample().lastClock,undefined);
assert.equal(seekOwnedNowPlayingMedia(refs,media,5),false);

// Seamless transition retains active label and captured clock, while failures remain authoritative.
const liveMedia = { duration:6, currentTime:6, ended:true, seekable:{length:1,start:()=>0,end:()=>6} };
const bookTwo = { ...book, sessionId:3, presentationSessionId:1 };
refs.playbackSessionRef.current = 3;
refs.playbackContextRef.current = bookTwo;
const rec = bindNowPlayingRuntime(refs, {cardId:'a', channel:'text', representation:'full'});
rec({ source:'local', media: liveMedia, voice:'One' });
captureLastStartedClock(bookTwo, liveMedia);
liveMedia.currentTime = 0; liveMedia.ended = false;
const bookNext = {
  context:'text-structured', continuousPresentation:true, sessionId:4, presentationSessionId:1, pending:true,
  lastStarted: bookTwo.lastStarted,
  book:{plan:{policy:{sequence:'text-meaning'},cardOrder:['a','b']}},
  documentTree:{ id:'demo', blocks:[{id:'a',blockType:'paragraph'},{id:'b',blockType:'paragraph'}] }
};
refs.playbackSessionRef.current = 4;
refs.playbackContextRef.current = bookNext;
const duringNav = presentGlobalPlayer({ nowPlaying: sample(), transport:{ phase:'pending' }, bookMode:true });
assert.equal(duringNav.compactStatus, 'Playing · EN · Local Audio');
assert.equal(duringNav.stateLabel, 'Playing');
assert.equal(duringNav.sourceLabel, 'Local Audio');
assert.equal(sample().lastClock.elapsedSeconds, 6);
assert.equal(sample().lastClock.durationSeconds, 6);
assert.equal(sample().lastClock.seekable, false);
assert.equal(seekOwnedNowPlayingMedia(refs, liveMedia, 2), false);

const failedState = presentGlobalPlayer({
  nowPlaying: {}, transport: { phase: 'idle' }, bookMode: true,
  bookOutcome: { hasControlCenter: true, status: 'failed' }
});
assert.equal(failedState.compactStatus, 'Playback failed');
assert.equal(failedState.stateLabel, 'Playback failed');
console.log('Book mixed-source handoff, seamless transition, and failure visibility OK');
