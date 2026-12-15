import assert from 'node:assert/strict';
import { bindNowPlayingRuntime, readOwnedNowPlaying, playerEvidence, seekOwnedNowPlayingMedia } from '../src/domain/playback/nowPlayingDomain.js';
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
