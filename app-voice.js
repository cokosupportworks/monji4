/* Local PCM speech. Never calls speechSynthesis and never sends text to a server. */
(function(root){
 'use strict';
 const base='assets/app-voice/',version='4.5.41',cache=new Map(),pending=new Map();let sound,bankPromise,worker,sequence=0,warmTimer,warmKey,bankReady=false,cacheBytes=0;
 const supported=typeof root.fetch==='function'&&!!(root.AudioContext||root.webkitAudioContext);
 async function loadBank(){
  if(!bankPromise)bankPromise=Promise.all([root.fetch(base+'bank.json?v='+version),root.fetch(base+'bank.pcm?v='+version)]).then(async([a,b])=>{
   if(!a.ok||!b.ok)throw new Error('同梱音声を読み込めませんでした。再読込してください。');const [index,bytes]=await Promise.all([a.json(),b.arrayBuffer()]);
   if(index.engine!=="mame-tts"||index.voice!=="mio"||index.sampleRate!==24000||index.encoding!=='s16le'||bytes.byteLength%2)throw new Error('同梱音声の形式が不正です。');
   if(root.crypto?.subtle){const hash=await root.crypto.subtle.digest('SHA-256',bytes),hex=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');if(hex!==index.sha256)throw new Error('同梱音声が破損しています。');}
   const samples=new DataView(bytes);for(const entry of Object.values(index.entries))if(!Number.isInteger(entry.offset)||!Number.isInteger(entry.length)||entry.offset<0||entry.length<=0||(entry.offset+entry.length)*2>bytes.byteLength)throw new Error('同梱音声の範囲が不正です。');bankReady=true;api.lastError='';return {index,samples};
  }).catch(error=>{bankPromise=null;bankReady=false;api.lastError=error.message;throw error;});return bankPromise;
 }
 function remember(key,result){
  const previous=cache.get(key);if(previous)cacheBytes-=previous.samples.byteLength;cache.delete(key);cache.set(key,result);cacheBytes+=result.samples.byteLength;
  while(cacheBytes>8*1024*1024&&cache.size>1){const first=cache.keys().next().value;cacheBytes-=cache.get(first).samples.byteLength;cache.delete(first);}return result;
 }
 function failWorker(message){const error=new Error(message);for(const item of pending.values()){clearTimeout(item.timer);item.reject(error);}pending.clear();worker?.terminate();worker=null;}
 async function synthesize(text){
  if(typeof root.Worker!=='function')throw new Error('このブラウザーは同梱音声の作成に対応していません。録音を登録してください。');
  if(!worker){worker=new root.Worker(base+'worker.mjs?v='+version,{type:'module'});worker.onmessage=event=>{const {id,samples,sampleRate,error}=event.data||{},item=pending.get(id);if(!item)return;pending.delete(id);clearTimeout(item.timer);if(error)item.reject(new Error(error));else if(!(samples instanceof Float32Array)||sampleRate!==24000||!samples.length)item.reject(new Error('音声データが不正です。'));else item.resolve({samples,sampleRate});};worker.onerror=()=>failWorker('同梱音声の作成に失敗しました。再読込してください。');}
  return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>failWorker('同梱音声の作成が完了しませんでした。再読込してください。'),15000);pending.set(id,{resolve,reject,timer});worker.postMessage({id,text});});
 }
 async function prepare(text){
  const key=root.MonjiAppVoiceCodec.canonical(text);if(cache.has(key)){const result=cache.get(key);cache.delete(key);cache.set(key,result);return result;}
  const {index,samples}=await loadBank(),entry=index.entries[key];if(entry){const values=new Float32Array(entry.length);for(let i=0;i<values.length;i++)values[i]=samples.getInt16((entry.offset+i)*2,true)/32768;return remember(key,{samples:values,sampleRate:index.sampleRate});}
  // One full-utterance job per phonetic reading. Rendering/input remains on the main thread.
  if(!api.jobs.has(key)){const job=synthesize(key).then(result=>remember(key,result));api.jobs.set(key,job);job.finally(()=>api.jobs.delete(key)).catch(()=>{});}return api.jobs.get(key);
 }
 function warm(text){if(!supported||!text)return;let key;try{key=root.MonjiAppVoiceCodec.canonical(text);}catch{return;}if(cache.has(key)||warmKey===key)return;clearTimeout(warmTimer);warmKey=key;warmTimer=setTimeout(()=>{warmKey=null;warmTimer=null;prepare(key).catch(error=>{api.lastError=error.message;});},180);}
 function play(text){
  sound?.init();const ctx=sound?.ctx;let cancelled=false,source,release,rejectDone,ended=false;
  const cleanup=()=>{release?.();release=null;source?.disconnect?.();};
  const done=new Promise((resolve,reject)=>{rejectDone=reject;if(!ctx){reject(new Error('音声を開始できませんでした。もう一度押してください。'));return;}
   // Resume is requested inside the original tap, before asset/worker awaits.
   const ready=ctx.state==='suspended'||ctx.state==='interrupted'?ctx.resume():Promise.resolve();
   Promise.all([prepare(text),ready]).then(([result])=>{
    if(cancelled)return;if(ctx.state&&ctx.state!=='running')throw new Error('音声を開始できませんでした。もう一度押してください。');
    const buffer=ctx.createBuffer(1,result.samples.length,result.sampleRate);buffer.getChannelData(0).set(result.samples);source=ctx.createBufferSource();source.buffer=buffer;
    release=root.MonjiAudioBalance?root.MonjiAudioBalance.connect(source,ctx,'speech'):(source.connect(ctx.destination),()=>{});
    source.onended=()=>{if(ended)return;ended=true;cleanup();resolve();};source.start();
   }).catch(error=>{if(!cancelled){ended=true;cleanup();reject(error);}});
  });
  return {done,stop(){if(ended||cancelled)return;cancelled=true;ended=true;if(source){source.onended=null;try{source.stop();}catch{}}cleanup();rejectDone(new Error('再生を停止しました。'));}};
 }
 const api={supported,lastError:'',get loaded(){return bankReady;},preload(){if(supported)loadBank().catch(error=>{api.lastError=error.message;});},jobs:new Map(),prepare,warm,play,loadBank,install(shared){sound=shared;},suspend(){clearTimeout(warmTimer);warmKey=null;warmTimer=null;failWorker('再生を停止しました。');}};
 root.MonjiAppVoice=api;
})(globalThis);
