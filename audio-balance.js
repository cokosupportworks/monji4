/* Browser speech cannot be amplified above 1; attenuate the other audio paths. */
(function(root){
 'use strict';
 const defaults={speech:1,file:.45,effects:.35};
 const levels={...defaults},gains=new Set(),media=new WeakMap();let context;
 const bounded=(value,fallback)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;
 function configure(input={}){for(const key of Object.keys(defaults))levels[key]=bounded(input[key],defaults[key]);for(const item of gains){try{item.gain.gain.value=levels[item.kind];}catch{}}return {...levels};}
 function connect(source,ctx,kind='file'){
  const gain=ctx.createGain();gain.gain.value=levels[kind];source.connect(gain);gain.connect(ctx.destination);const entry={gain,kind};gains.add(entry);
  return ()=>{gains.delete(entry);try{source.disconnect?.();gain.disconnect?.();}catch{}};
 }
 function attach(element,kind='file'){
  if(media.has(element))return media.get(element).release;
  try{element.volume=levels[kind];}catch{}
  try{
   const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return ()=>{};
   if(!context||context.state==='closed')context=new AC();
   if(!context.createMediaElementSource)return ()=>{};
   const source=context.createMediaElementSource(element),disconnect=connect(source,context,kind);element.volume=1;
   const entry={release:()=>{disconnect();media.delete(element);}};media.set(element,entry);
   if(context.state==='suspended'||context.state==='interrupted')Promise.resolve(context.resume()).catch(()=>{});return entry.release;
  }catch{return ()=>{};}
 }
 function resume(){if(context&&(context.state==='suspended'||context.state==='interrupted'))Promise.resolve(context.resume()).catch(()=>{});}
 root.MonjiAudioBalance={levels,defaults,configure,connect,attach,resume};
 if(root.document)for(const type of ['pointerdown','touchend','keydown'])root.document.addEventListener(type,resume,true);
 if(typeof module!=='undefined')module.exports=root.MonjiAudioBalance;
})(globalThis);
