/* Local IMA-ADPCM single-syllable bank player (VOICEVOX:九州そら).
 * Never uses decodeAudioData() (avoids iOS Safari long-file decode failures),
 * never calls external APIs, and never writes to IndexedDB. */
(function(root){
 'use strict';
 const base='assets/kana-voice/',version=root.MonjiAppVersion||'4.5.30';
 const STEP_TABLE=new Int16Array([
  7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,
  34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,
  157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,
  724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,
  3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,
  15289,16818,18500,20350,22385,24623,27086,29794,32767
 ]);
 const INDEX_TABLE=new Int8Array([-1,-1,-1,-1,2,4,6,8,-1,-1,-1,-1,2,4,6,8]);
 let sound,bankPromise,bankData;
 const cache=new Map();
 const supported=typeof root.fetch==='function'&&!!(root.AudioContext||root.webkitAudioContext);
 function decodeImaAdpcm(bytes,offset,sampleCount){
  let predictor=0,index=0;
  const out=new Float32Array(sampleCount);
  for(let i=0;i<sampleCount;i++){
   const b=bytes[offset+(i>>1)];
   const code=(i&1)===0?(b&0x0f):((b>>4)&0x0f);
   const step=STEP_TABLE[index];
   let vpdiff=step>>3;
   if(code&4)vpdiff+=step;
   if(code&2)vpdiff+=step>>1;
   if(code&1)vpdiff+=step>>2;
   predictor=(code&8)?(predictor-vpdiff):(predictor+vpdiff);
   if(predictor>32767)predictor=32767;
   else if(predictor<-32768)predictor=-32768;
   index+=INDEX_TABLE[code];
   if(index<0)index=0;
   else if(index>88)index=88;
   out[i]=predictor/32768;
  }
  return out;
 }
 async function loadBank(){
  if(bankData)return bankData;
  if(!bankPromise)bankPromise=Promise.all([root.fetch(base+'bank.json?v='+version),root.fetch(base+'bank.adpcm?v='+version)]).then(async([a,b])=>{
   if(!a.ok||!b.ok)throw new Error(`内蔵音声を読み込めませんでした（${a.status}/${b.status}）。`);
   const [index,raw]=await Promise.all([a.json(),b.arrayBuffer()]);
   if(!index?.entries||index.encoding!=='ima-adpcm'||!index.sampleRate||!raw?.byteLength)throw new Error('内蔵音声の形式が不正です。');
   if(root.crypto?.subtle&&index.sha256){
    const hash=await root.crypto.subtle.digest('SHA-256',raw);
    const hex=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
    if(hex!==index.sha256)throw new Error('内蔵音声が破損しています。');
   }
   const bytes=new Uint8Array(raw);
   for(const e of Object.values(index.entries)){
    if(!Number.isInteger(e.offset)||!Number.isInteger(e.bytes)||!Number.isInteger(e.samples)||e.offset<0||e.bytes<=0||e.samples<=0||e.offset+e.bytes>bytes.byteLength)throw new Error('内蔵音声の範囲が不正です。');
   }
   bankData={index,bytes};api.lastError='';return bankData;
  }).catch(error=>{bankPromise=null;api.lastError=error?.message||String(error);throw error;});
  return bankPromise;
 }
 async function prepare(text){
  const key=root.MonjiAppVoiceCodec.canonical(text);
  if(cache.has(key))return cache.get(key);
  const {index,bytes}=await loadBank();
  const entry=index.entries[key];
  if(!entry)throw new Error('この読みは内蔵音声に含まれていません。');
  const result={samples:decodeImaAdpcm(bytes,entry.offset,entry.samples),sampleRate:index.sampleRate};
  cache.set(key,result);
  return result;
 }
 function canPlay(text){
  if(!supported||!sound||!root.MonjiAppVoiceCodec)return false;
  if(!root.MonjiAppVoiceCodec.isBankKey(text))return false;
  if(bankData){try{return !!bankData.index.entries[root.MonjiAppVoiceCodec.canonical(text)];}catch{return false;}}
  return true;
 }
 function preload(){
  if(!supported||bankData||bankPromise)return;
  loadBank().catch(()=>{});
 }
 function play(text){
  sound?.init();const ctx=sound?.ctx;let cancelled=false,source,release,rejectDone,ended=false;
  const cleanup=()=>{release?.();release=null;try{source?.disconnect?.();}catch{}};
  const done=new Promise((resolve,reject)=>{
   rejectDone=reject;
   if(!ctx){const err=new Error('音声を開始できませんでした。もう一度押してください。');api.lastError=err.message;reject(err);return;}
   // Request AudioContext resume synchronously inside the user tap before awaits (exact same flow as 4.5.27 Mei).
   const ready=ctx.state==='suspended'||ctx.state==='interrupted'?ctx.resume():Promise.resolve();
   Promise.all([prepare(text),ready]).then(([result])=>{
    if(cancelled)return;
    if(ctx.state&&ctx.state!=='running')throw new Error('音声を開始できませんでした。もう一度押してください。');
    const buffer=ctx.createBuffer(1,result.samples.length,result.sampleRate);
    buffer.getChannelData(0).set(result.samples);
    source=ctx.createBufferSource();source.buffer=buffer;
    release=root.MonjiAudioBalance?root.MonjiAudioBalance.connect(source,ctx,'speech'):(source.connect(ctx.destination),()=>{});
    source.onended=()=>{if(ended)return;ended=true;cleanup();resolve();};
    source.start();
   }).catch(error=>{if(!cancelled){ended=true;cleanup();api.lastError=error?.message||String(error);reject(error);}});
  });
  return {done,stop(){if(ended||cancelled)return;cancelled=true;ended=true;if(source){source.onended=null;try{source.stop();}catch{}}cleanup();rejectDone(new Error('再生を停止しました。'));}};
 }
 const api={
  supported,credit:'VOICEVOX:九州そら',lastError:'',
  get loaded(){return !!bankData;},
  canPlay,preload,loadBank,prepare,play,
  install(shared){sound=shared;},
  reset(){bankPromise=null;bankData=null;cache.clear();api.lastError='';},
  suspend(){}
 };
 root.MonjiAppVoice=api;
})(globalThis);
