/* Locally stored, portable, versioned teacher models. Only bounded point paths are imported. */
(function(root){
 'use strict';
 const copy=x=>JSON.parse(JSON.stringify(x)),split=s=>(root.MonjiText?.split||Array.from)(s);
 const bytes=value=>{let n=0;for(const c of JSON.stringify(value)){const x=c.codePointAt(0);n+=x<128?1:x<2048?2:x<65536?3:4;}return n;};
 const bundle=s=>({format:'monjibotaru4-templates',version:1,...s,notices:root.MonjiTemplateNotices||{}});
 const fail=s=>{throw new Error(s);};
 const privateChar=s=>root.MonjiPrivateFont?.isPrivate(s)===true;
 function character(s,custom=false){
  if(custom&&privateChar(s))return s;
  if(typeof s!=='string'||s.length>6||split(s).length!==1||/[\s\p{C}]/u.test(s.replace(/[\u{E0100}-\u{E01EF}]/gu,''))||/^[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u.test(s))fail('登録する文字を1文字だけ入力してください。');
  return s;
 }
 function paths(value){
  if(!Array.isArray(value)||!value.length||value.length>128)fail('お手本は1〜128画で登録してください。');
  let total=0;
  return value.map(line=>{
   if(!Array.isArray(line)||line.length<2||line.length>2048)fail('1画の点の数が正しくありません。');
   total+=line.length;if(total>24000)fail('お手本のデータが大きすぎます。');
   const points=line.map(p=>{if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>109))fail('お手本の座標が正しくありません。');return p.map(v=>Math.round(v*100)/100);});
   let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
   if(length<.3)fail('点だけの画は登録できません。少し線を引いてください。');return points;
  });
 }
 const svg=lines=>lines.map(line=>line.map((p,i)=>(i?'L':'M')+p.join(',')).join(' '));
 function origin(raw){
  if(!raw)return undefined;
  if(typeof raw.source!=='string'||raw.source.length>512||!['CC-BY-SA-3.0','Arphic-Public-License'].includes(raw.license))fail('お手本の出典情報が正しくありません。');
  return {source:raw.source,license:raw.license};
 }
 function model(raw){
  if(!raw||typeof raw!=='object'||typeof raw.id!=='string'||!/^[\w-]{1,96}$/.test(raw.id))fail('お手本の番号が正しくありません。');
  if(raw.custom===true&&!privateChar(raw.char))fail('自作文字の番号が正しくありません。');
  if(typeof raw.label!=='string'||!raw.label.trim()||raw.label.length>64)fail('お手本の名前は1〜64文字で入力してください。');
  if(!Number.isSafeInteger(raw.revision)||raw.revision<1)fail('お手本の版が正しくありません。');
  return{id:raw.id,char:character(raw.char,raw.custom===true),...(raw.custom===true?{custom:true}:{}),label:raw.label.trim(),revision:raw.revision,lines:paths(raw.lines),...(raw.origin?{origin:origin(raw.origin)}:{})};
 }
 function prepare(raw){
  if(raw?.format!=='monjibotaru4-templates'||raw.version!==1||!Array.isArray(raw.models)||raw.models.length>200)fail('もんじぼたる４のお手本ファイルを選んでください。');
  const models=raw.models.map(model),ids=new Set(),privateIds=new Map();for(const m of models){if(m.custom&&privateIds.has(m.char)&&privateIds.get(m.char)!==m.id)fail('自作文字の番号が重複しています。');if(m.custom)privateIds.set(m.char,m.id);if(ids.has(m.id))fail('同じ番号のお手本が重複しています。');ids.add(m.id);}
  if(bytes(models)>8*1024*1024)fail('お手本ファイルが大きすぎます。');
  return models;
 }
 // Snapshots travel with practice backups, without arbitrary executable SVG syntax.
 function snapshot(raw,char){
  if(!raw||typeof raw.id!=='string'||raw.id.length>96||typeof raw.label!=='string'||raw.label.length>64||!Number.isSafeInteger(raw.revision)||raw.revision<1)fail('記録のお手本情報が正しくありません。');
  if(privateChar(char)&&raw.custom!==true)fail('自作文字のお手本情報が正しくありません。');
  if(raw.lines){if(raw.custom===true&&(!privateChar(char)||raw.char!==char))fail('自作文字のお手本と番号が一致しません。');const lines=paths(raw.lines);return{id:raw.id,label:raw.label,revision:raw.revision,source:'教師登録のお手本',...(raw.custom===true?{custom:true,char:character(char,true)}:{}),...(raw.origin?{origin:origin(raw.origin)}:{}),lines,paths:svg(lines)};}
  const builtin=root.MonjiNameStrokes?.[char];
  if(builtin&&raw.id===builtin.id)return copy(builtin);
  const historic=root.MonjiNameStrokeRevisions?.[char]?.[raw.id];if(historic)return copy(historic);
  // Normal KanjiVG records do not need a new embedded snapshot.
  fail('記録のお手本データが正しくありません。');
 }
 function portable(items){const byId=new Map(),byChar=new Map(),retired=new Set();for(const raw of items||[]){const m=model(raw);if(!m.custom)continue;if(raw.retired!=null&&typeof raw.retired!=='boolean')fail('参照用の字形情報が正しくありません。');if(raw.retired===true)retired.add(m.id);const old=byId.get(m.id);if(old&&old.char!==m.char)fail('自作文字の番号が一致しません。');if(byChar.has(m.char)&&byChar.get(m.char)!==m.id)fail('自作文字の番号が別の文字と重なっています。');if(old&&old.revision===m.revision&&JSON.stringify(old)!==JSON.stringify(m))fail('同じ自作文字に異なるお手本が含まれています。');if(!old||old.revision<m.revision)byId.set(m.id,m);byChar.set(m.char,m.id);}if(byId.size>2000)fail('自作文字の参照情報が多すぎます。');return [...byId.values()].map(m=>({...m,...(retired.has(m.id)?{retired:true}:{})}));}
 // Transport identities are UUIDs; local private-use handles can be reassigned on import.
 function reconcile(incoming,existing=[]){const ids=new Map(existing.map(m=>[m.id,m])),used=new Set([...existing.map(m=>m.char),...incoming.map(m=>m.char)]),mapping={};
  for(const m of incoming)if(m.custom){const same=ids.get(m.id);let ch=same?.custom?same.char:m.char;if(!same&&existing.some(x=>x.char===m.char&&x.id!==m.id)){let cp=0xf0000;while(cp<=0xffffd&&used.has(String.fromCodePoint(cp)))cp++;if(cp>0xffffd)fail('自作文字の番号がいっぱいです。');ch=String.fromCodePoint(cp);}if(ch!==m.char)mapping[m.char]=ch;used.add(ch);}
  const models=incoming.map(m=>({...m,...(mapping[m.char]?{char:mapping[m.char]}:{})}));return{models,mapping};
 }
 function remapBackup(prepared,existing){const prior=existing?[...prepare(existing),...retiredModels(existing.retired)]:[],{models,mapping}=reconcile(prepared.privateModels||[],prior),data=copy(prepared),word=s=>Array.from(s||'',ch=>mapping[ch]||ch).join(''),template=t=>{if(t?.custom)t.char=mapping[t.char]||t.char;};data.privateModels=models;
  for(const r of data.records){r.char=word(r.char);r.word=word(r.word);template(r.template);}
  const d=data.draft;if(d){d.word=word(d.word);if(d.sequence)d.sequence=d.sequence.map(word);if(d.templates){const mapped={};for(const [ch,t]of Object.entries(d.templates)){template(t);mapped[word(ch)]=t;}d.templates=mapped;}for(const item of d.items||[])template(item.template);}
  return data;
 }
 // Referenced private glyphs remain available to old work, but are not active registrations.
 function retiredModels(value){if(value==null)return[];if(!Array.isArray(value)||value.length>2000)fail('参照用の字形情報が正しくありません。');const list=value.map(model),ids=new Set(),chars=new Set();for(const m of list){if(!m.custom||ids.has(m.id)||chars.has(m.char))fail('参照用の字形情報が重複しています。');ids.add(m.id);chars.add(m.char);}return list;}
 function mergePortable(existing,incoming){const state=existing?{models:prepare(existing),selected:{...existing.selected},retired:retiredModels(existing.retired)}:{models:[],selected:{},retired:[]};for(const m of portable(incoming)){const old=[...state.models,...state.retired].find(x=>x.id===m.id);if([...state.models,...state.retired].some(x=>x.char===m.char&&x.id!==m.id)||old&&old.char!==m.char)fail('自作文字の番号が既存のお手本と重なっています。復元を中止しました。');if(!old){const value={...m};delete value.retired;if(m.retired||state.models.length>=200)state.retired.push(value);else{state.models.push(value);state.selected[m.char]=m.id;}}}retiredModels(state.retired);if([...state.models,...state.retired].filter(m=>m.custom).length>2000)fail('自作文字の参照情報が多すぎます。');const result=bundle(state);prepare(result);if(bytes(result)>8*1024*1024)fail('お手本の保存容量を超えています。');return result;}
 class Store{
  constructor(archive){this.archive=archive;this.models=[];this.retired=[];this.selected={};this.queue=Promise.resolve();this.ready=this.read();this.ready.catch(()=>{});}
  async read(){const state=await this.archive.state('teacherTemplates');this.models=[];this.retired=[];this.selected={};if(state){this.models=prepare(state);this.retired=retiredModels(state.retired);for(const [ch,id]of Object.entries(state.selected||{}))if(this.models.some(m=>m.char===ch&&m.id===id))this.selected[ch]=id;}for(const m of this.models)if(m.custom&&!this.selected[m.char])this.selected[m.char]=m.id;await root.MonjiPrivateFont?.install([...this.retired,...this.models]);return this;}
  async list(){await this.ready;return copy(this.models);}
  async resolve(ch){await this.ready;const m=this.models.find(m=>m.char===ch&&m.id===this.selected[ch])||(privateChar(ch)?this.retired.find(m=>m.char===ch):null);return m?{id:m.id,label:m.label,revision:m.revision,source:'教師登録のお手本',...(m.custom?{custom:true,char:m.char}:{}),...(m.origin?{origin:copy(m.origin)}:{}),lines:copy(m.lines),paths:svg(m.lines)}:copy(root.MonjiNameStrokes?.[ch]||null);}
  transact(change){const work=this.queue.then(async()=>{await this.ready;const state={models:copy(this.models),retired:copy(this.retired),selected:{...this.selected}};const result=await change(state);if(state.models.length>200||[...state.models,...state.retired].filter(m=>m.custom).length>2000||bytes(bundle(state))>8*1024*1024)fail('お手本の保存容量を超えています。');const fontCommit=await root.MonjiPrivateFont?.prepare([...state.retired,...state.models]);await this.archive.saveState('teacherTemplates',bundle(state));this.models=state.models;this.retired=state.retired;this.selected=state.selected;fontCommit?.();return result;});this.queue=work.catch(()=>{});return work;}
  save(raw){return this.transact(s=>{let value={...raw};const previous=[...s.models,...s.retired].find(x=>x.id===raw.id);if(!value.char){value.custom=true;value.char=previous?.custom?previous.char:this.allocate([...s.models,...s.retired]);}
   if(!value.label?.trim())value.label=previous?.label||(value.custom?'つくった文字'+(s.models.filter(x=>x.custom).length+1):value.char+'のお手本');const m=model(value);const old=previous;if(old&&old.char!==m.char)fail('別の文字のお手本番号と重なっています。');m.revision=old?old.revision+1:1;s.models=s.models.filter(x=>x.id!==m.id);s.retired=s.retired.filter(x=>x.id!==m.id);s.models.push(m);s.selected[m.char]=m.id;return copy(m);});}
  privateModels(){return copy([...this.retired.map(m=>({...m,retired:true})),...this.models].filter(m=>m.custom));}
  remove(id){return this.transact(async s=>{const removed=s.models.find(m=>m.id===id);if(!removed)fail('削除するお手本が見つかりません。');
   let keep=false;if(removed.custom){const sources=await Promise.all([this.archive.list?.()||[],this.archive.listLessons?.()||[],...['draft','importedRecovery','previousRecovery'].map(k=>this.archive.state(k))]);const includes=value=>typeof value==='string'?value.includes(removed.char):Array.isArray(value)?value.some(includes):value&&typeof value==='object'?Object.values(value).some(includes):false;keep=sources.some(includes);}
   s.models=s.models.filter(m=>m.id!==id);if(s.selected[removed.char]===id){delete s.selected[removed.char];if(!root.MonjiNameStrokes?.[removed.char]){const other=s.models.find(m=>m.char===removed.char);if(other)s.selected[removed.char]=other.id;}}
   if(keep&&!s.retired.some(m=>m.id===id))s.retired.push(copy(removed));retiredModels(s.retired);return{removed:copy(removed),referenced:keep};
  });}
  allocate(models){const used=new Set([...models.map(m=>m.char),...(root.MonjiPrivateFont?.known.keys()||[])]);const values=new Uint32Array(1);root.crypto?.getRandomValues?.(values);const start=values[0]%65534;for(let n=0;n<65534;n++){const ch=String.fromCodePoint(0xf0000+((start+n)%65534));if(!used.has(ch))return ch;}fail('自作文字の番号がいっぱいです。');}
  select(ch,id){return this.transact(s=>{character(ch,privateChar(ch));if(privateChar(ch)&&!id)fail('自作文字は登録したお手本を使用してください。');if(id&&!s.models.some(m=>m.id===id&&m.char===ch))fail('お手本が見つかりません。');if(id)s.selected[ch]=id;else delete s.selected[ch];});}
  async export(){await this.ready;return bundle({models:copy(this.models),selected:{...this.selected}});}
  import(raw){const incoming=prepare(raw);return this.transact(s=>{const adjusted=reconcile(incoming,[...s.models,...s.retired]),selection={};for(const [ch,id]of Object.entries(raw.selected||{}))selection[adjusted.mapping[ch]||ch]=id;let added=0,skipped=0;for(const m of adjusted.models){const old=s.models.find(x=>x.id===m.id);if(old){if(JSON.stringify(old)!==JSON.stringify(m))fail('同じ番号で内容が異なるお手本があります。別のお手本として登録してください。');skipped++;}else{if(m.custom&&s.models.some(x=>x.char===m.char&&x.id!==m.id))fail('自作文字の番号が別のお手本と重なっています。取り込みは中止しました。');s.retired=s.retired.filter(x=>x.id!==m.id);s.models.push(m);added++;}}
   // Keep existing choices. Only adopt the imported selection for newly added characters.
   for(const [ch,id]of Object.entries(selection))if(!s.selected[ch]&&s.models.some(m=>m.id===id&&m.char===ch))s.selected[ch]=id;for(const m of s.models)if(m.custom&&!s.selected[m.char])s.selected[m.char]=m.id;return{added,skipped,remapped:Object.keys(adjusted.mapping).length};});}
 }
 class Editor{
  constructor(app,store){
   this.app=app;this.store=store;this.lines=[];this.current=null;this.token=0;this.editId=null;
   const get=id=>document.getElementById(id);this.modal=get('modalTemplate');if(!this.modal)return;
   this.canvas=get('templateEditorCanvas');this.ctx=this.canvas.getContext('2d');this.status=get('templateStatus');this.char=get('templateCharacter');this.label=get('templateLabel');this.list=get('templateList');
   get('btnTemplateEditor').onclick=()=>this.open();get('btnCloseTemplate').onclick=()=>this.close();
   get('btnTemplateUndo').onclick=()=>{this.cancelStroke();if(this.lines.length){this.lines.pop();this.dirty=true;}this.draw();};
   get('btnTemplateClear').onclick=()=>{this.cancelStroke();if(!this.lines.length||root.confirm('作成中のお手本を消しますか？')){if(this.lines.length)this.dirty=true;this.lines=[];this.draw();}};
   get('btnTemplateNew').onclick=()=>{if(this.dirty&&!root.confirm('保存していないお手本を閉じ、新しく作りますか？'))return;this.cancelStroke();this.editId=null;this.origin=null;this.lines=[];this.custom=false;this.char.disabled=false;this.char.value='';this.label.value='';this.dirty=false;this.draw();};
   get('btnTemplateReplay').onclick=()=>this.replay();
   get('btnTemplateSave').onclick=()=>this.save();get('btnTemplateExport').onclick=()=>this.run(async()=>{this.app.downloadJSON(await store.export(),'monjibotaru4-templates.json');this.say('お手本ファイルを作成しました。学校で決めた場所に保存してください。');});
   this.char.oninput=()=>{this.dirty=true;};this.label.oninput=()=>{this.dirty=true;};
   get('templateFile').onchange=async e=>{this.prepared=null;get('btnTemplateImport').disabled=true;try{const f=e.target.files?.[0];if(!f)return;if(f.size>8*1024*1024)fail('8MB以内のお手本ファイルを選んでください。');const raw=JSON.parse(await f.text()),models=prepare(raw);this.prepared=raw;get('btnTemplateImport').disabled=false;this.say(models.length+'件のお手本を確認しました。「確認して取り込む」で追加します。');}catch(error){this.say(error.message);}};
   get('btnTemplateImport').onclick=()=>this.run(async()=>{if(!this.prepared)return;const result=await store.import(this.prepared);this.prepared=null;get('templateFile').value='';get('btnTemplateImport').disabled=true;await this.refresh();this.say(`追加${result.added}件／重複${result.skipped}件。今の練習は変わりません。次のお題から使用します。`);});
   this.bindPointer();document.addEventListener('visibilitychange',()=>{if(document.hidden)this.cancelStroke();});
   document.addEventListener('keydown',e=>{if(!this.modal.classList.contains('open'))return;if(e.key==='Escape'){e.preventDefault();this.close();}if(e.key==='Tab'){const bs=Array.from(this.modal.querySelectorAll('button,input,select')).filter(x=>!x.disabled&&!x.hidden),first=bs[0],last=bs.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}});
  }
  say(s){this.status.textContent=s;}
  async run(action){if(this.busy)return;this.busy=true;try{await action();}catch(e){this.say('操作できませんでした。'+e.message);}finally{this.busy=false;}}
  async open(){this.app.stopHotaru();this.app.stopAnim();this.app.saveDraft();this.modal.classList.add('open');document.getElementById('btnCloseTemplate').focus?.();await this.run(()=>this.refresh());this.draw();}
  close(){if(this.busy)return;if(this.dirty&&!root.confirm('保存していないお手本があります。閉じますか？'))return;this.cancelStroke();this.modal.classList.remove('open');document.getElementById('btnTemplateEditor').focus?.();this.app.updateOrientation();}
  cancelStroke(){this.stopReplay();this.current=null;this.pointer=null;this.draw();}
  bindPointer(){
   const c=this.canvas,point=e=>{const r=c.getBoundingClientRect();return[Math.max(0,Math.min(109,(e.clientX-r.left)*109/r.width)),Math.max(0,Math.min(109,(e.clientY-r.top)*109/r.height))];};
   c.addEventListener('pointerdown',e=>{if(this.busy||e.button>0)return;if(this.pointer!=null&&!(e.pointerType==='pen'&&this.pointerType!=='pen'))return;e.preventDefault();this.stopReplay();this.pointer=e.pointerId;this.pointerType=e.pointerType;this.current=[point(e)];c.setPointerCapture?.(e.pointerId);this.draw();});
   c.addEventListener('pointermove',e=>{if(e.pointerId!==this.pointer||!this.current)return;e.preventDefault();const p=point(e),last=this.current.at(-1);if(Math.hypot(p[0]-last[0],p[1]-last[1])>=.25){if(this.current.length>=2046){this.cancelStroke();this.say('1画が長すぎます。もう一度短い線で書いてください。');return;}this.current.push(p);}this.draw();});
   c.addEventListener('pointerup',e=>{if(e.pointerId!==this.pointer||!this.current)return;const line=this.current;line.push(point(e));this.current=null;this.pointer=null;try{paths([line]);if(this.lines.length>=128)fail('128画までです。');this.lines.push(line);this.dirty=true;this.say('1画ずつ、書き順に書いてください。');}catch(error){this.say(error.message);}this.draw();});
   for(const type of ['pointercancel','lostpointercapture'])c.addEventListener(type,e=>{if(e.pointerId===this.pointer)this.cancelStroke();});
  }
  stopReplay(){this.token++;}
  draw(lines=this.lines){
   if(!this.ctx)return;const ctx=this.ctx,size=600;ctx.clearRect(0,0,size,size);ctx.save();ctx.scale(size/109,size/109);ctx.strokeStyle='#d0d9cf';ctx.lineWidth=.3;ctx.setLineDash?.([2,2]);for(const v of [54.5]){ctx.beginPath();ctx.moveTo(v,0);ctx.lineTo(v,109);ctx.moveTo(0,v);ctx.lineTo(109,v);ctx.stroke();}ctx.setLineDash?.([]);
   const stroke=(line,color)=>{if(!line?.length)return;ctx.beginPath();ctx.moveTo(...line[0]);for(const p of line.slice(1))ctx.lineTo(...p);ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.lineJoin=ctx.lineCap='round';ctx.stroke();};
   lines.forEach((line,i)=>{stroke(line,'#334e3d');ctx.fillStyle='#255bb1';ctx.font='4px sans-serif';ctx.fillText(String(i+1),line[0][0]-4,line[0][1]-2);});stroke(this.current,'#167ca4');ctx.restore();document.getElementById('templateStrokeCount').textContent=this.lines.length+'画';
  }
  async replay(){if(!this.lines.length)return;this.cancelStroke();const token=++this.token;for(let i=0;i<this.lines.length;i++){const line=this.lines[i];for(let j=2;j<=line.length;j+=Math.max(1,Math.ceil(line.length/20))){if(token!==this.token||!this.modal.classList.contains('open'))return;this.draw([...this.lines.slice(0,i),line.slice(0,j)]);await new Promise(r=>setTimeout(r,25));}this.draw(this.lines.slice(0,i+1));await new Promise(r=>setTimeout(r,200));}if(token===this.token)this.draw();}
  async save(){await this.run(async()=>{this.cancelStroke();const ch=root.MonjiText.normalize(this.char.value.trim());if(ch)character(ch);const id=this.editId||'teacher-'+(root.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));const m=await this.store.save({id,char:ch,label:this.label.value.trim(),revision:1,custom:this.custom===true,origin:this.origin,lines:this.lines});this.editId=m.id;this.custom=!!m.custom;this.char.value=m.custom?'':m.char;this.char.disabled=!!m.custom;this.label.value=m.label;this.dirty=false;await this.refresh();if(this.app.currentCategoryTab==='names')this.app.populateGrid('names');this.say('保存しました。次にこの文字のお題を始めたときから使用します。今の練習や過去の作品は変わりません。');});}
  async remove(m){
   if(this.busy)return;const current=this.editId===m.id;
   if(!root.confirm('「'+m.label+'」'+(m.custom?'の文字とお手本':'のお手本')+'を登録一覧から削除しますか？\n過去の作品帳と、登録済みのお題・練習途中は残します。'+(current?'\n編集中の変更も破棄します。':'')))return;
   await this.run(async()=>{await this.store.remove(m.id);if(current&&this.editId===m.id){this.cancelStroke();this.editId=null;this.origin=null;this.custom=false;this.char.disabled=false;this.char.value='';this.label.value='';this.lines=[];this.dirty=false;this.draw();}await this.refresh();if(this.app.currentCategoryTab==='names')this.app.populateGrid('names');this.say('削除しました。過去の作品帳や今の練習、登録済みのお題は残しています。');});
  }
  async refresh(){
   const models=await this.store.list();this.list.replaceChildren();
   for(const ch of [...new Set([...Object.keys(root.MonjiNameStrokes||{}),...models.map(m=>m.char)])]){
    const row=document.createElement('div');row.className='template-choice';const label=document.createElement('label');const title=privateChar(ch)?models.find(m=>m.char===ch)?.label||'自作文字':ch;const picture=document.createElement('img');picture.className='template-glyph-preview';picture.alt='';picture.setAttribute('aria-hidden','true');const caption=document.createElement('span');caption.textContent=(privateChar(ch)?'（'+title+'）':title)+'のお手本 ';label.append(picture,caption);const select=document.createElement('select');select.setAttribute('aria-label',(root.MonjiNameStrokes?.[ch]?.label||title)+'のお手本を選ぶ');
    const updatePicture=()=>{const m=models.find(m=>m.char===ch&&m.id===select.value),strokes=m?svg(m.lines):root.MonjiNameStrokes?.[ch]?.paths;picture.hidden=!strokes;if(strokes)picture.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109"><g fill="none" stroke="#304f3b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">'+strokes.map(d=>'<path d="'+d+'"/>').join('')+'</g></svg>');};
    const base=document.createElement('option');base.value='';base.textContent=root.MonjiNameStrokes?.[ch]?.label||'標準のお手本（対応している場合）';if(!privateChar(ch))select.append(base);
    for(const m of models.filter(m=>m.char===ch)){const o=document.createElement('option');o.value=m.id;o.textContent=m.label+' 第'+m.revision+'版';select.append(o);}select.value=this.store.selected[ch]||'';select.onchange=()=>this.run(async()=>{try{await this.store.select(ch,select.value);updatePicture();this.say('次のお題から選んだお手本を使います。');}catch(error){select.value=this.store.selected[ch]||'';throw error;}});updatePicture();label.append(select);row.append(label);
    if(root.MonjiNameStrokes?.[ch]){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent='標準のお手本を見て調整';b.onclick=()=>{if(this.dirty&&!root.confirm('保存していない内容を閉じますか？'))return;this.cancelStroke();const builtin=root.MonjiNameStrokes[ch];this.custom=false;this.char.disabled=false;this.char.value=ch;this.label.value=builtin.label+' 調整';this.lines=this.app.templateLines(builtin.paths);this.origin={source:builtin.source,license:builtin.source.includes('AnimCJK')?'Arphic-Public-License':'CC-BY-SA-3.0'};this.editId=null;this.dirty=true;this.draw();this.canvas.scrollIntoView?.({block:'nearest'});this.say('標準のお手本をコピーしました。筆順を再生し、必要に応じて最後の画から戻して書き直し、別のお手本として保存できます。');};row.append(b);}

    for(const m of models.filter(m=>m.char===ch)){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=m.label+'を編集';b.onclick=()=>{if(this.dirty&&!root.confirm('保存していない内容を閉じますか？'))return;this.stopReplay();this.cancelStroke();this.char.value=m.custom?'':m.char;this.custom=!!m.custom;this.char.disabled=!!m.custom;this.label.value=m.label;this.lines=copy(m.lines);this.origin=m.origin;this.editId=m.id;this.dirty=false;this.draw();};const item=document.createElement('div');item.className='template-item';item.dataset.templateId=m.id;const remove=document.createElement('button');remove.type='button';remove.className='btn template-delete';remove.textContent=m.custom?'この文字・お手本を削除':'このお手本を削除';remove.setAttribute('aria-label',m.label+'を削除');remove.onclick=()=>this.remove(m);item.append(b,remove);row.append(item);}this.list.append(row);
   }
  }
 }
 root.MonjiTemplates={Store,Editor,prepare,model,paths,svg,snapshot,character,portable,mergePortable,reconcile,remapBackup};
 if(typeof module!=='undefined')module.exports=root.MonjiTemplates;
})(globalThis);
