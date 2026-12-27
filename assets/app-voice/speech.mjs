import {load} from './mame/src/index.js';
import '../../app-voice-codec.js?v=4.5.41';

let loading;
export async function render(text) {
  const kana=globalThis.MonjiAppVoiceCodec.canonical(text);
  const words=kana.replace(/ヵ/g,"カ").replace(/ヶ/g,"ケ").split(/[、。]+/).filter(Boolean);
  if(!words.length)throw new Error('読みをひらがなで設定してください。');
  loading ??= load().catch(error=>{loading=null;throw error;});
  const engine=await loading;
  const plan=words.map(word=>{
    if(word==='ッ')word='チイサイツ';
    if(word==='ー')word='ノバスオン';
    // Keep the speaker's accent only when it respects the supplied kana (e.g. ヘ vs エ).
    const moras=engine.moras(word);
    const inferred=moras.length>1 ? engine.plan(word+'。') : [];
    if(inferred.length===1 && inferred[0].phrases.flatMap(p=>p.moras.map(m=>m.text)).join('')===word)return inferred[0];
    if(moras.length===1)moras[0].devoiced=false;
    return {text:word,end:'_',phrases:[{accent:0,pause:false,pauseLength:1,moras}]};
  });
  const {audio,sampleRate,phonemes}=engine.speak(plan,{voice:'mio',speed:.95});
  return {...globalThis.MonjiAppVoiceCodec.pcm(audio,sampleRate),phonemes};
}
