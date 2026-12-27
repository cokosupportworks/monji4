/* Pure phonetic processing. No kanji, names, word-reading lookup or network. */
(function(root){
 'use strict';
 const digits=['ゼロ','イチ','ニ','サン','ヨン','ゴ','ロク','ナナ','ハチ','キュウ'];
 function canonical(text){
  if(typeof text!=='string'||!text.trim()||text.length>120)throw new Error('読みは120文字以内で設定してください。');
  let value=text.normalize('NFKC').replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/[0-9]+/g,s=>{const n=Number(s);return s.length<=2?(n<10?digits[n]:(n<20?'':digits[Math.floor(n/10)])+'ジュウ'+(n%10?digits[n%10]:'')):[...s].map(c=>digits[Number(c)]).join('');}).replace(/[!?！？・…\s]+/g,'、');
  if(!/^[ァ-ヶー、。]+$/u.test(value))throw new Error('漢字は自動で読みません。読みをひらがなで設定してください。');
  return value;
 }
 function pcm(samples,rate){
  let peak=0;for(const value of samples){if(!Number.isFinite(value))throw new Error('音声データが不正です。');peak=Math.max(peak,Math.abs(value));}if(peak<1e-6)throw new Error('音声を作成できませんでした。');
  let start=0,end=samples.length;const threshold=peak*.0005,pad=Math.round(rate*.045);
  while(start<end&&Math.abs(samples[start])<threshold)start++;while(end>start&&Math.abs(samples[end-1])<threshold)end--;
  start=Math.max(0,start-pad);end=Math.min(samples.length,end+pad);const out=samples.slice(start,end);
  for(let i=0;i<out.length;i++)out[i]=out[i]/peak*.79;
  return {samples:out,sampleRate:rate};
 }
 root.MonjiAppVoiceCodec={canonical,pcm};if(typeof module!=='undefined')module.exports=root.MonjiAppVoiceCodec;
})(globalThis);
