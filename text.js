/* Preserve compatibility ideographs in names. A variation selector belongs to its base.
   Two-digit numbers (00-99) form a single practice cell unless separated by U+200B. */
(function(root){
 'use strict';
 const SEP='\u200B';
 const selector=c=>/^[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]$/u.test(c);
 const digit=c=>/^[0-9]$/.test(c);
 const isTwoDigit=s=>typeof s==='string'&&/^[0-9]{2}$/.test(s);
 const isNumberToken=s=>typeof s==='string'&&/^[0-9]{1,2}$/.test(s);
 function hasLongNumber(value){
  return /[0-9０-９]{3,}/.test(String(value||''));
 }
 function split(value){
  const out=[];let broken=true;
  for(const c of String(value)){
   if(c===SEP){broken=true;continue;}
   if(selector(c)&&out.length&&!selector([...out.at(-1)].at(-1))){out[out.length-1]+=c;broken=true;}
   else if(digit(c)&&!broken&&out.length&&/^[0-9]$/.test(out.at(-1))){out[out.length-1]+=c;broken=true;}
   else{out.push(c);broken=!digit(c);}
  }
  return out;
 }
 function join(tokens){
  let out='',prevNum=false;
  for(const t of tokens||[]){
   const num=isNumberToken(t);
   if(num&&prevNum)out+=SEP;
   out+=t;prevNum=num;
  }
  return out;
 }
 function cleanSeparators(value){
  const chars=Array.from(String(value));const out=[];
  for(let i=0;i<chars.length;i++){
   const c=chars[i];
   if(c!==SEP){out.push(c);continue;}
   const prev=out.at(-1);
   let j=i+1;while(j<chars.length&&chars[j]===SEP)j++;
   const next=chars[j];
   if(prev&&digit(prev)&&next&&digit(next))out.push(SEP);
  }
  return out.join('');
 }
 function normalize(value){
  const ascii=String(value).replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
  return cleanSeparators(ascii.replace(/[\u3040-\u30ff][\u3099\u309a]/gu,s=>s.normalize('NFC')));
 }
 root.MonjiText={split,join,normalize,selector,isTwoDigit,isNumberToken,hasLongNumber,SEP};
 if(typeof module!=='undefined')module.exports=root.MonjiText;
})(globalThis);
