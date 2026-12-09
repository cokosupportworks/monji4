/* Pure phonetic normalization and 364-syllable bank key matching. No kanji, names, or network. */
(function(root){
 'use strict';
 const digits=['ゼロ','イチ','ニ','サン','ヨン','ゴ','ロク','ナナ','ハチ','キュウ'];
 const singles='アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポヴ'.split('');
 const combos='キャ,キュ,キョ,ギャ,ギュ,ギョ,シャ,シュ,ショ,ジャ,ジュ,ジョ,チャ,チュ,チョ,ヂャ,ヂュ,ヂョ,ニャ,ニュ,ニョ,ヒャ,ヒュ,ヒョ,ビャ,ビュ,ビョ,ピャ,ピュ,ピョ,ミャ,ミュ,ミョ,リャ,リュ,リョ,ウィ,ウェ,ウォ,シェ,ジェ,チェ,ティ,ディ,トゥ,ドゥ,ファ,フィ,フェ,フォ,フュ,ツァ,ツィ,ツェ,ツォ,ヴァ,ヴィ,ヴェ,ヴォ,ヴュ,イェ'.split(',');
 const bankSet=new Set();
 for(const k of [...singles,...combos]){bankSet.add(k);bankSet.add(k+'ー');}
 for(let n=0;n<=99;n++)bankSet.add(n<10?digits[n]:(n<20?'':digits[Math.floor(n/10)])+'ジュウ'+(n%10?digits[n%10]:''));
 function canonical(text){
  if(typeof text!=='string'||!text.trim()||text.length>120)throw new Error('読みは120文字以内で設定してください。');
  const value=text.normalize('NFKC').replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/[0-9]+/g,s=>{const n=Number(s);return s.length<=2?(n<10?digits[n]:(n<20?'':digits[Math.floor(n/10)])+'ジュウ'+(n%10?digits[n%10]:'')):[...s].map(c=>digits[Number(c)]).join('');}).replace(/[!?！？・…\s]+/g,'、');
  if(!/^[ァ-ヶー、。]+$/u.test(value))throw new Error('漢字は自動で読みません。読みをひらがなで設定してください。');
  return value;
 }
 function isBankKey(text){
  if(typeof text!=='string'||!text.trim()||text.length>16)return false;
  try{return bankSet.has(canonical(text));}catch{return false;}
 }
 root.MonjiAppVoiceCodec={canonical,isBankKey,bankSet};
 if(typeof module!=='undefined')module.exports=root.MonjiAppVoiceCodec;
})(globalThis);
