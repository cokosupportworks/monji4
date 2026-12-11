/* Reading support is separate from handwriting evaluation and never edits ink. */
(function(root){
 'use strict';
 const split=value=>(root.MonjiText?.split||Array.from)(value);
 const clone=value=>JSON.parse(JSON.stringify(value));
 const hira=value=>String(value).normalize('NFC').replace(/[ァ-ヶ]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-0x60));
 const BASIC='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔ';
 const phonetic=text=>typeof text==='string'&&!!text.trim()&&/^[ぁ-ゖァ-ヶー、。0-9０-９\s!?！？・…]+$/u.test(text);
 const hasSound=item=>!!(item&&(item.audio||phonetic(item.reading)));
 const error=message=>{throw new Error(message);};
 const plain=(value,max=120)=>{if(typeof value!=='string'||value.length>max)error('読みの文字数を確認してください。');return value.normalize('NFC').trim();};
 function clip(value){if(value==null||value==='')return '';if(typeof value!=='string'||value.length>2800000||!/^data:audio\/(?:mpeg|mp3|mp4|m4a|x-m4a|wav|wave|x-wav|aac|ogg|webm);base64,[A-Za-z0-9+/]+=*$/.test(value))error('音声ファイルの形式または大きさを確認してください。');return value;}
 function numberReading(value){
  const digits=String(value).normalize('NFKC');if(!/^[0-9]{1,2}$/.test(digits))return '';const n=Number(digits),ones=['ぜろ','いち','に','さん','よん','ご','ろく','なな','はち','きゅう'];if(n<10)return ones[n];return (n<20?'':ones[Math.floor(n/10)])+'じゅう'+(n%10?ones[n%10]:'');
 }
 function composeUnits(units){
  let result='',spoken=false;for(const unit of units){if(unit.reading?.trim()){result+=unit.reading.trim();spoken=true;}else if(['、','。'].includes(unit.text))result+=unit.text;else if(spoken&&['ー','っ','ッ'].includes(unit.text))result+=hira(unit.text);else return '';}
  return spoken?result:'';
 }
 function autoProfile(word){
  const chars=split(word),units=[];
  for(const char of chars){const h=hira(char);
   if('ゃゅょぁぃぅぇぉゎ'.includes(h)&&units.length&&BASIC.includes(hira(units.at(-1).text).at(-1))){units.at(-1).text+=char;units.at(-1).reading+=h;continue;}
   units.push({text:char,reading:numberReading(char)||(BASIC.includes(h)?h:''),other:'',audio:''});
  }
  return {word,reading:composeUnits(units),audio:'',units,readingMode:'auto'};
 }
 function fillDefaults(saved,base){
  const compatible=!saved.reading||saved.readingMode==='auto'||hira(saved.reading)===hira(base.reading);if(!compatible)return saved;
  let start=0;const units=saved.units.map(unit=>{const end=start+split(unit.text).length,from=start;start=end;if(hasSound(unit))return unit;let at=0;const selected=base.units.filter(u=>{const a=at;at+=split(u.text).length;return a>=from&&at<=end;});if(selected.map(u=>u.text).join('')!==unit.text)return unit;const reading=composeUnits(selected);return reading?{...unit,reading}:unit;});
  return {...saved,units,reading:saved.readingMode==='auto'?composeUnits(units):saved.reading};
 }
 function normalizeProfile(raw){
  if(!raw||typeof raw!=='object')error('読みの登録内容が正しくありません。');
  const word=plain(raw.word,80);if(!word||/\s/u.test(word)||split(word).length>20)error('お題は空白なしの20文字以内にしてください。');
  const enteredReading=plain(raw.reading),readingMode=raw.readingMode==='manual'?'manual':raw.readingMode==='auto'||!enteredReading?'auto':'manual';
  if(!Array.isArray(raw.units)||!raw.units.length||raw.units.length>20)error('音の区切りを確認してください。');
  const units=raw.units.map(unit=>{
   const text=plain(unit.text,80),reading=plain(unit.reading),other=plain(unit.other||'',12),audio=clip(unit.audio);
   if(!text)error('音の区切りを空欄にしないでください。');
   if(other&&(other===text||!autoProfile(other).reading||autoProfile(other).units.some(u=>!u.reading)||hira(other)===hira(reading)))error('もう一方の選択肢には、異なる音のかなを入れてください。');
   return {text,reading,other,audio};
  });
  if(units.map(u=>u.text).join('')!==word)error('区切った文字をつなぐと、お題と同じになるようにしてください。');
  const reading=readingMode==='auto'?composeUnits(units):enteredReading;
  return {word,reading,readingMode,audio:clip(raw.audio),units,updatedAt:typeof raw.updatedAt==='string'?raw.updatedAt:new Date().toISOString()};
 }
 function normalizeAttempt(raw){
  if(!raw||typeof raw!=='object'||typeof raw.id!=='string'||raw.id.length>160||!Number.isFinite(Date.parse(raw.date)))error('読みの記録が正しくありません。');
  const word=plain(raw.word,80),target=plain(raw.target,80),reading=plain(raw.reading),other=plain(raw.other,12);
  if(!word||!target||!other||typeof raw.correct!=='boolean'||typeof raw.hint!=='boolean'||typeof raw.adultHelp!=='boolean'||!Array.isArray(raw.answers)||raw.answers.length>50||raw.answers.some(a=>typeof a!=='string'||a.length>80)||!Number.isInteger(raw.plays)||raw.plays<0||raw.plays>1000)error('読みの記録が正しくありません。');
  return {id:raw.id,date:new Date(raw.date).toISOString(),word,target,reading,other,answers:raw.answers.slice(),plays:raw.plays,hint:raw.hint,adultHelp:raw.adultHelp,correct:raw.correct,completed:raw.completed===true,practiceId:typeof raw.practiceId==='string'?raw.practiceId.slice(0,160):null,source:raw.source==='file'?'file':'speech'};
 }
 function normalizeState(raw){
  if(!raw||raw.version!==1||!Array.isArray(raw.profiles)||raw.profiles.length>500||!Array.isArray(raw.attempts)||raw.attempts.length>1000)error('読みの保存ファイルが正しくありません。');
  const profiles=raw.profiles.map(normalizeProfile);if(new Set(profiles.map(p=>p.word)).size!==profiles.length)error('同じお題の読みが重複しています。');
  const attempts=raw.attempts.map(normalizeAttempt);if(new Set(attempts.map(a=>a.id)).size!==attempts.length)error('同じ読みの記録番号が重複しています。');
  const state={version:1,enabled:raw.enabled!==false,auto:raw.auto===true,palette:raw.palette!==false,profiles,attempts,voiceURI:typeof raw.voiceURI==='string'?raw.voiceURI.slice(0,256):''};
  if(JSON.stringify(state).length>24000000)error('読みの保存データは24MB以内にしてください。');return state;
 }
 function unitAt(profile,index){let at=0;for(const unit of profile.units){const end=at+split(unit.text).length;if(index>=at&&index<end)return unit;at=end;}return null;}
 function foil(unit){return unit.other||((unit.reading||unit.audio)&&autoProfile(unit.text).units.every(u=>u.reading)?(hira(unit.reading)==='か'?'さ':'か'):'');}
 const APP_VOICE_URI='__app__',SYSTEM_VOICE_URI='__system__',KYOKO_VOICE_URI='__kyoko__',DEFAULT_ROUTE='__default__';
 function deviceVoiceDefault(){
  const n=root.navigator||{},ua=n.userAgent||'';if(/iPhone|iPod/.test(ua))return APP_VOICE_URI;
  if(/iPad/.test(ua))return KYOKO_VOICE_URI;
  if(/Mac/.test(n.platform||'')&&n.maxTouchPoints>1){
   const {width,height}=root.screen||{};
   // Use the physical screen, not split-view/viewport width, for desktop-mode iOS.
   if(width>0&&height>0&&Math.min(width,height)<600)return APP_VOICE_URI;
   return KYOKO_VOICE_URI;
  }
  return SYSTEM_VOICE_URI;
 }
 const resolveVoiceURI=uri=>uri||deviceVoiceDefault();
 const appVoiceMode=uri=>resolveVoiceURI(uri)===APP_VOICE_URI;
 const systemVoiceMode=uri=>!uri||uri===SYSTEM_VOICE_URI||uri===KYOKO_VOICE_URI;
 function deviceVoiceLabel(){const choice=deviceVoiceDefault();return choice===APP_VOICE_URI?'自動（iPhone：Mei）':choice===KYOKO_VOICE_URI?'自動（iPad：Kyoko優先）':'自動（端末の日本語音声）';}

 function japaneseVoices(){try{return (root.speechSynthesis?.getVoices?.()||[]).filter(v=>/^ja(?:$|-|_)/i.test(v.lang));}catch{return [];}}
 const voiceKey=voice=>voice?(voice.voiceURI||voice.name):DEFAULT_ROUTE;
 const iosSpeech=()=>/iPad|iPhone|iPod/.test(root.navigator?.userAgent||'')||(/Mac/.test(root.navigator?.platform||'')&&root.navigator?.maxTouchPoints>1);
 const eloquenceVoice=voice=>/eloquence|\b(?:eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i.test((voice?.name||'')+' '+(voice?.voiceURI||''));
 const compactKyoko=voice=>/kyoko/i.test(voice?.name||'')&&voice?.localService!==false&&!/enhanced|premium|拡張|高音質/i.test((voice?.name||'')+' '+(voice?.voiceURI||''));
 const kyokoVoice=voice=>/kyoko/i.test(voice?.name||'')&&voice?.localService!==false;
 const naturalAppleJa=voice=>/\b(?:o-ren|oren|otoya|hattori|siri)\b/i.test((voice?.name||'')+' '+(voice?.voiceURI||''))&&voice?.localService!==false;
 function buildCandidates(voices,systemMode,requestedURI,remembered,dead,preferApple){
  const local=voices.filter(v=>v.localService!==false),natural=local.filter(v=>!eloquenceVoice(v)),ordered=[];
  const push=v=>{const k=voiceKey(v);if(dead?.has(k)||ordered.some(x=>voiceKey(x)===k))return;ordered.push(v);};
  if(requestedURI===KYOKO_VOICE_URI){
   const kyoko=local.find(compactKyoko)||local.find(kyokoVoice);if(kyoko)push(kyoko);
   // Safari may omit Kyoko from getVoices; keep the native Japanese route available.
   push(undefined);
  }else if(!systemMode){
   const explicit=voices.find(v=>voiceKey(v)===requestedURI);
   if(explicit)push(explicit);
   if(preferApple)push(undefined);
  }else{
   if(remembered===DEFAULT_ROUTE)push(undefined);
   else if(remembered){const hit=local.find(v=>voiceKey(v)===remembered);if(hit)push(hit);}
   if(preferApple){
    // On iOS 18 Safari, passing a SpeechSynthesisVoice instance often hangs silently
    // while omitting utterance.voice with lang="ja-JP" routes directly to system Kyoko.
    push(undefined);
    for(const v of [natural.find(compactKyoko),natural.find(kyokoVoice),natural.find(naturalAppleJa),natural.find(x=>x.default)])if(v)push(v);
   }else{
    for(const v of [natural.find(x=>x.default),natural.find(compactKyoko),natural.find(kyokoVoice),natural.find(naturalAppleJa)])if(v)push(v);
    push(undefined);
   }
  }
  const rest=local.slice().sort((a,b)=>
   Number(compactKyoko(b))-Number(compactKyoko(a))||
   Number(kyokoVoice(b))-Number(kyokoVoice(a))||
   Number(naturalAppleJa(b))-Number(naturalAppleJa(a))||
   Number(!eloquenceVoice(b))-Number(!eloquenceVoice(a))||
   Number(!!b.default)-Number(!!a.default)
  );
  for(const v of rest)push(v);
  if(!ordered.length)ordered.push(undefined);
  return ordered;
 }
 class Player{
  stop(){
   const queued=this.queued;this.queued=null;queued?.reject(new Error('再生を停止しました。'));
   const hadPending=this.pendingIosUtterances?.size>0;
   if(this.pendingIosUtterances){for(const entry of [...this.pendingIosUtterances])entry.abort();this.pendingIosUtterances.clear();}
   this.cancel?.();this.cancel=null;
   if(hadPending)try{root.speechSynthesis?.cancel();}catch{}
  }
  play(reading,audio,before=()=>{},options={}){
   // Resolve the selected voice before routing, including a choice just saved
   // in the editor. Use the same route for single syllables and whole words.
   const setup=before;let prepared=false;before=()=>{if(!prepared){prepared=true;setup();}};before();
   const requestedURI=resolveVoiceURI(this.voiceURI);
   if(!audio&&reading&&!phonetic(reading))return Promise.reject(new Error('読みはひらがな・カタカナで設定してください。漢字は自動で読みません。'));
   if(!audio&&root.MonjiAppVoice&&appVoiceMode(requestedURI)){
    this.stop();root.MonjiButtonAudio?.silence();
    if(!root.MonjiAppVoice.supported)return Promise.reject(new Error('このブラウザーではMeiを再生できません。読み・音声で端末音声を選んでください。'));
    const playback=root.MonjiAppVoice.play(reading);
    const cancelApp=()=>playback.stop();this.cancel=cancelApp;
    return playback.done.then(()=>{if(this.cancel===cancelApp)this.cancel=null;},error=>{if(this.cancel===cancelApp)this.cancel=null;throw error;});
   }
   const ios=iosSpeech();
   let didBefore=false;
   // On iOS (iPhone 16/17), calling speechSynthesis.cancel() before speak() locks or drops
   // rapid short utterances. Push directly to the native iOS speechSynthesis queue without cancel().
   if(ios&&!audio&&phonetic(reading)&&root.speechSynthesis&&root.SpeechSynthesisUtterance){
    root.MonjiButtonAudio?.silence();before();didBefore=true;
    if(this.cancel){this.cancel();this.cancel=null;}
    return new Promise((resolve,reject)=>{
     this.deadVoices||=new Set();
     this.pendingIosUtterances||=new Set();
     if(this.lastRequestedURI!==requestedURI){this.lastRequestedURI=requestedURI;if(requestedURI)this.deadVoices.delete(requestedURI);}
     const systemMode=systemVoiceMode(requestedURI);
     const candidates=buildCandidates(japaneseVoices(),systemMode,requestedURI,this.standardVoiceURI,this.deadVoices,true);
     const voice=candidates[0];
     const utterance=new root.SpeechSynthesisUtterance(reading);
     this.utterance=utterance;
     utterance.lang=(voice?.lang||'ja-JP').replace('_','-');
     utterance.rate=.85;
     utterance.volume=root.MonjiAudioBalance?.levels.speech??1;
     if(voice)utterance.voice=voice;
     const key=voiceKey(voice);
     let done=false,timer;
     const entry={abort(){if(done)return;done=true;clearTimeout(timer);utterance.onstart=utterance.onboundary=utterance.onend=utterance.onerror=null;reject(new Error('再生を停止しました。'));}};
     this.pendingIosUtterances.add(entry);
     const finish=(problem)=>{
      if(done)return;done=true;clearTimeout(timer);
      this.pendingIosUtterances.delete(entry);
      utterance.onstart=utterance.onboundary=utterance.onend=utterance.onerror=null;
      if(problem)reject(new Error(problem));else resolve();
     };
     const remember=()=>{this.deadVoices.delete(key);if(systemMode)this.standardVoiceURI=key;};
     utterance.onstart=remember;
     utterance.onboundary=remember;
     utterance.onend=()=>{remember();finish();};
     utterance.onerror=event=>{
      const code=event?.error||'unknown';
      this.lastSpeechError={code,voice:key==='__default__'?'standard':key,language:utterance.lang};
      if(code==='canceled'||code==='interrupted'){finish('再生を停止しました。');return;}
      finish(code==='not-allowed'?'読み上げを開始できませんでした。もう一度スピーカーを押してください。':'読み上げを再生できませんでした。「読み・音声」で別の日本語音声を選んでください。');
     };
     timer=setTimeout(()=>finish(),Math.min(45000,Math.max(4000,Array.from(reading).length*550+1800)));
     try{
      if(root.speechSynthesis.paused)root.speechSynthesis.resume?.();
      root.speechSynthesis.speak(utterance);
     }catch(e){
      finish(e?.name==='NotAllowedError'?'読み上げを開始できませんでした。もう一度スピーカーを押してください。':'読み上げを再生できませんでした。「読み・音声」で別の日本語音声を選んでください。');
     }
    });
   }
   if(options.queue&&this.cancel){
    const elapsed=Date.now()-(this.activeAt||0),hasSpeakingProp=root.speechSynthesis&&'speaking' in root.speechSynthesis;
    const stillSpeaking=hasSpeakingProp?!!(root.speechSynthesis.speaking||root.speechSynthesis.pending):true;
    if(elapsed<420&&stillSpeaking)return new Promise((resolve,reject)=>{this.queued?.reject(new Error('再生を停止しました。'));this.queued={reading,audio,before,resolve,reject};});
   }
   this.stop();if(!didBefore){root.MonjiButtonAudio?.silence();before();}return new Promise((resolve,reject)=>{
    let done=false,timer,startTimer,watchTimer,settleTimer,media,release,active,started=false;
    this.activeAt=Date.now();
    const finish=(problem)=>{if(done)return;done=true;clearTimeout(timer);clearTimeout(startTimer);clearTimeout(watchTimer);clearTimeout(settleTimer);release?.();if(this.cancel===cancel)this.cancel=null;if(problem){try{media?.pause();}catch{}reject(new Error(problem));}else resolve();const next=this.queued;this.queued=null;if(next)this.play(next.reading,next.audio,next.before).then(next.resolve,next.reject);};
    // Avoid calling native speechSynthesis.cancel() if the previous short utterance already
    // finished speaking (speaking===false) and only its onend callback was dropped by iOS 18.
    const cancel=()=>{
     const synth=root.speechSynthesis,hasSpeakingProp=synth&&'speaking' in synth;
     const needNativeCancel=!media&&!!synth&&(hasSpeakingProp?!!(synth.speaking||synth.pending||(!started&&active)):!!active);
     active=null;finish('再生を停止しました。');try{media?.pause();if(needNativeCancel)synth.cancel();}catch{}
    };this.cancel=cancel;
    timer=setTimeout(()=>finish('音声を再生できませんでした。日本語音声か音声ファイルを確認してください。'),45000);
    if(audio){
     if(typeof root.Audio!=='function'){finish('この端末では音声を再生できません。');return;}
     media=new root.Audio(audio);release=root.MonjiAudioBalance?.attach(media,'file');media.onended=()=>finish();media.onerror=()=>finish('音声ファイルを再生できませんでした。');
     try{const p=media.play();p?.catch(()=>finish('音声を再生できませんでした。もう一度「きく」を押してください。'));}catch{finish('音声を再生できませんでした。');}return;
    }
    if(!reading||!root.speechSynthesis||!root.SpeechSynthesisUtterance){finish('日本語音声が利用できません。設定から音声ファイルを登録してください。');return;}
    if(!phonetic(reading)){finish('読みはひらがな・カタカナで設定してください。漢字は自動で読みません。');return;}
    this.deadVoices||=new Set();
    if(this.lastRequestedURI!==requestedURI){this.lastRequestedURI=requestedURI;if(requestedURI)this.deadVoices.delete(requestedURI);}
    const systemMode=systemVoiceMode(requestedURI),ios=iosSpeech();
    const candidates=buildCandidates(japaneseVoices(),systemMode,requestedURI,this.standardVoiceURI,this.deadVoices,ios);
    let attempts=0;
    const speak=voice=>{
     if(done)return;clearTimeout(startTimer);clearTimeout(watchTimer);attempts++;started=false;
     const utterance=new root.SpeechSynthesisUtterance(reading);active=this.utterance=utterance;utterance.lang=(voice?.lang||'ja-JP').replace('_','-');utterance.rate=.85;utterance.volume=root.MonjiAudioBalance?.levels.speech??1;if(voice)utterance.voice=voice;
     const key=voiceKey(voice),remember=()=>{this.deadVoices?.delete(key);if(systemMode)this.standardVoiceURI=key;};
     let sawSpeaking=false;
     const checkFinished=()=>{
      if(done||active!==utterance||!started)return;
      if(root.speechSynthesis?.speaking)sawSpeaking=true;
      if(sawSpeaking&&root.speechSynthesis?.speaking===false&&!root.speechSynthesis?.pending){remember();finish();return;}
      watchTimer=setTimeout(checkFinished,220);
     };
     const began=()=>{
      if(done||active!==utterance||started)return;started=true;this.activeAt=Date.now();
      if(root.speechSynthesis?.speaking)sawSpeaking=true;
      clearTimeout(startTimer);clearTimeout(timer);
      timer=setTimeout(()=>failed({error:'end-timeout'}),Math.min(45000,Math.max(4000,Array.from(reading).length*550+1800)));
      remember();
      if(root.speechSynthesis&&'speaking' in root.speechSynthesis)watchTimer=setTimeout(checkFinished,Math.min(2000,Math.max(380,Array.from(reading).length*220+180)));
     };
     utterance.onstart=began;utterance.onboundary=began;
     utterance.onend=()=>{if(done||active!==utterance)return;remember();finish();};
     const failed=event=>{
      if(done||active!==utterance)return;
      clearTimeout(startTimer);clearTimeout(watchTimer);const code=event?.error||'unknown';this.lastSpeechError={code,voice:key==='__default__'?'standard':key,language:utterance.lang};
      if(code==='canceled'||code==='interrupted'){finish('再生を停止しました。');return;}
      if(!started&&['voice-unavailable','synthesis-failed','synthesis-unavailable','start-timeout'].includes(code)){
       this.deadVoices.add(key);if(this.standardVoiceURI===key)this.standardVoiceURI=null;
      }
      const canRetry=['unknown','voice-unavailable','language-unavailable','synthesis-failed','synthesis-unavailable','network','start-timeout'].includes(code);
      const nextCandidates=buildCandidates(japaneseVoices(),systemMode,requestedURI,this.standardVoiceURI,this.deadVoices,ios).filter(v=>voiceKey(v)!==key);
      const hasFallback=nextCandidates.length>0,fallback=nextCandidates[0];
      if(attempts<2&&canRetry&&(hasFallback||code==='start-timeout')){
       utterance.onstart=utterance.onboundary=utterance.onend=utterance.onerror=null;active=null;try{this.recoveryCancelledAt=Date.now();root.speechSynthesis.cancel();}catch{}
       if(ios)settleTimer=setTimeout(()=>speak(fallback),80);else speak(fallback);return;
      }
      const message=code==='not-allowed'?'読み上げを開始できませんでした。もう一度スピーカーを押してください。':'読み上げを再生できませんでした。「読み・音声」で別の日本語音声を選んでください。';
      utterance.onstart=utterance.onboundary=utterance.onend=utterance.onerror=null;active=null;
      if(code!=='not-allowed')try{this.recoveryCancelledAt=Date.now();root.speechSynthesis.cancel();}catch{}
      finish(message);
     };
     const hasAlt=attempts<2&&candidates.length>1,startLimit=this.startTimeoutMs||(hasAlt?1000:2600);
     utterance.onerror=failed;startTimer=setTimeout(()=>{if(!done&&active===utterance&&!started&&root.speechSynthesis?.speaking){began();return;}failed({error:'start-timeout'});},startLimit);try{if(root.speechSynthesis.paused)root.speechSynthesis.resume?.();root.speechSynthesis.speak(utterance);}catch(e){failed({error:e?.name==='NotAllowedError'?'not-allowed':'synthesis-failed'});}
    };
    const begin=()=>speak(candidates[0]),wait=ios?Math.max(0,80-(Date.now()-(this.recoveryCancelledAt||0))):0;if(wait)settleTimer=setTimeout(begin,wait);else begin();
   });
  }
 }
 function el(tag,className,text){const n=document.createElement(tag);if(className)n.className=className;if(text!=null)n.textContent=text;return n;}
 function button(text,action){const n=el('button','btn',text);n.type='button';n.onclick=action;return n;}
 function speechButton(text,action){const n=button(text,action);n.dataset.sfx='speech';return n;}
 function input(label,value=''){const wrap=el('label','reading-field'),caption=el('span','',label),field=el('input');field.type='text';field.value=value;field.autocomplete='off';wrap.append(caption,field);return {wrap,field};}
 class Controller{
  constructor(app,options={}){
   this.app=app;this.archive=app.archive;this.player=options.player||new Player();this.state={version:1,enabled:true,auto:false,profiles:[],attempts:[]};this.writes=Promise.resolve();this.ready=this.load();this.bind();
  }
  async load(){try{const saved=await this.archive.state?.('readingLearning');if(saved)this.state=normalizeState(saved);}catch{this.loadFailed=true;this.status('読みの設定を開けませんでした。再読込してください。');}this.loaded=true;this.sync();}
  update(change){
   const task=this.writes.catch(()=>{}).then(async()=>{await this.ready;if(this.loadFailed)error('保存済みの読みを開けないため、上書きを中止しました。');const next=clone(this.state);change(next);const clean=normalizeState(next);await this.archive.saveState('readingLearning',clean);this.state=clean;this.sync();return clean;});this.writes=task;return task;
  }
  sharedReading(text){
   if(this.sharedState!==this.state){
    this.sharedState=this.state;this.sharedIndex=new Map();
    for(const p of this.state.profiles)for(const unit of p.units||[]){if(!hasSound(unit))continue;const entries=this.sharedIndex.get(unit.text)||[];entries.push({...unit,sourceWord:p.word,updatedAt:p.updatedAt||''});this.sharedIndex.set(unit.text,entries);}
   }
   const entries=this.sharedIndex.get(text)||[];if(!entries.length)return null;
   const pronunciations=new Set(entries.map(item=>item.reading?'reading:'+hira(item.reading):'audio:'+item.audio));
   if(pronunciations.size!==1)return {conflict:true};
   return entries.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.sourceWord.localeCompare(b.sourceWord))[0];
  }
  profile(word){
   word=String(word||'');const raw=this.state.profiles.find(p=>p.word===word),saved=raw&&fillDefaults(raw,autoProfile(word));if(hasSound(saved)||saved&&saved.units.every(u=>!hasSound(u)))return saved;
   const shared=this.sharedReading(word);
   if(shared&&!shared.conflict)return {...(saved||autoProfile(word)),reading:shared.reading,audio:shared.audio,inheritedFrom:shared.sourceWord,units:saved?.units||[{text:word,reading:shared.reading,audio:shared.audio,other:''}]};
   return saved||{...autoProfile(word),readingConflict:shared?.conflict===true};
  }
  watchButton(button,resolve){this.readButtons||=new Map();this.readButtons.set(button,resolve);button.classList.add('reading-availability');button.dataset.sfx='speech';const can=hasSound(resolve());button.hidden=!can;button.disabled=!can;}
  recordItem(record){const word=record.word||record.char,index=Number.isInteger(record.index)&&split(word)[record.index]===record.char?record.index:null;return index===null?this.profile(record.char):this.itemFor(word,index);}

  beforeSound(){const uri=this.state.voiceURI||'';this.player.voiceURI=uri;this.app.silenceForReading?.();}
  status(message){const n=document.getElementById('readingStatus'),text=document.getElementById('readingStatusText');if(n&&text){text.textContent=message;n.hidden=!message;}}
  itemFor(word,index){
   const p=this.profile(word),unit=unitAt(p,index);if(hasSound(unit))return unit;const shared=unit&&this.sharedReading(unit.text);if(shared&&!shared.conflict)return shared;
   const chars=split(word),prefix=chars.slice(0,index+1).join('');
   const chunk=prefix.match(/[ぁ-ゖァ-ヶ][ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]?ー+$/u)?.[0];if(chunk){const combined=this.profile(chunk);if(combined.reading||combined.audio)return combined;}
   const single=this.state.profiles.find(p=>p.word===chars[index]);if(hasSound(single))return single;const inherited=this.sharedReading(chars[index]);if(inherited&&!inherited.conflict)return inherited;return unit;
  }
  carItemFor(word,index){
   const chars=split(word),char=chars[index];if(!char)return null;if(/\p{Script=Han}/u.test(char)||root.MonjiPrivateFont?.isPrivate(char)||root.MonjiNameStrokes?.[char]){const registered=this.state.profiles.find(p=>p.word===word),unit=registered&&unitAt(registered,index);return hasSound(unit)?unit:null;}if(!/^[ぁ-ゖァ-ヶ0-9０-９]+$/u.test(char))return null;
   const item=this.itemFor(word,index);if(hasSound(item)&&/^[ぁ-ゖァ-ヶ0-9０-９ー]+$/u.test(item.text||item.word||char))return item;
   const prefix=chars.slice(0,index+1).join(''),tail=prefix.match(/[ぁ-ゖァ-ヶ][ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]?ー*$/u)?.[0]||char;return autoProfile(tail);
  }
  async listenRecord(record){
   if(!this.loaded)await this.ready;return this.playItem(this.recordItem(record));
  }
  async playItem(item){
   const generation=this.listenGeneration=(this.listenGeneration||0)+1;
   if(!hasSound(item))return this.status('この よみは、せっていで おとなのひとに とうろくしてもらってね。');
   this.status('');try{await this.player.play(item.reading,item.audio,()=>this.beforeSound(!!item.audio));if(this.listenGeneration===generation)this.status('');}catch(e){if(this.listenGeneration===generation&&!/停止しました/.test(e.message))this.status(e.message);}
  }
  sync(){
   const hidden=!this.loaded||!this.state.enabled||!this.app.word;
   const whole=document.getElementById('btnReadingWhole');if(whole){const can=!hidden&&hasSound(this.profile(this.app.word));whole.hidden=!can;whole.disabled=!can;}
   const draft=document.getElementById('btnDraftReading'),word=this.app.lessonLibrary?.word.value||'';if(draft){const can=this.loaded&&!!word&&hasSound(this.profile(word));draft.hidden=!can;draft.disabled=!can;}
   for(const [button,resolve]of this.readButtons||[]){if(button.isConnected===false){this.readButtons.delete(button);continue;}const can=hasSound(resolve());button.hidden=!can;button.disabled=!can;}
   this.positionHeaderButton();this.positionSpeaker();
   if(appVoiceMode(this.state.voiceURI)){root.MonjiAppVoice?.preload?.();const text=word||this.app.word,item=text&&this.profile(text);if(item?.reading&&!item.audio)root.MonjiAppVoice?.warm?.(item.reading);}
  }
  positionSpeaker(){
   this.app.repeat?.position();const button=document.getElementById('btnReadingCurrent'),journey=this.app.journey;if(!button||!journey)return;
   const card=journey.cards?.find(c=>c.car.classList.contains('current-car'))?.car;
   const hidden=!this.loaded||!this.state.enabled||!this.app.word||!hasSound(this.carItemFor(this.app.word,this.app.cIdx||0))||!card||this.app.practiceEnded?.()||this.app.loading||this.app.preparingWord||this.app.awaitingArrival||journey.viewport.classList.contains('moving')||journey.viewport.classList.contains('journey-preparing')||!!document.querySelector('.modal-overlay.open')||document.querySelector('body')?.classList.contains('opening-active');
   if(button.hidden!==!!hidden)button.hidden=!!hidden;if(button.disabled!==!!hidden)button.disabled=!!hidden;if(hidden)return;
   const r=card.getBoundingClientRect(),train=journey.display.train!==false,base=journey.display.mode==='fixed'?Math.max(28,Math.min(44,r.width*.16)):44;
   if((button.style.getPropertyValue?.('--speaker-base')??button.style['--speaker-base'])!==base+'px')button.style.setProperty('--speaker-base',base+'px');
   const phone=root.innerWidth>0&&root.innerWidth<=700&&root.innerHeight>root.innerWidth;
   const left=(phone?Math.max(4,r.left-base+8):r.left+(train?r.width*-.1:0)+4)+'px',top=(r.top+(train?r.width*-.17:0)+4)+'px';
   if(button.style.left!==left)button.style.left=left;if(button.style.top!==top)button.style.top=top;
   const index=String(journey.index??this.app.cIdx);if(button.dataset.carIndex!==index)button.dataset.carIndex=index;
  }
  positionHeaderButton(){
   if(!root.getComputedStyle)return;const button=document.getElementById('btnReadingWhole'),reference=document.getElementById('btnOpenRecord');if(!button||button.hidden||!reference)return;
   const header=document.querySelector('header'),logo=document.querySelector('.logo'),actions=document.querySelector('.actions');if(!header||!logo||!actions)return;
   const h=header.getBoundingClientRect(),l=logo.getBoundingClientRect(),a=actions.getBoundingClientRect(),r=reference.getBoundingClientRect(),style=root.getComputedStyle(reference);
   for(const property of ['fontSize','fontFamily','fontWeight','lineHeight','padding','borderRadius'])button.style[property]=style[property];button.style.boxSizing='border-box';button.style.maxWidth='none';button.style.justifyContent='center';if(r.width>0)button.style.width=r.width+'px';if(r.height>0){button.style.height=r.height+'px';button.style.minHeight=r.height+'px';}
   if(root.innerWidth>0&&root.innerWidth<=700&&root.innerHeight>root.innerWidth){button.style.left='';button.style.top='';return;}
   const low=l.right-h.left+12,high=a.top>=l.bottom?h.width-10:a.left-h.left-10,w=r.width||button.getBoundingClientRect().width;
   button.style.left=Math.max(8,Math.min(Math.max(low,h.width*.5-w*.5),Math.max(8,high-w)))+'px';button.style.top=Math.max(4,l.top-h.top+(l.height-(r.height||button.getBoundingClientRect().height))/2)+'px';
  }
  async palette(word,end){
   if(!this.loaded)await this.ready;if(this.state.palette===false)return;const generation=this.listenGeneration=(this.listenGeneration||0)+1;this.status('');
   const before=word.slice(0,end),chars=split(before);if(!chars.length)return;
   const char=chars.at(-1);if(!/^[ぁ-ゖァ-ヶ0-9０-９ー]+$/u.test(char))return;const item=char==='ー'?this.itemFor(word,chars.length-1):this.carItemFor(word,chars.length-1);if(!hasSound(item)||!/^[ぁ-ゖァ-ヶ0-9０-９ー]+$/u.test(item.text||item.word||''))return;
   try{await this.player.play(item.reading,item.audio,()=>this.beforeSound(!!item.audio),{queue:true});}catch(e){if(this.listenGeneration===generation&&!/停止しました/.test(e.message))this.status(e.message);}
  }
  bind(){
   const get=id=>document.getElementById(id);japaneseVoices();
   const primeVoices=()=>{for(const type of (root.MonjiTouchInput?.isIPad()?['touchstart','touchend','keydown']:['pointerdown','touchend','keydown']))document.removeEventListener?.(type,primeVoices,true);japaneseVoices();if(appVoiceMode(this.state.voiceURI))root.MonjiAppVoice?.preload?.();};
   for(const type of (root.MonjiTouchInput?.isIPad()?['touchstart','touchend','keydown']:['pointerdown','touchend','keydown']))document.addEventListener?.(type,primeVoices,true);
   const safely=fn=>()=>{try{return Promise.resolve(fn()).catch(e=>{if(!/停止しました/.test(e.message))this.status(e.message);});}catch(e){this.status(e.message);}};
   get('btnDismissReadingStatus').onclick=()=>this.status('');
   get('btnReadingCurrent').onclick=safely(()=>this.listen(false));get('btnReadingWhole').onclick=safely(()=>this.listen(true));get('btnReadingQuiz').onclick=safely(()=>this.openQuiz());
   get('btnDraftReading').onclick=safely(()=>this.listen(true,this.app.lessonLibrary?.word.value));get('btnDraftQuiz').onclick=safely(()=>this.openQuiz(this.app.lessonLibrary?.word.value,true));
   get('btnReadingSettings').onclick=()=>this.openTeacher();get('btnCloseReadingSettings').onclick=()=>this.closeTeacher();get('btnCloseReadingQuiz').onclick=()=>this.closeQuiz();
   root.addEventListener?.('resize',()=>{this.positionHeaderButton();this.positionSpeaker();});root.addEventListener?.('scroll',()=>this.positionSpeaker(),true);root.visualViewport?.addEventListener('resize',()=>this.positionSpeaker());root.visualViewport?.addEventListener('scroll',()=>this.positionSpeaker());if(root.MutationObserver){const body=document.querySelector('body');this.speakerObserver=new root.MutationObserver(records=>{
    if(records.some(({target})=>target===body||target===this.app.journey?.viewport||target.classList?.contains('journey-car')||target.classList?.contains('modal-overlay')||target.id==='openingScreen'))this.positionSpeaker();
   });if(body)this.speakerObserver.observe(body,{subtree:true,attributes:true,attributeFilter:['class','hidden']});}document.fonts?.ready?.then(()=>this.positionHeaderButton());
   for(const id of ['btnOpenSelect','btnOpenRecord','btnCloseRecord','btnSettings'])get(id)?.addEventListener('click',()=>this.player.stop());
   root.speechSynthesis?.addEventListener?.('voiceschanged',()=>this.voiceRefresh?.());
   document.addEventListener('visibilitychange',()=>{if(document.hidden){this.player.stop();root.MonjiAppVoice?.suspend();}});root.addEventListener?.('pagehide',()=>{this.player.stop();root.MonjiAppVoice?.suspend();});
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing){if(get('modalReadingQuiz').classList.contains('open'))this.closeQuiz();else if(get('modalReadingSettings').classList.contains('open'))this.closeTeacher();}});
  }
  async listen(whole=false,word=this.app.word){
   if(!this.loaded)await this.ready;if(!word)return this.status('さきに おだいを えらんでね。');const item=whole?this.profile(word):this.carItemFor(word,this.app.cIdx||0);if(!whole&&!hasSound(item))return;return this.playItem(item);
  }
  onCharacter(){
   this.sync();if(!this.loaded||!this.state.enabled||!this.state.auto||this.app.practiceEnded?.()||this.app.preparingWord||this.app.awaitingArrival||this.app.transitioning||document.hidden||document.querySelector('.modal-overlay.open'))return;
   const key=this.app.practiceId+':'+this.app.cIdx;if(key===this.autoKey)return;this.autoKey=key;if(hasSound(this.carItemFor(this.app.word,this.app.cIdx||0)))this.listen(false);
  }
  async openTeacher(word){
   await this.ready;this.player.stop();this.app.pauseForReading?.();this.returnFocus=document.activeElement;if(word)this.selectedReadingWord=word;try{const rows=await this.archive.listLessons();this.readingBookWords=rows.filter(p=>!p.archived).map(p=>p.word);this.readingSavedWords=new Set(rows.map(p=>p.word));}catch{this.readingBookWords=[];this.readingSavedWords=null;}
   document.getElementById('modalReadingSettings').classList.add('open');this.drawTeacher();if(!this.readingSavedWords)this.teacherStatus.textContent='おだいブックを開けませんでした。開き直してください。';document.getElementById('btnCloseReadingSettings').focus?.();
  }
  closeTeacher(){this.audioEditor?.close();document.getElementById('modalReadingSettings').classList.remove('open');this.player.stop();this.sync();this.returnFocus?.focus?.();this.app.updateOrientation?.();}
  drawTeacher(){
   const host=document.getElementById('readingSettingsBody');host.replaceChildren();host.classList.add('reading-workspace');this.readingDrafts||=new Map();
   const nav=el('div','reading-workspace-tabs'),panels=[];let selectedTab='library';
   for(const [key,label]of [['library','お題と音声'],['options','声・動作'],['records','記録・移行']]){
    const tab=button(label,()=>activate(key)),panel=el('section','reading-workspace-panel');tab.dataset.panel=key;tab.setAttribute('role','tab');panel.dataset.panel=key;nav.append(tab);panels.push([key,panel,tab]);
   }
   const activate=key=>{selectedTab=key;for(const [id,panel,tab]of panels){panel.hidden=id!==key;tab.setAttribute('aria-selected',String(id===key));}};host.append(nav,...panels.map(p=>p[1]));
   this.teacherStatus=el('p','reading-save-status');this.teacherStatus.setAttribute('role','status');const feedback=el('div','reading-save-feedback');feedback.append(this.teacherStatus,button('×',()=>{this.teacherStatus.textContent='';}));host.append(feedback);
   const library=panels[0][1],options=panels[1][1],records=panels[2][1];library.classList.add('reading-library-layout');
   const sidebar=el('aside','reading-library-sidebar'),search=input('お題を探す'),list=el('div','reading-library-list'),add=el('div','reading-library-add'),newWord=input('お題を直接追加');newWord.field.maxLength=80;
   const detail=el('section','reading-target-editor');library.append(sidebar,detail);sidebar.append(search.wrap,list,add);add.append(newWord.wrap,button('追加',()=>selectWord(newWord.field.value)));
   this.readingWordOrder||=[];
   const words=()=>{const found=[...this.state.profiles.map(p=>p.word),...(this.readingBookWords||[]),...(this.app.lessonLibrary?.played||[]).map(p=>p.word),this.app.word,this.app.lessonLibrary?.word.value,this.selectedReadingWord];for(const word of found)if(word&&!this.readingWordOrder.includes(word))this.readingWordOrder.push(word);return this.readingWordOrder;};
   let listSignature='';
   const badgeFor=word=>{const p=this.profile(word);return p.audio||p.units?.some(u=>u.audio)?'音声あり':hasSound(p)?'読みあり・未録音':p.units?.some(hasSound)?'部分の読みあり':'読みの登録が必要';};
   const drawList=()=>{const query=search.field.value.trim(),visible=words().filter(w=>!query||w.includes(query)),signature=JSON.stringify(visible);if(signature!==listSignature){const top=list.scrollTop;list.replaceChildren();for(const word of visible){const row=button('',()=>selectWord(word));row.className='reading-library-item';row.dataset.word=word;row.append(el('strong','',word),el('small',''));list.append(row);}if(!visible.length)list.append(el('p','reading-empty','お題を追加するか、おだいブックから選べます。'));listSignature=signature;list.scrollTop=top;}for(const row of list.querySelectorAll('.reading-library-item')){row.setAttribute('aria-pressed',String(row.dataset.word===this.selectedReadingWord));row.querySelector('small').textContent=badgeFor(row.dataset.word);}};search.field.oninput=drawList;
   let draft,selectedUnit=0,segmentProblem='';
   const save=async(profile=draft)=>{if(profile===draft&&segmentProblem)error(segmentProblem);if([profile.reading,...profile.units.map(u=>u.reading)].some(v=>v&&!phonetic(v)))error('読みはひらがな・カタカナで入力してください。漢字の読みは推測しません。');const signature=JSON.stringify(profile),data=normalizeProfile(profile);await this.update(s=>{s.profiles=[data,...s.profiles.filter(p=>p.word!==data.word)];});if(JSON.stringify(profile)===signature){delete profile.inheritedFrom;delete profile.readingConflict;profile.updatedAt=data.updatedAt;this.readingDrafts.set(data.word,profile);if(this.selectedReadingWord===data.word){draft=profile;detail.querySelector('.reading-source-notes')?.replaceChildren();}this.teacherStatus.textContent='保存しました。';}else this.teacherStatus.textContent='保存しました。続けて入力した内容は未保存です。';drawList();};
   const selectWord=word=>{
    try{word=(root.MonjiText?.normalize||((v)=>v.normalize('NFC')))(plain(word,80));if(!word||/\s/u.test(word)||split(word).length>20)error('空白なしの20文字以内でお題を入れてください。');}catch(e){this.teacherStatus.textContent=e.message;return;}
    this.player.stop();this.selectedReadingWord=word;if(!this.readingDrafts.has(word)){const view=clone(this.profile(word)),own=this.state.profiles.find(p=>p.word===word);if(view.inheritedFrom&&view.units.length===1&&view.units[0].text===word&&view.audio===view.units[0].audio&&!own?.audio)view.audio='';this.readingDrafts.set(word,view);}draft=this.readingDrafts.get(word);selectedUnit=0;segmentProblem='';this.teacherStatus.textContent='';drawList();drawDetail();
   };
   const drawDetail=()=>{
    detail.replaceChildren();const heading=el('div','reading-target-heading');heading.append(el('h3','',draft.word));detail.append(heading);
    const segments=input('音のまとまり（/で区切る）',draft.units.map(u=>u.text).join('/'));segments.wrap.classList.add('reading-segments');segments.field.setAttribute('aria-label','音のまとまり（/で区切る）');detail.append(segments.wrap);
    const targetTabs=el('div','reading-target-tabs'),form=el('div','reading-target-form'),divider=el('hr','reading-target-divider'),management=el('div','reading-registration-actions'),notes=el('div','reading-source-notes');detail.append(targetTabs,form,divider,management,notes);
    const memory=new Map(),spanKeys=units=>{let start=0;return units.map(u=>{const end=start+split(u.text).length,key=start+':'+end+':'+u.text;start=end;return key;});};
    const remember=()=>draft.units.forEach((u,i)=>memory.set(spanKeys(draft.units)[i],u));remember();
    const renderTarget=()=>{
     targetTabs.replaceChildren();form.replaceChildren();management.replaceChildren();notes.replaceChildren();
     draft.units.forEach((unit,index)=>{const b=button(unit.text,()=>{selectedUnit=index;renderTarget();});b.setAttribute('aria-pressed',String(selectedUnit===index));targetTabs.append(b);});const all=button('お題全体',()=>{selectedUnit=-1;renderTarget();});all.setAttribute('aria-pressed',String(selectedUnit<0));targetTabs.append(all);
     const editingProfile=draft,item=selectedUnit<0?draft:draft.units[selectedUnit],caption=el('h4','',selectedUnit<0?'お題全体の音声':`「${item.text}」の音声`),captionRow=el('div','reading-caption-row'),reading=input('読み（ひらがな）',item.reading);captionRow.append(caption);reading.field.maxLength=120;
     let mode;
     reading.field.oninput=()=>{item.reading=reading.field.value;if(selectedUnit<0){editingProfile.readingMode='manual';if(mode)mode.checked=false;}else if(editingProfile.readingMode==='auto')editingProfile.reading=composeUnits(editingProfile.units);this.teacherStatus.textContent='未保存の変更があります。';};reading.field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save(editingProfile).catch(err=>{this.teacherStatus.textContent=err.message;});}};
     if(selectedUnit<0){const modeLabel=el('label','reading-compose-mode');mode=el('input');mode.type='checkbox';mode.checked=draft.readingMode==='auto';mode.onchange=()=>{editingProfile.readingMode=mode.checked?'auto':'manual';if(mode.checked){editingProfile.reading=composeUnits(editingProfile.units);reading.field.value=editingProfile.reading;}this.teacherStatus.textContent='保存すると反映されます。';};modeLabel.append(mode,el('span','','まとまりの読みをつなぐ'));captionRow.append(modeLabel);}
     const actions=el('div','reading-compact-actions');
     const listen=speechButton('聞く',async()=>{try{await this.player.play(item.reading,item.audio,()=>this.beforeSound(!!item.audio));}catch(e){this.teacherStatus.textContent=e.message;}});
     const refresh=()=>{if(draft===editingProfile)this.drawReadingTarget?.();};
     const record=button('録音・編集',()=>{this.audioEditor||=new MonjiReadingAudio.Editor({beforeSound:()=>this.beforeSound(),stop:()=>this.player.stop()});this.audioEditor.open(item.audio,async data=>{const old=item.audio;item.audio=clip(data);try{await save(editingProfile);refresh();}catch(e){item.audio=old;throw e;}});});
     const file=el('input','reading-source-file');file.type='file';file.accept='audio/*';file.hidden=true;file.setAttribute('aria-label','登録する音声ファイル');file.onchange=async()=>{try{const f=file.files?.[0];if(!f)return;if(f.size>2*1024*1024)error('音声ファイルは2MB以内にしてください。');const old=item.audio;item.audio=clip(await MonjiReadingAudio.dataURL(f));try{await save(editingProfile);refresh();}catch(e){item.audio=old;throw e;}}catch(e){this.teacherStatus.textContent=e.message;}};
     const fileButton=button('ファイル',()=>file.click()),saveButton=button('保存',async()=>{saveButton.disabled=true;try{await save(editingProfile);}catch(e){this.teacherStatus.textContent=e.message;}finally{saveButton.disabled=false;}});saveButton.classList.add('btn-primary');actions.append(listen,record,fileButton,saveButton);form.append(captionRow,reading.wrap,actions,file);
     if(this.readingSavedWords&&!this.readingSavedWords.has(editingProfile.word)){
      const bookSave=button('おだいブックにセーブする',async()=>{if(bookSave.disabled)return;bookSave.disabled=true;try{const rows=await this.archive.listLessons();const existing=rows.find(p=>p.word===editingProfile.word);if(!existing)await this.archive.saveLesson({word:editingProfile.word});this.readingSavedWords.add(editingProfile.word);if(!existing?.archived&&!this.readingBookWords.includes(editingProfile.word))this.readingBookWords.push(editingProfile.word);await this.app.lessonLibrary?.refresh();if(draft===editingProfile)this.drawReadingTarget?.();drawList();this.teacherStatus.textContent=existing?'このお題は、すでにおだいブックにセーブされています。':'おだいブックにセーブしました。';}catch(e){bookSave.disabled=false;this.teacherStatus.textContent=e.childMessage||'おだいブックにセーブできませんでした。もういちど試してください。';}});bookSave.classList.add('reading-book-save');management.append(bookSave);
     }
     const remove=button('このお題の読み登録を削除',async()=>{if(!root.window?.confirm?.('このお題の読み・音声の登録を削除しますか？筆跡は残します。'))return;try{await this.update(s=>{s.profiles=s.profiles.filter(p=>p.word!==editingProfile.word);});this.readingDrafts.delete(editingProfile.word);selectWord(editingProfile.word);this.teacherStatus.textContent='読みの登録を削除しました。';}catch(e){this.teacherStatus.textContent=e.message;}});management.append(remove);
     if(item.audio){const clearAudio=button('録音した読みを削除',async()=>{const old=item.audio;item.audio='';try{await save(editingProfile);refresh();this.teacherStatus.textContent='録音した読みを削除しました。';}catch(e){item.audio=old;this.teacherStatus.textContent=e.message;}});management.append(clearAudio);}
     if(editingProfile.inheritedFrom)notes.append(el('small','reading-source-note',`「${editingProfile.inheritedFrom}」のまとまりから再利用しています。ここで保存すると、このお題の指定になります。`));if(editingProfile.readingConflict)notes.append(el('small','reading-source-note','同じ文字列に複数の読みがあります。このお題で使う読みを指定してください。'));
    };
    const applySegments=()=>{try{
     const value=segments.field.value,counts=new Map();for(const ch of draft.word)counts.set(ch,(counts.get(ch)||0)+1);
     for(const ch of value){if(ch==='/')continue;const available=counts.get(ch)||0;if(ch==='／'||!/[\p{L}\p{N}\p{M}]/u.test(ch)&&available===0)error('半角スラッシュ「/」で区切ってください。');counts.set(ch,available-1);}
     const texts=value.split('/');if(texts.some(t=>!t))error('半角スラッシュ「/」の前後に文字を入れてください。');if(texts.join('')!==draft.word)error('区切った文字をつなぐとお題と同じになるようにしてください。');
     segmentProblem='';segments.field.setAttribute('aria-invalid','false');if(texts.length===draft.units.length&&texts.every((t,i)=>t===draft.units[i].text)){this.teacherStatus.textContent='';return;}
     this.player.stop();remember();const oldKey=selectedUnit<0?null:spanKeys(draft.units)[selectedUnit],previous=draft.units;let offset=0;
     draft.units=texts.map(text=>{const start=offset,end=start+split(text).length;offset=end;const cached=memory.get(start+':'+end+':'+text);if(cached)return cached;let at=0;const covered=previous.filter(u=>{const from=at;at+=split(u.text).length;return from>=start&&at<=end;});const reading=covered.map(u=>u.text).join('')===text?composeUnits(covered):'';return {text,reading:reading||autoProfile(text).reading,other:'',audio:''};});
     selectedUnit=selectedUnit<0?-1:Math.max(0,spanKeys(draft.units).indexOf(oldKey));if(draft.readingMode==='auto')draft.reading=composeUnits(draft.units);remember();renderTarget();this.teacherStatus.textContent='区切りを反映しました。保存すると登録されます。';
    }catch(e){segmentProblem=e.message;segments.field.setAttribute('aria-invalid','true');this.teacherStatus.textContent=e.message;}};
    let composing=false;segments.field.oncompositionstart=()=>{composing=true;};segments.field.oncompositionend=()=>{composing=false;applySegments();};segments.field.oninput=e=>{if(!composing&&!e?.isComposing)applySegments();};this.drawReadingTarget=renderTarget;renderTarget();
   };
   const optionRows=el('div','reading-preferences');for(const [key,text]of [['enabled','練習画面に読みボタンを表示'],['palette','文字ボタンを押すと読む'],['auto','次の文字で自動再生']]){const label=el('label'),check=el('input');check.type='checkbox';check.checked=this.state[key]!==false;if(key==='auto')check.checked=this.state.auto===true;check.onchange=async()=>{check.disabled=true;try{await this.update(s=>{s[key]=check.checked;});this.sync();}catch(e){check.checked=this.state[key];this.teacherStatus.textContent=e.message;}finally{check.disabled=false;}};label.append(check,el('span','',text));optionRows.append(label);}options.append(optionRows);
   const voiceLabel=el('label','reading-field'),voice=el('select');voice.setAttribute('aria-label','アプリの日本語読み上げ音声');voiceLabel.append(el('span','','読み上げの声'),voice);
   const voiceNote=el('p','reading-note');const populate=()=>{voice.replaceChildren();const automatic=el('option','',deviceVoiceLabel());automatic.value='';voice.append(automatic);const app=el('option','','アプリの声（Mei）');app.value=APP_VOICE_URI;voice.append(app);const system=el('option','','端末・ブラウザの標準');system.value=SYSTEM_VOICE_URI;voice.append(system);const voices=japaneseVoices();for(const v of voices){const o=el('option','',v.name+'（'+v.lang+'）');o.value=v.voiceURI||v.name;voice.append(o);}const saved=this.state.voiceURI||'';if(saved&&saved!==APP_VOICE_URI&&saved!==SYSTEM_VOICE_URI&&!voices.some(v=>(v.voiceURI||v.name)===saved)){const o=el('option','','保存した声はこの端末にありません');o.value=saved;voice.append(o);}voice.value=saved;voiceNote.textContent='自動ではiPhoneはMei、iPadはKyokoを優先します。文字ボタン・車両・お題全体・作品帳で同じ設定を使います。iPadでKyokoが一覧にない場合は端末の日本語標準音声を使います。';};this.voiceRefresh=populate;populate();voice.onchange=async()=>{try{await this.update(s=>{s.voiceURI=voice.value;});this.teacherStatus.textContent='声を保存しました。';}catch(e){this.teacherStatus.textContent=e.message;}};
   const voiceActions=el('div','reading-compact-actions');voiceActions.append(button('一覧を更新',populate),speechButton('声を聞く',async()=>{try{await this.player.play('あいうえお','',()=>this.beforeSound());}catch(e){this.teacherStatus.textContent=e.message;}}));options.append(voiceLabel,voiceActions,voiceNote);const appCredit=el('p','reading-note','HTS Voice “Mei” © Nagoya Institute of Technology (MMDAgent Project Team), CC BY 3.0。音声の前後の無音と音量を調整しています。');options.append(appCredit);const credits=el('p','reading-note','漢字を含むお題は、教師が読みを入力するか録音して保存するまで読みません。音のまとまりに読みを登録した漢字の車両では、その読みを再生できます。');options.append(credits);
   const volume=el('section','reading-volume-options');volume.append(el('h3','','音量バランス'));for(const [key,label]of [['speech','読み上げ'],['file','ファイル音声・動画'],['effects','効果音']]){const row=el('label','reading-volume-row'),range=el('input'),value=el('output');range.type='range';range.min=0;range.max=100;range.step=5;range.value=String(Math.round((root.MonjiAudioBalance?.levels[key]??1)*100));value.textContent=range.value+'%';range.oninput=()=>{value.textContent=range.value+'%';root.MonjiAudioBalance?.configure({...root.MonjiAudioBalance.levels,[key]:Number(range.value)/100});this.app.saveSettings?.();};let pointer=null;const move=e=>{const r=range.getBoundingClientRect();range.value=String(Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*20)*5);range.oninput();};range.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();pointer=e.pointerId;range.setPointerCapture?.(pointer);move(e);});range.addEventListener('pointermove',e=>{if(e.pointerId===pointer){e.preventDefault();move(e);}});for(const name of ['pointerup','pointercancel','lostpointercapture'])range.addEventListener(name,()=>{pointer=null;});range.addEventListener('contextmenu',e=>e.preventDefault());row.append(el('span','',label),range,value);volume.append(row);}options.append(volume,el('p','reading-note','読み上げの上限は100%です。読み上げが小さい場合は、他の音を下げて端末の音量を上げてください。'));
   const history=el('section','reading-history');history.append(el('h3','','読みの練習記録'));const historyList=el('div','reading-history-list');let shown=0;const more=button('もっと表示',()=>appendHistory());const appendHistory=()=>{for(const a of this.state.attempts.slice(shown,shown+100))historyList.append(el('p','',`${new Date(a.date).toLocaleString('ja-JP')}　${a.word}／${a.target}　最初：${a.answers[0]||'未回答'}　再生${a.plays}回　ヒント${a.hint?'あり':'なし'}／援助${a.adultHelp?'あり':'なし'}`));shown+=100;more.hidden=shown>=this.state.attempts.length;};appendHistory();if(!this.state.attempts.length)historyList.append(el('p','','まだ記録はありません。'));history.append(historyList,more);records.append(history);
   const transfer=el('section','reading-transfer');transfer.append(el('h3','','保存・復元'),el('p','reading-note','読み・録音・練習記録を専用JSONで移せます。筆跡・自作字形は別の保存ファイルです。'));const exportButton=button('読みのファイルを保存',async()=>{await this.writes.catch(()=>{});this.app.downloadJSON({format:'monjibotaru4-reading',...this.state},'monjibotaru4-reading.json');}),file=el('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','読みの保存ファイル');
   const restore=button('確認して読みを復元する',async()=>{restore.disabled=true;try{const f=file.files?.[0];if(!f||f.size>24*1024*1024)error('24MB以内の読みのJSONを選んでください。');const raw=JSON.parse(await f.text());if(raw.format!=='monjibotaru4-reading')error('読みの専用ファイルを選んでください。');const data=normalizeState(raw);if(!root.window?.confirm?.(`読み${data.profiles.length}件、記録${data.attempts.length}件を追加しますか？既存の同じお題は変更しません。`))return;await this.update(s=>{const words=new Set(s.profiles.map(p=>p.word)),ids=new Set(s.attempts.map(a=>a.id));s.profiles.push(...data.profiles.filter(p=>!words.has(p.word)));s.attempts=[...s.attempts,...data.attempts.filter(a=>!ids.has(a.id))].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,1000);});this.drawTeacher();this.teacherStatus.textContent='復元しました。';}catch(e){this.teacherStatus.textContent=e.message;}finally{restore.disabled=false;}});transfer.append(exportButton,file,restore);records.append(transfer);
   activate(selectedTab);drawList();const initial=this.selectedReadingWord||words()[0];if(initial)selectWord(initial);else detail.append(el('p','reading-empty','左でお題を選ぶか、直接追加してください。'));
  }
  async openQuiz(word=this.app.word,fromDraft=false){
   await this.ready;if(!word)return this.status('さきに おだいを えらんでね。');this.player.stop();this.app.pauseForReading?.();this.quizReturn=document.activeElement;this.quizFromDraft=fromDraft;this.quizWord=word;this.quiz=null;
   const modal=document.getElementById('modalReadingQuiz');modal.classList.add('open');const body=document.getElementById('readingQuizBody');body.replaceChildren();
   body.append(el('p','reading-quiz-intro','おとを きいて、おなじ もじを えらぼう。'));
   const picker=el('select');picker.setAttribute('aria-label','練習する文字・音のまとまり');const profile=this.profile(word);for(const [i,u]of profile.units.entries()){const o=el('option','',u.text);o.value=String(i);picker.append(o);}const current=fromDraft?0:Math.max(0,profile.units.indexOf(unitAt(profile,this.app.cIdx||0)));picker.value=String(current);
   const start=button('このもじで れんしゅう',async()=>{await this.finishQuiz(false);this.makeQuestion(profile,Number(picker.value));});const teacher=el('details','reading-quiz-config');teacher.append(el('summary','','おとなの方へ：練習する文字'),picker,start);body.append(teacher);
   this.quizArea=el('div','reading-question');body.append(this.quizArea);this.makeQuestion(profile,current);document.getElementById('btnCloseReadingQuiz').focus?.();
  }
  makeQuestion(profile,index){
   this.player.stop();this.quizArea.replaceChildren();const unit=profile.units[index],other=unit&&foil(unit);
   if(!unit||!unit.reading&&!unit.audio||!other){this.quizArea.append(el('p','','この もじの よみと、２たくの もじを、せっていで おとなのひとに とうろくしてもらってね。'));return;}
   const id=root.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();const q=this.quiz={id,date:new Date().toISOString(),word:profile.word,target:unit.text,reading:unit.reading,other,answers:[],plays:0,hint:false,adultHelp:false,correct:false,completed:false,practiceId:this.quizFromDraft?null:this.app.practiceId||null,source:unit.audio?'file':'speech',heard:false,busy:false};
   const status=el('p','reading-question-status','「おとを きく」を おしてね。');status.setAttribute('role','status');const choices=el('div','reading-choices');const options=[unit.text,other];if(Math.random()<.5)options.reverse();q.buttons=[];
   const play=speechButton('おとを きく',async()=>{
    if(q.busy||this.quiz!==q)return;q.busy=true;play.disabled=true;q.buttons.forEach(b=>b.disabled=true);status.textContent='きいているよ。';
    try{await this.player.play(unit.reading,unit.audio,()=>this.beforeSound(!!unit.audio));if(this.quiz!==q)return;q.plays++;q.heard=true;status.textContent='おなじ おとの もじを えらんでね。';await this.persistQuestion(q);}
    catch(e){if(this.quiz===q)status.textContent=e.message;}finally{if(this.quiz===q){q.busy=false;play.disabled=false;q.buttons.forEach(b=>b.disabled=!q.heard||q.correct);}}
   });q.play=play;
   for(const text of options){const choice=button(text,async()=>{
    if(this.quiz!==q||q.busy||!q.heard||q.correct||q.answers.length>=50)return;q.busy=true;q.buttons.forEach(b=>b.disabled=true);q.answers.push(text);q.correct=text===unit.text;q.completed=q.correct;
    status.textContent=q.correct?'おなじ おとだね。':'もういちど きいて、えらんでみよう。';try{await this.persistQuestion(q);}catch(e){status.textContent=e.message;}finally{q.busy=false;if(this.quiz===q)q.buttons.forEach(b=>b.disabled=q.correct);}
   });choice.classList.add('reading-choice');choice.disabled=true;choice.setAttribute('aria-label',text);q.buttons.push(choice);choices.append(choice);}
   const hint=button('ヒント',async()=>{if(this.quiz!==q||!q.heard)return;q.hint=true;q.buttons.forEach(b=>b.classList.toggle('reading-hint',b.textContent===q.target));await this.persistQuestion(q).catch(e=>{status.textContent=e.message;});});
   const help=el('label','reading-adult-help'),check=el('input');check.type='checkbox';check.onchange=()=>{q.adultHelp=check.checked;if(q.plays)this.persistQuestion(q).catch(e=>{status.textContent=e.message;});};help.append(check,el('span','','大人の援助あり'));
   const again=button('もういちど',async()=>{if(q.busy)return;await this.finishQuiz(false);this.makeQuestion(profile,index);});
   const write=button('かいてみる',async()=>{if(q.busy)return;await this.closeQuiz();if(this.quizFromDraft){const library=this.app.lessonLibrary;(library?.mode==='sequence'?library.queueStart:library?.start)?.click();}});
   this.quizArea.append(play,choices,status,hint,again,write,help);
  }
  persistQuestion(q){return this.update(s=>{const record=normalizeAttempt(q);s.attempts=[record,...s.attempts.filter(a=>a.id!==q.id)].slice(0,1000);});}
  async finishQuiz(completed){const q=this.quiz;if(!q)return;this.quiz=null;this.player.stop();if(completed)q.completed=true;if(q.plays||q.answers.length)try{await this.persistQuestion(q);}catch(e){this.status(e.message);}}
  async closeQuiz(){await this.finishQuiz(false);document.getElementById('modalReadingQuiz').classList.remove('open');this.quizReturn?.focus?.();this.app.updateOrientation?.();}
 }
 root.MonjiReading={deviceVoiceDefault,resolveVoiceURI,KYOKO_VOICE_URI,APP_VOICE_URI,SYSTEM_VOICE_URI,phonetic,numberReading,composeUnits,hasSound,BASIC,hira,autoProfile,normalizeProfile,normalizeState,normalizeAttempt,unitAt,foil,Player,Controller};
 if(typeof module!=='undefined')module.exports=root.MonjiReading;
})(globalThis);
