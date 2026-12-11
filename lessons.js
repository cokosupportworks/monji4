(function(root){
 'use strict';
 const letters=value=>(root.MonjiText?.split||Array.from)(value);
 function invalid(message){const error=new Error(message);error.childMessage=message;return error;}
 function normalize(input){
  const raw=String(input.word||'').trim();
  if((root.MonjiText?.hasLongNumber||((s)=>/[0-9０-９]{3,}/.test(s)))(raw))throw invalid('すうじは９９までにしてください');
  const word=(root.MonjiText?.normalize||(s=>s.normalize('NFC')))(raw);
  if(!word)throw invalid('れんしゅうする もじを いれてね。');
  if(/\s/u.test(word))throw invalid('もじと もじの あいだは、あけずに いれてね。');
  if(letters(word).length>20)throw invalid('20もじまでで つくってね。');
  const label=String(input.label||'').trim();if(Array.from(label).length>32)throw invalid('なまえは 32もじまでに してね。');
  return{word,label:label||word,hasLabel:!!label,id:input.id||null};
 }
 class LessonLibrary{
  constructor(options){
   this.options=options;this.archive=options.archive;this.records=[];this.generation=0;this.queue=[];this.mode='single';this.played=[];this.historyWrites=Promise.resolve();
   const get=id=>document.getElementById(id);this.word=get('customInput');this.label=get('customLabel');this.status=get('lessonStatus');
   this.save=get('btnSaveLesson');this.start=get('btnApplyCustom');this.cancel=get('btnCancelLessonEdit');
   this.list=get('savedLessonList');this.trash=get('archivedLessonList');
   this.lockKeyboard();
   for(const type of (root.MonjiTouchInput?.isIPad()?['touchstart']:['pointerdown','touchstart']))this.word.addEventListener(type,()=>this.unlockKeyboard());
   this.word.addEventListener('click',()=>{this.unlockKeyboard();this.word.focus?.();});
   for(const type of ['input','select','keyup','click'])this.word.addEventListener(type,()=>this.rememberInputSelection());
   this.word.addEventListener('blur',()=>this.rememberInputSelection(true));
   // Capture the caret before a palette button takes focus. Never focus the input here.
   for(const type of (root.MonjiTouchInput?.isIPad()?['touchstart']:['pointerdown','touchstart']))document.addEventListener(type,event=>{
    if(event.target?.closest?.('.char-card')||['btnDakuten','btnHandakuten','btnSmallKana'].includes(event.target?.closest?.('button')?.id))this.lockKeyboard();
   },true);

   this.save.onclick=()=>this.saveWord({id:this.editingId,word:this.word.value,label:this.label.value},false);
   this.start.onclick=()=>{
    try{const data=normalize({word:this.word.value});if(!this.checkStartOrientation(this.start))return;if(this.options.start(data.word)===false)this.say('いまの もじが おちついてから、もういちど おしてね。');else this.rememberSource();}
    catch(error){this.say(error.childMessage||'もじを たしかめてね。');}
   };
   this.cancel.onclick=()=>this.clearEditor();
   get('btnOpenSelect').addEventListener('click',()=>{this.setSource(this.lastSource||this.source||'keys');this.syncDraft();this.refresh();const revision=this.sourceRevision;this.historyReady.then(()=>{if(this.sourceRevision===revision)this.setSource(this.lastSource||this.source||'keys');this.drawPlayed();});});
   this.queueList=get('lessonQueueList');this.queueStart=get('btnStartLessonQueue');
   this.queueStart.onclick=()=>{
    try {const pending=this.word.value.trim()?normalize({word:this.word.value}).word:null;const words=[...this.queue,...(pending?[pending]:[])];
     if(!words.length)throw invalid('もじを えらんで おだいを つくってね。');if(words.length>20)throw invalid('おだいは 20こまで ならべられるよ。');
     if(!this.checkStartOrientation(this.queueStart))return;
     if(this.options.startSequence?.(words)===false)this.say('いまの もじが おちついてから、おしてね。');else this.rememberSource();
    }catch(error){this.say(error.childMessage||'おだいを たしかめてね。');}
   };
   get('btnClearLessonQueue').onclick=()=>{this.queue=[];this.clearEditor();};
   for(const [id,kind]of [['btnDakuten','dakuten'],['btnHandakuten','handakuten'],['btnSmallKana','small']])get(id).onclick=()=>this.modifyLast(kind);
   get('btnSourceHistory').onclick=()=>this.setSource('history');get('btnSourceKeys').onclick=()=>this.setSource('keys');get('btnSourceSaved').onclick=()=>this.setSource('saved');
   get('btnSingleMode').onclick=()=>this.setMode('single');get('btnSequenceMode').onclick=()=>this.setMode('sequence');
   get('btnDraftBackspace').onclick=()=>{const rest=letters(this.word.value).slice(0,-1);this.word.value=root.MonjiText?.join?root.MonjiText.join(rest):rest.join('');this.syncDraft();};
   get('btnDraftClear').onclick=()=>{this.word.value='';this.syncDraft();};
   get('btnQueueDraft').onclick=()=>{try{const data=normalize({word:this.word.value});if(this.addQueue(data.word)){this.clearEditor();this.say('おだいを ならべたよ。つぎの おだいを つくれるよ。');}}catch(error){this.say(error.childMessage);}};
   this.word.oninput=e=>{
    if(!e?.isComposing&&root.MonjiText?.SEP&&this.word.value.includes(root.MonjiText.SEP)){
     const raw=this.word.value,pos=this.word.selectionStart,cleaned=root.MonjiText.normalize(raw);
     if(cleaned!==raw){const diff=raw.length-cleaned.length;this.word.value=cleaned;if(Number.isInteger(pos))this.word.setSelectionRange?.(Math.max(0,pos-diff),Math.max(0,pos-diff));}
    }
    this.syncDraft();try{if(this.word.value)normalize({word:this.word.value});this.say('');}catch(error){this.say(error.childMessage);}
   };this.word.onkeydown=e=>{if(this.deletePrivate(e))return;if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();this.mode==='single'?this.start.click():this.queueStart.click();}};
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&!document.querySelector('#orientationPopup.open')&&!document.querySelector('.reading-modal.open')&&get('modalSelect').classList.contains('open'))get('btnCloseSelect').click();});
   this.drawQueue();this.setMode('single');this.setSource('keys');
   this.historyReady=this.loadPlayed();
   if(root.ResizeObserver){this.composerObserver=new root.ResizeObserver(()=>this.queueLabelFit());const panel=document.querySelector('#modalSelect .selection-composer');if(panel)this.composerObserver.observe(panel);}
   root.addEventListener?.('resize',()=>this.queueLabelFit());
   document.fonts?.ready?.then(()=>this.queueLabelFit());
  }
  queueLabelFit(){
   if(!root.getComputedStyle||this.labelFitFrame!=null)return;
   this.labelFitFrame=root.requestAnimationFrame(()=>{this.labelFitFrame=null;this.fitComposerLabels();});
  }
  fitComposerLabels(){
   for(const element of document.querySelectorAll('#modalSelect .selection-composer .btn'))this.fitSingleLine(element);
   const heading=document.querySelector('#lessonQueuePanel h3');if(heading)this.fitSingleLine(heading);
  }
  fitSingleLine(element){
   if(!element.clientWidth||!root.getComputedStyle)return;
   element.style.fontSize='';
   const preferred=parseFloat(root.getComputedStyle(element).fontSize);
   if(!Number.isFinite(preferred)||element.scrollWidth<=element.clientWidth)return;
   let low=.5,high=preferred;
   // Measure the actual font and available width, including the device's font metrics.
   for(let i=0;i<12;i++){
    const size=(low+high)/2;element.style.fontSize=size+'px';
    if(element.scrollWidth<=element.clientWidth)low=size;else high=size;
   }
   element.style.fontSize=low+'px';
  }
  deletePrivate(e){
   if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!['Backspace','Delete'].includes(e.key))return false;
   const value=this.word.value,a=this.word.selectionStart,b=this.word.selectionEnd;if(!Number.isInteger(a)||!Number.isInteger(b))return false;
   const sep=root.MonjiText?.SEP;
   if(sep&&a===b){
    if(e.key==='Backspace'&&a>=2&&value[a-1]===sep){e.preventDefault();const next=root.MonjiText.normalize(value.slice(0,a-2)+value.slice(a));this.word.value=next;const pos=Math.max(0,a-2);this.word.setSelectionRange?.(pos,pos);this.syncDraft();return true;}
    if(e.key==='Delete'&&value[a]===sep&&a+2<=value.length){e.preventDefault();const next=root.MonjiText.normalize(value.slice(0,a)+value.slice(a+2));this.word.value=next;this.word.setSelectionRange?.(a,a);this.syncDraft();return true;}
   }
   if(!root.MonjiPrivateFont)return false;
   let at=0,start=a,end=b,hit=false;for(const ch of letters(value)){while(sep&&value[at]===sep)at++;const next=at+ch.length;if((root.MonjiPrivateFont.isPrivate(ch)||Array.from(ch).slice(1).some(root.MonjiText?.selector||(()=>false)))&&((a!==b&&at<b&&next>a)||(a===b&&(e.key==='Backspace'?at<a&&next>=a:at<=a&&next>a)))){start=Math.min(start,at);end=Math.max(end,next);hit=true;}at=next;}
   if(!hit)return false;e.preventDefault();this.word.value=value.slice(0,start)+value.slice(end);this.word.setSelectionRange?.(start,start);this.syncDraft();return true;
  }
  checkStartOrientation(button){
   if(this.options.canStart?.()!==false)return true;
   this.options.onOrientationRequired?.(button);return false;
  }
  setSource(source){
   this.sourceRevision=(this.sourceRevision||0)+1;this.source=source;document.getElementById('presetPanel').hidden=source!=='keys';document.getElementById('savedLessonsPanel').hidden=source!=='saved';document.getElementById('playedLessonsPanel').hidden=source!=='history';document.getElementById('btnSourceHistory').setAttribute('aria-pressed',String(source==='history'));if(source==='history')this.drawPlayed();
   document.getElementById('btnSourceKeys').setAttribute('aria-pressed',String(source==='keys'));document.getElementById('btnSourceSaved').setAttribute('aria-pressed',String(source==='saved'));
  }
  async loadPlayed(){
   try{
    const saved=await this.archive.state?.('playedLessons');const source=await this.archive.state?.('lessonSource');
    if(!this.sourceRemembered&&['keys','history','saved'].includes(source))this.lastSource=source;
    const rows=Array.isArray(saved)?saved:(await this.archive.list?.()||[]).map(r=>({word:r.word||r.char,at:r.practiceStartedAt||r.date}));
    const seen=new Set();this.played=[];for(const row of rows){try{const word=normalize({word:row.word}).word;if(!seen.has(word)){seen.add(word);this.played.push({word,at:row.at||''});}}catch{}if(this.played.length===20)break;}
    this.drawPlayed();
   }catch{this.say('やった おだいを ひらけなかったよ。');}
  }
  rememberSource(){this.sourceRemembered=true;this.lastSource=this.source;Promise.resolve(this.archive.saveState?.('lessonSource',this.lastSource)).catch(()=>this.say('タブを おぼえられなかったよ。'));}
  async recordPractice(word){
   await this.historyReady;try{word=normalize({word}).word;}catch{return;}
   this.played=[{word,at:new Date().toISOString()},...this.played.filter(r=>r.word!==word)].slice(0,20);this.drawPlayed();return this.savePlayed();
  }
  savePlayed(){const copy=this.played.map(r=>({...r}));this.historyWrites=this.historyWrites.catch(()=>{}).then(()=>this.archive.saveState?.('playedLessons',copy));return this.historyWrites.then(()=>true,()=>{this.say('りれきを セーブできなかったよ。');return false;});}
  drawPlayed(){
   const list=document.getElementById('playedLessonList');if(!list)return;list.replaceChildren();
   for(const record of this.played){const row=document.createElement('div');row.className='played-lesson';const label=document.createElement('strong');label.textContent=record.word;
    const choose=document.createElement('button');choose.className='btn';choose.textContent='おだいにいれる';choose.onclick=()=>this.choose({...record,id:null});
    const remove=document.createElement('button');remove.className='btn';remove.textContent='けす';remove.onclick=async()=>{remove.disabled=true;const index=this.played.indexOf(record);this.played=this.played.filter(r=>r.word!==record.word);this.drawPlayed();if(!await this.savePlayed()){if(!this.played.some(r=>r.word===record.word))this.played.splice(Math.max(0,index),0,record);this.played=this.played.slice(0,20);this.drawPlayed();}};row.append(label,choose,remove);list.append(row);
   }
   if(!this.played.length){const p=document.createElement('p');p.textContent='まだ やった おだいは ないよ。';list.append(p);}
  }
  async deleteSaved(record){
   if(this.busy||typeof root.window?.confirm!=='function'||!root.window.confirm('ほんとうに けしても いいですか？'))return;
   this.lock(true);try{await this.archive.deleteLesson(record.id);if(this.editingId===record.id)this.clearEditor();if(this.selectedLessonId===record.id)this.selectedLessonId=null;await this.refresh();this.say('おだいブックから けしたよ。');}catch{this.say('けせなかったよ。もういちど ためしてね。');}finally{this.lock(false);}
  }
  setMode(mode){
   this.mode=mode;const sequence=mode==='sequence';document.getElementById('lessonQueuePanel').hidden=!sequence;document.getElementById('btnQueueDraft').hidden=!sequence;this.start.hidden=sequence;this.queueStart.hidden=!sequence;
   document.getElementById('btnSingleMode').setAttribute('aria-pressed',String(!sequence));document.getElementById('btnSequenceMode').setAttribute('aria-pressed',String(sequence));this.syncDraft();
  }
  rememberInputSelection(onBlur=false){
   if(!onBlur&&document.activeElement!==this.word)return;
   if(this.word.readOnly)return;
   const start=this.word.selectionStart,end=this.word.selectionEnd;
   if(Number.isInteger(start)&&Number.isInteger(end))this.paletteCaret={value:this.word.value,start,end};
  }
  lockKeyboard(){
   this.rememberInputSelection();this.word.readOnly=true;this.word.setAttribute('inputmode','none');
   if(document.activeElement===this.word)this.word.blur?.();
  }
  unlockKeyboard(){this.word.readOnly=false;this.word.setAttribute('inputmode','text');}
  appendCharacter(char){
   if(this.busy)return;this.lockKeyboard();
   const value=this.word.value,caret=this.paletteCaret?.value===value?this.paletteCaret:null;
   const start=caret?.start??this.word.selectionStart??value.length,end=caret?.end??this.word.selectionEnd??start;
   const norm=root.MonjiText?.normalize||(s=>s.normalize('NFC')),sep=root.MonjiText?.SEP||'';
   let before=value.slice(0,start),after=value.slice(end),inserted=String(char);
   if(sep&&/^[0-9]{1,2}$/.test(inserted)){
    if(/[0-9０-９]$/.test(before))inserted=sep+inserted;
    if(/^[0-9０-９]/.test(after))inserted=inserted+sep;
   }
   const next=norm(before+inserted+after);
   if(letters(next).length>20){this.say('１つの おだいは 20もじまでだよ。');return;}
   this.word.value=next;
   const prefix=norm(before+(sep&&inserted.endsWith(sep)?inserted.slice(0,-1):inserted));
   this.paletteCaret={value:next,start:prefix.length,end:prefix.length};this.syncDraft();this.options.onCharacter?.(next,prefix.length);
   try{normalize({word:this.word.value});this.say('');}catch(error){this.say(error.childMessage||'');}
  }
  modifyLast(kind){
   if(this.busy)return;this.lockKeyboard();
   const chars=letters((root.MonjiText?.normalize||(s=>s.normalize('NFC')))(this.word.value)),last=chars.at(-1);
   if(!last){this.say('さきに もじを えらんでね。');return;}
   const plain=last.normalize('NFD')[0];let next;
   if(kind==='small'){
    const large='あいうえおやゆよつわアイウエオヤユヨツワ',small='ぁぃぅぇぉゃゅょっゎァィゥェォャュョッヮ';
    const i=large.indexOf(last),j=small.indexOf(last);next=i>=0?small[i]:j>=0?large[j]:null;
   }else{
    const allowed=kind==='dakuten'?'うかきくけこさしすせそたちつてとはひふへほウカキクケコサシスセソタチツテトハヒフヘホ':'はひふへほハヒフヘホ';
    if(allowed.includes(plain)){const marked=(plain+(kind==='dakuten'?'\u3099':'\u309a')).normalize('NFC');next=last===marked?plain:marked;}
   }
   if(!next){this.say('この もじは かえられないよ。ほかの もじを えらんでね。');return;}
   chars[chars.length-1]=next;this.word.value=root.MonjiText?.join?root.MonjiText.join(chars):chars.join('');this.syncDraft();this.say('');this.options.onCharacter?.(this.word.value,this.word.value.length);
  }
  choose(record){if(this.busy)return;this.lockKeyboard();this.selectedLessonId=record.id;this.updateSelection();this.editingId=null;this.cancel.hidden=true;this.save.textContent='おだいブックにセーブする';this.word.value=record.word;this.label.value='';this.syncDraft();this.say('おだいに いれたよ。たしかめてから「はじめる」を おしてね。');}
  syncDraft(){
   const chars=letters((root.MonjiText?.normalize||(s=>s.normalize('NFC')))(this.word.value));
   const word=root.MonjiText?.join?root.MonjiText.join(chars):chars.join('');
   const selected=this.records.find(r=>r.id===this.selectedLessonId);if(selected&&selected.word!==word)this.selectedLessonId=null;
   this.updateSelection();
   document.getElementById('draftCount').textContent=chars.length+' / 20もじ';
   let valid=true;try{normalize({word:this.word.value});}catch{valid=false;}
   document.getElementById('draftTitle').textContent=this.mode==='sequence'?(this.queue.length+1)+'こめの おだい':'いま つくっている おだい';
   this.save.disabled=this.busy||!valid;this.start.disabled=this.busy||!valid;document.getElementById('btnQueueDraft').disabled=this.busy||!valid||this.queue.length>=20;
   document.getElementById('btnDraftBackspace').disabled=!chars.length;document.getElementById('btnDraftClear').disabled=!chars.length;
   const count=this.queue.length+(this.word.value.trim()?1:0);
   this.queueStart.disabled=this.busy||count===0||count>20||!!this.word.value.trim()&&!valid;
   this.queueStart.textContent=count?count+'この おだいで はじめる':'ならべた おだいで はじめる';
   this.renderQueue();this.queueLabelFit();this.options.onDraftChange?.();
  }
  addQueue(word){if(this.queue.length>=20){this.say('おだいは 20こまで ならべられるよ。');return false;}this.queue.push(word);this.drawQueue();return true;}
  drawQueue(){this.syncDraft();}
  renderQueue(){
   const pending=this.word.value.trim(),entries=[...this.queue,...(pending?[pending]:[])];
   const signature=JSON.stringify([this.queue.length,...entries]);if(signature===this.queueSignature)return;this.queueSignature=signature;
   const follow=!!pending||this.queue.length>(this.queueShownLength||0);this.queueShownLength=this.queue.length;
   this.queueList.replaceChildren();
   entries.forEach((word,index)=>{
    const draft=index===this.queue.length,item=document.createElement('li');item.className=draft?'queue-current':'';
    item.dataset.word=word;item.dataset.pending=String(draft);const label=document.createElement('span');label.textContent=(index+1)+'．'+word;
    if(draft){const badge=document.createElement('small');badge.className='queue-draft-badge';badge.textContent='いまの おだい';label.append(badge);}
    const remove=document.createElement('button');remove.className='btn';remove.textContent='はずす';remove.setAttribute('aria-label',`${index+1}こめを はずす`);remove.onclick=()=>{if(draft)this.clearEditor();else{this.queue.splice(index,1);this.drawQueue();}};
    const move=delta=>{
     if(entries.length>20){this.say('おだいは 20こまで ならべられるよ。');return;}
     if(pending){try{normalize({word:pending});}catch(error){this.say(error.childMessage);return;}this.queue.push(pending);this.word.value='';this.editingId=null;this.label.value='';this.cancel.hidden=true;this.save.textContent='おだいブックにセーブする';}
     const next=index+delta;if(next<0||next>=this.queue.length)return;
     [this.queue[index],this.queue[next]]=[this.queue[next],this.queue[index]];this.drawQueue();
    };
    const up=document.createElement('button'),down=document.createElement('button');up.className=down.className='btn';up.textContent='まえへ';down.textContent='あとへ';up.disabled=index===0;down.disabled=index===entries.length-1;up.onclick=()=>move(-1);down.onclick=()=>move(1);
    item.append(label,up,down,remove);this.queueList.append(item);
   });
   if(follow)this.queueList.scrollTop=this.queueList.scrollHeight||0;
  }
  updateSelection(){
   for(const row of this.list.querySelectorAll('.saved-lesson')){const selected=row.dataset.lessonId===this.selectedLessonId;row.classList.toggle('is-selected',selected);row.querySelector('.saved-lesson-choice')?.setAttribute('aria-pressed',String(selected));}
  }
  say(text){this.status.textContent=text;}
  lock(busy){this.busy=busy;for(const button of [this.save,this.start,this.cancel])button.disabled=busy;for(const button of this.list.querySelectorAll('.saved-lesson-choice'))button.disabled=busy;this.syncDraft();}
  clearEditor(){
   this.paletteCaret=null;this.lockKeyboard();
   this.editingId=null;this.word.value='';this.label.value='';this.cancel.hidden=true;
   this.save.textContent='おだいブックにセーブする';this.syncDraft();
  }
  edit(record){
   if(this.busy)return;this.editingId=record.id;this.word.value=record.word;this.label.value=record.label===record.word?'':record.label;
   this.cancel.hidden=false;this.save.textContent='このおだいに かきかえる';
   this.say('もじを なおして、「このおだいに かきかえる」を おしてね。');
   this.syncDraft();document.getElementById('quickRegistration').scrollIntoView?.({block:'nearest',behavior:'auto'});
  }
  async refresh(){
   const token=++this.generation;
   try{const records=await this.archive.listLessons();if(token!==this.generation)return false;this.records=records;this.draw();return true;}
   catch{if(token===this.generation)this.say('つくった おだいを ひらけなかったよ。おとなのひとに おしえてね。');return false;}
  }
  async saveWord(input,clear=false){
   if(this.busy)return;let data;
   try{data=normalize(input);}catch(error){this.say(error.childMessage);return;}
   this.lock(true);
   try{
    const result=await this.archive.saveLesson({...data,label:input.label});
    this.lastSavedId=result.lesson.id;this.selectedLessonId=result.lesson.id;
    if(clear)this.clearEditor();else{this.editingId=null;this.label.value='';this.cancel.hidden=true;this.save.textContent='おだいブックにセーブする';this.syncDraft();}
    if(!await this.refresh()){this.say('おだいは のこしたよ。いちらんを ひらきなおしてね。');return;}
    this.say(result.action==='restored'?'おだいを もどしたよ。':result.action==='existing'?'この おだいは、もう あるよ。':result.action==='updated'?'おだいを なおしたよ。':'おだいを セーブしたよ。「おだいブック」から えらべるよ。');
   }catch(error){this.say(error.childMessage||'おだいを のこせなかったよ。おとなのひとに おしえてね。');}
   finally{this.lock(false);}
  }
  async shelve(record,archived){
   if(this.busy)return;this.lock(true);
   try{const result=await this.archive.archiveLesson(record.id,archived);if(!result)throw new Error('missing');if(this.editingId===record.id)this.clearEditor();await this.refresh();this.say(archived?'おだいをかくしたよ。「かくしたおだい」から もどせるよ。':'おだいを もどしたよ。');}
   catch{this.say('おだいを かくせなかったよ。もういちど ためしてね。');}
   finally{this.lock(false);}
  }
  draw(){
   this.list.replaceChildren();this.trash.replaceChildren();
   const matches=this.records;
   const active=matches.filter(record=>!record.archived),archived=matches.filter(record=>record.archived);
   let shown=0;const more=document.createElement('button');more.className='btn lesson-more';more.textContent='もっと みる';
   const card=(record,restoring)=>{
    const row=document.createElement('div');row.className='saved-lesson';row.dataset.lessonId=record.id;row.classList.toggle('is-selected',!restoring&&record.id===this.selectedLessonId);
    const choose=document.createElement('button');choose.type='button';choose.className='saved-lesson-choice';choose.disabled=!!this.busy;choose.setAttribute('aria-pressed',String(!restoring&&record.id===this.selectedLessonId));
    const label=document.createElement('strong');label.textContent=record.label;
    const text=document.createElement('span');text.textContent=record.label===record.word?'おだいに いれる':record.word;
    choose.append(label,text);choose.onclick=()=>this.choose(record);
    const tools=document.createElement('div');tools.className='lesson-tools';
    if(restoring){const restore=document.createElement('button');restore.className='btn';restore.textContent='もどす';restore.onclick=()=>this.shelve(record,false);tools.append(restore);choose.disabled=true;}
    else{
     const edit=document.createElement('button');edit.className='btn';edit.textContent='かきなおす';edit.onclick=()=>this.edit(record);
     const hide=document.createElement('button');hide.className='btn';hide.textContent='かくす';hide.onclick=()=>this.shelve(record,true);const remove=document.createElement('button');remove.className='btn';remove.textContent='けす';remove.onclick=()=>this.deleteSaved(record);tools.append(edit,remove,hide);

    }
    if(restoring)row.append(choose,tools);else{const management=document.createElement('details');const summary=document.createElement('summary');summary.textContent='かきなおす・けす・かくす';management.className='lesson-management';management.append(summary,tools);row.append(choose,management);}return row;
   };
   const append=()=>{for(const record of active.slice(shown,shown+24))this.list.append(card(record,false));shown+=24;more.hidden=shown>=active.length;};
   append();more.onclick=append;this.list.append(more);
   if(!active.length){const empty=document.createElement('p');empty.className='lesson-empty';empty.textContent='まだ おだいが ないよ。もじを おして つくり、セーブしてね。';this.list.append(empty);}
   for(const record of archived)this.trash.append(card(record,true));
   if(!archived.length){const empty=document.createElement('p');empty.textContent='かくしたおだいは ないよ。';this.trash.append(empty);}
  }
 }
 root.MonjiLessons={normalize,invalid,LessonLibrary};
 if(typeof module!=='undefined')module.exports=root.MonjiLessons;
})(globalThis);
