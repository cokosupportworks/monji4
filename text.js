/* Preserve compatibility ideographs in names. A variation selector belongs to its base. */
(function(root){
 'use strict';
 const selector=c=>/^[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]$/u.test(c);
 function split(value){const out=[];for(const c of String(value)){if(selector(c)&&out.length&&!selector([...out.at(-1)].at(-1)))out[out.length-1]+=c;else out.push(c);}return out;}
 function normalize(value){return String(value).replace(/[\u3040-\u30ff][\u3099\u309a]/gu,s=>s.normalize('NFC'));}
 root.MonjiText={split,normalize,selector};
 if(typeof module!=='undefined')module.exports=root.MonjiText;
})(globalThis);
