/* Local M4A single-syllable bank player (VOICEVOX:九州そら). No external API calls, no IndexedDB storage. */
(function(root){
 'use strict';
 const base='assets/kana-voice/',version=root.MonjiAppVersion||'4.5.28';
 let sound,bankPromise,bankData,decodedCtx,decodedPromise,failed=false;
 const supported=typeof root.fetch==='function'&&!!(root.AudioContext||root.webkitAudioContext);
 async function loadBank(){
  if(bankData)return bankData;
  if(!bankPromise)bankPromise=Promise.all([root.fetch(base+'bank.json?v='+version),root.fetch(base+'bank.m4a?v='+version)]).then(async([a,b])=>{
   if(!a.ok||!b.ok)throw new Error('内蔵音声を読み込めませんでした。');
   const [index,bytes]=await Promise.all([a.json(),b.arrayBuffer()]);
   if(!index?.entries||!bytes?.byteLength)throw new Error('内蔵音声の形式が不正です。');
   if(root.crypto?.subtle&&index.sha256){
    const hash=await root.crypto.subtle.digest('SHA-256',bytes);
    const hex=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
    if(hex!==index.sha256)throw new Error('内蔵音声が破損しています。');
   }
   bankData={index,bytes};failed=false;return bankData;
  }).catch(error=>{bankPromise=null;failed=true;throw error;});
  return bankPromise;
 }
 async function decodeFor(ctx){
  const data=await loadBank();
  if(decodedCtx===ctx&&decodedPromise)return decodedPromise;
  decodedCtx=ctx;
  decodedPromise=new Promise((resolve,reject)=>{
   try{
    const copy=data.bytes.slice(0);
    const p=ctx.decodeAudioData(copy,resolve,reject);
    if(p&&typeof p.then==='function')p.then(resolve,reject);
   }catch(e){reject(e);}
  }).catch(error=>{decodedPromise=null;decodedCtx=null;failed=true;throw error;});
  return decodedPromise;
 }
 function canPlay(text){
  if(!supported||failed||!sound||!root.MonjiAppVoiceCodec)return false;
  if(!root.MonjiAppVoiceCodec.isBankKey(text))return false;
  if(bankData){try{return !!bankData.index.entries[root.MonjiAppVoiceCodec.canonical(text)];}catch{return false;}}
  return true;
 }
 function preload(){
  if(!supported||failed||bankData||bankPromise)return;
  loadBank().catch(()=>{});
 }
 function play(text){
  sound?.init();const ctx=sound?.ctx;let cancelled=false,source,release,rejectDone,ended=false;
  const cleanup=()=>{release?.();release=null;try{source?.disconnect?.();}catch{}};
  const done=new Promise((resolve,reject)=>{
   rejectDone=reject;
   if(!ctx){reject(new Error('音声を開始できませんでした。もう一度押してください。'));return;}
   let key;try{key=root.MonjiAppVoiceCodec.canonical(text);}catch(e){reject(e);return;}
   // Request AudioContext resume synchronously inside the user tap before any awaits.
   const ready=ctx.state==='suspended'||ctx.state==='interrupted'?ctx.resume():Promise.resolve();
   Promise.all([loadBank(),decodeFor(ctx),ready]).then(([data,buffer])=>{
    if(cancelled)return;
    const entry=data.index.entries[key];
    if(!entry)throw new Error('この読みは内蔵音声に含まれていません。');
    if(ctx.state&&ctx.state!=='running')throw new Error('音声を開始できませんでした。もう一度押してください。');
    source=ctx.createBufferSource();source.buffer=buffer;
    release=root.MonjiAudioBalance?root.MonjiAudioBalance.connect(source,ctx,'speech'):(source.connect(ctx.destination),()=>{});
    source.onended=()=>{if(ended)return;ended=true;cleanup();resolve();};
    source.start(0,entry.start,entry.duration);
   }).catch(error=>{if(!cancelled){ended=true;cleanup();reject(error);}});
  });
  return {done,stop(){if(ended||cancelled)return;cancelled=true;ended=true;if(source){source.onended=null;try{source.stop();}catch{}}cleanup();rejectDone(new Error('再生を停止しました。'));}};
 }
 const api={
  supported,credit:'VOICEVOX:九州そら',
  canPlay,preload,loadBank,play,
  install(shared){sound=shared;},
  reset(){bankPromise=null;bankData=null;decodedCtx=null;decodedPromise=null;failed=false;},
  suspend(){}
 };
 root.MonjiAppVoice=api;
})(globalThis);
