/* Only receives validated phonetic readings. No entered kanji/name is sent here. */
import {createOpenJTalkModule} from './engine.mjs?v=4.5.31';
import '../../app-voice-codec.js?v=4.5.31';
let enginePromise;
function engine(){return enginePromise||=(async()=>{const e=await createOpenJTalkModule({locateFile:()=>new URL('./openjtalk.wasm',import.meta.url).href});await e.configure(new URL('./kana',import.meta.url).href,new URL('./mei.htsvoice',import.meta.url).href);return e;})();}
let chain=Promise.resolve();
self.onmessage=event=>{const {id,text}=event.data||{};chain=chain.catch(()=>{}).then(async()=>{try{const kana=MonjiAppVoiceCodec.canonical(text),e=await engine(),raw=e.synthesize(kana,JSON.stringify({speed:.95})),result=MonjiAppVoiceCodec.pcm(raw.pcm,raw.sampleRate);self.postMessage({id,...result},[result.samples.buffer]);}catch(error){self.postMessage({id,error:error.message});}});};
