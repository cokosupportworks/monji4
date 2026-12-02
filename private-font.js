/* A small, local TrueType font for teacher-drawn characters only.
   No system font is modified. Private-use code points are internal handles,
   and the portable model ID plus its strokes, never the handle alone, identifies a glyph. */
(function(root){
 'use strict';
 const isPrivate=ch=>typeof ch==='string'&&Array.from(ch).length===1&&ch.codePointAt(0)>=0xf0000&&ch.codePointAt(0)<=0xffffd;
 class Bytes{constructor(){this.a=[];}u8(n){this.a.push(n&255);return this;}u16(n){return this.u8(n>>>8).u8(n);}u32(n){return this.u16(n>>>16).u16(n);}raw(a){for(const n of a)this.a.push(n);return this;}pad(){while(this.a.length%4)this.u8(0);return this;}get data(){return new Uint8Array(this.a);}}
 const sum=a=>{let n=0;for(let i=0;i<a.length;i+=4)n=(n+(((a[i]||0)*0x1000000)+((a[i+1]||0)<<16)+((a[i+2]||0)<<8)+(a[i+3]||0)))>>>0;return n;};
 function contours(lines){
  // Fit the visible ink, not the full 109px writing canvas, into a CJK em.
  // Keep aspect ratio and align the ink centre to the usual Japanese baseline.
  const all=lines.flat(),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=860/Math.max(maxX-minX,maxY-minY,.01),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const result=[],total=lines.reduce((n,l)=>n+l.length,0);for(const line of lines){const count=Math.max(2,Math.min(line.length,Math.floor(1700*line.length/total))),p=Array.from({length:count},(_,i)=>{const v=line[Math.round(i*(line.length-1)/(count-1))];return [500+(v[0]-cx)*scale,380-(v[1]-cy)*scale];});
  for(let i=0;i<p.length;i++){const [x,y]=p[i];result.push(Array.from({length:8},(_,j)=>[Math.round(x+20*Math.cos(-j*Math.PI/4)),Math.round(y+20*Math.sin(-j*Math.PI/4))]));if(i){const [a,b]=p[i-1],dx=x-a,dy=y-b,len=Math.hypot(dx,dy);if(len){const nx=20*dy/len,ny=-20*dx/len;result.push([[a+nx,b+ny],[x+nx,y+ny],[x-nx,y-ny],[a-nx,b-ny]].reverse().map(v=>v.map(Math.round)));}}}
 }return result;}
 function build(models){
  const glyphs=[[] ,...models.map(m=>contours(m.lines))],g=new Bytes(),offsets=[],bearings=[],max={points:0,contours:0};
  for(const cs of glyphs){offsets.push(g.a.length);if(!cs.length){bearings.push(0);continue;}const pts=cs.flat(),left=Math.min(...pts.map(p=>p[0]));bearings.push(left);max.points=Math.max(max.points,pts.length);max.contours=Math.max(max.contours,cs.length);g.u16(cs.length).u16(left).u16(Math.min(...pts.map(p=>p[1]))).u16(Math.max(...pts.map(p=>p[0]))).u16(Math.max(...pts.map(p=>p[1])));let end=-1;for(const c of cs){end+=c.length;g.u16(end);}g.u16(0);for(const p of pts)g.u8(1);for(let axis=0;axis<2;axis++){let old=0;for(const p of pts){g.u16(p[axis]-old);old=p[axis];}}g.pad();}offsets.push(g.a.length);
  const head=new Bytes().u32(0x10000).u32(0x10000).u32(0).u32(0x5f0f3cf5).u16(3).u16(1000).u32(0).u32(3879014400).u32(0).u32(3879014400).u16(0).u16(-120).u16(1000).u16(880).u16(0).u16(8).u16(2).u16(1).u16(0);
  const hhea=new Bytes().u32(0x10000).u16(880).u16(-120).u16(0).u16(1000).u16(0).u16(0).u16(1000).u16(1).u16(0).u16(0);for(let i=0;i<4;i++)hhea.u16(0);hhea.u16(0).u16(glyphs.length);
  const maxp=new Bytes().u32(0x10000).u16(glyphs.length).u16(max.points).u16(max.contours).u16(0).u16(0).u16(1);for(let i=0;i<8;i++)maxp.u16(0);
  const hmtx=new Bytes(),loca=new Bytes();bearings.forEach(left=>hmtx.u16(1000).u16(left));offsets.forEach(n=>loca.u32(n));
  const groups=models.map((m,i)=>[m.char.codePointAt(0),i+1]).sort((a,b)=>a[0]-b[0]),cmap=new Bytes().u16(0).u16(1).u16(3).u16(10).u32(12).u16(12).u16(0).u32(16+groups.length*12).u32(0).u32(groups.length);for(const [cp,id]of groups)cmap.u32(cp).u32(cp).u32(id);
  const os=new Bytes().u16(0).u16(1000).u16(400).u16(5).u16(0);for(let i=0;i<10;i++)os.u16(0);os.u16(0);for(let i=0;i<10;i++)os.u8(0);os.u32(0).u32(0x02000000).u32(0x04000000).u32(0);os.raw([77,78,74,73]).u16(0x40).u16(0xffff).u16(0xffff).u16(880).u16(-120).u16(0).u16(880).u16(120);
  const names=[[1,'MonjiPrivateGlyphs'],[2,'Regular'],[4,'Monji Private Glyphs'],[6,'MonjiPrivateGlyphs']],nb=new Bytes().u16(0).u16(names.length).u16(6+12*names.length),strings=new Bytes();for(const [id,s]of names){nb.u16(3).u16(1).u16(0x409).u16(id).u16(s.length*2).u16(strings.a.length);for(const c of s)strings.u16(c.charCodeAt(0));}nb.raw(strings.a);
  const post=new Bytes().u32(0x30000).u32(0).u16(-75).u16(50).u32(1).u32(0).u32(0).u32(0).u32(0);
  const tables={head:head.data,hhea:hhea.data,maxp:maxp.data,hmtx:hmtx.data,loca:loca.data,glyf:g.data,cmap:cmap.data,'OS/2':os.data,name:nb.data,post:post.data},tags=Object.keys(tables).sort(),n=tags.length,pow=2**Math.floor(Math.log2(n)),out=new Bytes().u32(0x10000).u16(n).u16(pow*16).u16(Math.log2(pow)).u16(n*16-pow*16);let offset=12+n*16,headAt;
  for(const tag of tags){out.raw(Array.from(tag,c=>c.charCodeAt(0))).u32(sum(tables[tag])).u32(offset).u32(tables[tag].length);if(tag==='head')headAt=offset;offset+=(tables[tag].length+3)&~3;}for(const tag of tags)out.raw(tables[tag]).pad();const data=out.data;new DataView(data.buffer).setUint32(headAt+8,(0xb1b0afba-sum(data))>>>0);return data;
 }
 let face,serial=0;const known=new Map();
 function remember(models){for(const m of models||[])if(m.custom&&isPrivate(m.char))known.set(m.char,m);}
 async function prepare(models){const proposed=new Map(known);for(const m of root.MonjiBuiltinGlyphs||[])proposed.set(m.char,m);for(const m of models||[])if(m.custom&&isPrivate(m.char))proposed.set(m.char,m);const generation=++serial;let next;
  if(root.FontFace&&root.document?.fonts&&proposed.size){next=new root.FontFace('MonjiPrivateGlyphs',build([...proposed.values()]));await next.load();}
  return ()=>{if(generation!==serial)return;known.clear();for(const [ch,m]of proposed)known.set(ch,m);if(next){document.fonts.add(next);if(face)document.fonts.delete(face);face=next;}};
 }
 async function install(models){const commit=await prepare(models);commit();}
 function describe(value){return Array.from(value,ch=>known.get(ch)?.label||ch).join('');}
 root.MonjiPrivateFont={isPrivate,build,install,prepare,remember,describe,known};
 if(typeof module!=='undefined')module.exports=root.MonjiPrivateFont;
})(globalThis);
