/* Local-only audio editing. Original samples are never changed by trimming or gain. */
(function(root){
 'use strict';
 function samples(buffer,start=0,end=buffer.duration,normalize=true){
  if(!buffer||!Number.isFinite(buffer.sampleRate)||!buffer.numberOfChannels)throw new Error('音声を読み取れませんでした。');
  const duration=buffer.length/buffer.sampleRate;
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>duration+.001||end-start<.05||end-start>30.001)throw new Error('残す範囲は0.05秒以上、30秒以内にしてください。');
  const rate=Math.min(22050,buffer.sampleRate),count=Math.floor((end-start)*rate),output=new Float32Array(count),channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));let peak=0;
  for(let i=0;i<count;i++){
   const at=Math.min(buffer.length-1,(start+i/rate)*buffer.sampleRate),a=Math.floor(at),b=Math.min(buffer.length-1,a+1),mix=at-a;let value=0;
   for(const channel of channels)value+=(channel[a]*(1-mix)+channel[b]*mix)/channels.length;
   if(!Number.isFinite(value))throw new Error('音声のデータが正しくありません。');output[i]=value;peak=Math.max(peak,Math.abs(value));
  }
  if(peak<.0001)throw new Error('音声がほとんど入っていません。マイクと録音範囲を確認してください。');
  const gain=normalize?Math.pow(10,-1/20)/peak:1;
  for(let i=0;i<output.length;i++)output[i]=Math.max(-1,Math.min(1,output[i]*gain));
  return {data:output,sampleRate:rate,peak,gain};
 }
 function encodeWav(buffer,start,end,normalize=true){
  const pcm=samples(buffer,start,end,normalize),array=new ArrayBuffer(44+pcm.data.length*2),view=new DataView(array);
  const write=(at,text)=>{for(let i=0;i<text.length;i++)view.setUint8(at+i,text.charCodeAt(i));};
  write(0,'RIFF');view.setUint32(4,array.byteLength-8,true);write(8,'WAVE');write(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,pcm.sampleRate,true);view.setUint32(28,pcm.sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);write(36,'data');view.setUint32(40,pcm.data.length*2,true);
  pcm.data.forEach((value,i)=>view.setInt16(44+i*2,Math.round(value*(value<0?32768:32767)),true));return array;
 }
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const btn=(text,click)=>{const n=el('button','btn',text);n.type='button';n.onclick=click;return n;};
 function dataURL(blob){return new Promise((resolve,reject)=>{const reader=new root.FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('音声を保存用に変換できませんでした。'));reader.readAsDataURL(blob);});}
 class Editor{
  constructor(options={}){this.options=options;this.sequence=0;this.urls=[];this.create();root.addEventListener?.('pagehide',()=>this.close());document.addEventListener('visibilitychange',()=>{if(document.hidden){if(this.captureState==='countdown'||this.recorder?.state==='recording')this.stopRecording();else if(this.captureState==='preparing'){this.sequence++;this.capture('idle','録音を中止しました');this.record.disabled=false;this.setEditing(!!this.buffer);}this.stopPreview();}});}
  create(){
   this.modal=el('div','modal-overlay reading-modal reading-audio-modal');this.modal.id='modalReadingAudio';this.modal.setAttribute('role','dialog');this.modal.setAttribute('aria-modal','true');this.modal.setAttribute('aria-labelledby','readingAudioTitle');
   const panel=el('div','modal'),head=el('div','modal-head'),title=el('h2','','読みの音声を録音・編集');title.id='readingAudioTitle';head.append(title,btn('とじる',()=>this.close()));
   const body=el('div','modal-body');body.append(el('p','','録音または音声ファイルから、使いたい範囲を残せます。録音は最長30秒です。範囲を確認して「この音声を登録」を押すと、そのお題へ保存されます。'));
   const actions=el('div','reading-audio-actions');this.record=btn('録音する',()=>this.startRecording());this.stop=btn('録音を止める',()=>this.stopRecording());this.stop.disabled=true;
   this.file=el('input');this.file.type='file';this.file.accept='audio/*';this.file.setAttribute('aria-label','編集する音声ファイル（2MB以内）');this.file.onchange=async()=>{const file=this.file.files?.[0];if(!file)return;try{if(file.size>2*1024*1024)throw new Error('ファイルは2MB以内にしてください。');await this.decode(file,this.sequence);}catch(e){this.message(e.message);}};
   actions.append(this.record,this.stop,this.file);body.append(actions);
   this.wave=el('canvas','reading-audio-wave');this.wave.width=800;this.wave.height=140;this.wave.setAttribute('aria-label','録音した音声の波形と残す範囲');const visual=el('div','reading-audio-visual');this.indicator=el('div','reading-capture-indicator','録音できます');this.indicator.setAttribute('role','status');this.indicator.dataset.state='idle';visual.append(this.wave,this.indicator);body.append(visual);
   const trims=el('div','reading-audio-trims');this.start=this.field('残す範囲の開始（秒）');this.end=this.field('残す範囲の終了（秒）');trims.append(this.start.wrap,this.end.wrap);body.append(trims);
   const normalize=el('label','reading-audio-normalize');this.normalize=el('input');this.normalize.type='checkbox';this.normalize.checked=true;normalize.append(this.normalize,el('span','','音量をそろえる（ノーマライズ・ピーク −1dB）'));body.append(normalize);
   const editActions=el('div','reading-audio-actions');this.preview=btn('選んだ範囲を聞く',()=>this.playPreview());this.preview.dataset.sfx='speech';this.reset=btn('範囲を元に戻す',()=>{if(this.buffer)this.setRange(0,this.buffer.duration);});this.use=btn('この音声を登録',()=>this.apply());editActions.append(this.preview,btn('再生を止める',()=>this.stopPreview()),this.reset,this.use);body.append(editActions);
   this.status=el('p','reading-audio-status');this.status.setAttribute('role','status');body.append(this.status);panel.append(head,body);this.modal.append(panel);document.querySelector('body')?.append(this.modal);
   this.modal.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();this.close();}});this.setEditing(false);
  }
  field(text){
   const wrap=el('label','reading-field'),label=el('span','',text),range=el('input'),number=el('input');range.type='range';range.min=0;range.max=30;range.step=.01;number.type='number';number.min=0;number.max=30;number.step=.01;range.disabled=number.disabled=true;
   const changed=value=>{const duration=this.buffer?.duration||30,v=Math.max(0,Math.min(duration,Number(value)));range.value=number.value=String(v);this.draw();};range.oninput=()=>changed(range.value);number.oninput=()=>changed(number.value);
   let pointer=null;
   const move=event=>{const r=range.getBoundingClientRect();if(r.width>0)changed(Number(range.min)+(Number(range.max)-Number(range.min))*Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)));};
   range.addEventListener('pointerdown',event=>{if(range.disabled||event.button>0||pointer!==null)return;event.preventDefault();pointer=event.pointerId;range.setPointerCapture?.(pointer);move(event);});range.addEventListener('pointermove',event=>{if(event.pointerId===pointer){event.preventDefault();move(event);}});for(const name of ['pointerup','pointercancel','lostpointercapture'])range.addEventListener(name,()=>{pointer=null;});range.addEventListener('contextmenu',event=>event.preventDefault());wrap.append(label,range,number);return {wrap,range,number};
  }
  message(text){this.status.textContent=text;}
  capture(state,text){this.captureState=state;this.indicator.dataset.state=state;this.indicator.textContent=text;this.record.textContent=state==='recording'?'● 録音中':state==='countdown'?'録音の準備中':'録音する';}
  cancelCountdown(){clearTimeout(this.countdownTimer);this.countdownResolve?.();this.countdownResolve=null;clearInterval(this.elapsedTimer);}

  setEditing(ready){for(const n of [this.start.range,this.start.number,this.end.range,this.end.number,this.preview,this.reset,this.use,this.normalize])n.disabled=!ready;}
  open(value,change){
   this.close();this.options.stop?.();this.options.beforeSound?.();this.returnFocus=document.activeElement;this.change=change;this.buffer=null;this.sequence++;this.modal.classList.add('open');this.record.disabled=false;this.stop.disabled=true;this.file.disabled=false;this.setEditing(false);this.message('「録音する」を押すとマイクの使用を確認します。');this.draw();
   if(value){const seq=this.sequence;root.fetch(value).then(r=>r.blob()).then(blob=>this.decode(blob,seq)).catch(e=>{if(this.sequence===seq)this.message('登録音声を開けませんでした。'+e.message);});}this.record.focus?.();
  }
  stopPreview(){this.releasePreview?.();this.releasePreview=null;try{this.previewAudio?.pause();}catch{}this.previewAudio=null;for(const url of this.urls)root.URL.revokeObjectURL(url);this.urls=[];}
  close(){
   this.sequence++;this.cancelCountdown();this.capture('idle','録音できます');this.modal.classList.remove('open');clearTimeout(this.timer);this.stopPreview();if(this.recorder?.state==='recording')try{this.recorder.stop();}catch{}this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.recorder=null;this.decodeContext?.close?.().catch(()=>{});this.decodeContext=null;this.returnFocus?.focus?.();
  }
  async startRecording(){
   if(this.record.disabled)return;const token=this.sequence;this.decodeVersion=(this.decodeVersion||0)+1;this.options.beforeSound?.();this.options.stop?.();this.stopPreview();this.record.disabled=true;this.setEditing(false);this.capture('preparing','マイクを準備中');this.message('マイクを準備しています…');
   if(!root.navigator?.mediaDevices?.getUserMedia||!root.MediaRecorder){this.record.disabled=false;this.setEditing(!!this.buffer);this.capture('idle','録音できません');this.message('この環境では録音できません。HTTPSで開き、マイクの利用制限を確認してください。音声ファイルからの追加も使えます。');return;}
   let stream;
   try{
    stream=await root.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    if(this.sequence!==token){stream.getTracks().forEach(t=>t.stop());return;}
    this.stream=stream;this.capture('countdown','3');this.stop.disabled=false;this.file.disabled=true;
    const countdown=this.options.countdownMs??3000;
    if(countdown>0)for(let n=3;n>0;n--){this.capture('countdown',String(n));await new Promise(resolve=>{this.countdownResolve=resolve;this.countdownTimer=setTimeout(resolve,countdown/3);});this.countdownResolve=null;if(this.sequence!==token||this.captureState!=='countdown'){stream.getTracks().forEach(t=>t.stop());return;}}
    const mime=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(m=>root.MediaRecorder.isTypeSupported?.(m));
    const recorder=this.recorder=new root.MediaRecorder(stream,mime?{mimeType:mime}:undefined),chunks=[];this.file.disabled=true;this.setEditing(false);
    recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
    recorder.onstop=async()=>{clearTimeout(this.timer);clearInterval(this.elapsedTimer);stream.getTracks().forEach(t=>t.stop());if(this.sequence!==token)return;this.stream=null;this.recorder=null;this.capture('processing','音声を準備中');this.record.disabled=false;this.stop.disabled=true;this.file.disabled=false;try{if(!chunks.length)throw new Error('録音した音声がありません。');await this.decode(new root.Blob(chunks,{type:recorder.mimeType||'audio/mp4'}),token);}catch(e){if(this.sequence===token){this.capture('idle','音声を開けませんでした');this.message(e.message);}}};
    recorder.onerror=()=>{clearTimeout(this.timer);clearInterval(this.elapsedTimer);stream.getTracks().forEach(t=>t.stop());if(this.sequence===token){this.record.disabled=false;this.stop.disabled=true;this.file.disabled=false;this.capture('idle','録音を停止しました');this.message('録音を続けられませんでした。マイクの設定を確認してください。');}};
    recorder.start();const started=Date.now();this.capture('recording','● 録音中 00:00');this.elapsedTimer=setInterval(()=>{const seconds=Math.min(30,Math.floor((Date.now()-started)/1000));this.indicator.textContent='● 録音中 00:'+String(seconds).padStart(2,'0');},1000);this.stop.disabled=false;this.message('録音中です。終わったら「録音を止める」を押してください。');this.timer=setTimeout(()=>this.stopRecording(),30000);
   }catch(e){stream?.getTracks().forEach(t=>t.stop());if(this.sequence!==token)return;this.capture('idle','録音を開始できません');this.setEditing(!!this.buffer);this.record.disabled=false;this.stop.disabled=true;this.file.disabled=false;this.message(e.name==='NotAllowedError'?'マイクの使用が許可されていません。Safariのこのサイトのマイク設定を確認してください。':'録音を開始できませんでした。'+e.message);}
  }
  stopRecording(){if(this.captureState==='countdown'){this.sequence++;this.cancelCountdown();this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.capture('idle','録音を中止しました');this.record.disabled=false;this.stop.disabled=true;this.file.disabled=false;this.setEditing(!!this.buffer);this.message('録音を中止しました。');return;}clearTimeout(this.timer);clearInterval(this.elapsedTimer);if(this.recorder?.state==='recording'){this.stop.disabled=true;this.message('音声を準備しています…');try{this.recorder.stop();}finally{this.stream?.getTracks().forEach(t=>t.stop());}}}
  async decode(blob,token){
   const revision=this.decodeVersion=(this.decodeVersion||0)+1;this.stopPreview();const AC=root.AudioContext||root.webkitAudioContext;if(!AC)throw new Error('この端末では音声を編集できません。');const context=new AC();this.decodeContext=context;
   try{const buffer=await context.decodeAudioData(await blob.arrayBuffer());if(token!==this.sequence||revision!==this.decodeVersion)return;if(!Number.isFinite(buffer.duration)||buffer.duration<.05)throw new Error('音声が短すぎます。');this.buffer=buffer;this.normalize.checked=true;this.setRange(0,Math.min(30,buffer.duration));this.setEditing(true);this.capture('editing','範囲を選んで登録');this.message(`音声 ${buffer.duration.toFixed(2)}秒。残す範囲を指定してください。`);}finally{await context.close().catch(()=>{});if(this.decodeContext===context)this.decodeContext=null;}
  }
  setRange(start,end){for(const f of [this.start,this.end]){f.range.max=f.number.max=String(this.buffer?.duration||30);}this.start.range.value=this.start.number.value=String(start);this.end.range.value=this.end.number.value=String(end);this.draw();}
  draw(){
   const ctx=this.wave.getContext('2d'),w=this.wave.width,h=this.wave.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#fffdf4';ctx.fillRect(0,0,w,h);if(!this.buffer)return;
   const data=this.buffer.getChannelData(0),duration=this.buffer.duration,a=Number(this.start.number.value)/duration*w,b=Number(this.end.number.value)/duration*w;ctx.fillStyle='#dcefdc';ctx.fillRect(a,0,b-a,h);ctx.strokeStyle='#496e54';ctx.beginPath();
   for(let x=0;x<w;x++){const start=Math.floor(x*data.length/w),end=Math.max(start+1,Math.floor((x+1)*data.length/w));let min=0,max=0;for(let i=start;i<end&&i<data.length;i++){min=Math.min(min,data[i]);max=Math.max(max,data[i]);}ctx.moveTo(x,h/2+min*h*.45);ctx.lineTo(x,h/2+max*h*.45);}ctx.stroke();ctx.strokeStyle='#195f81';ctx.lineWidth=2;for(const x of [a,b]){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
  }
  output(){if(!this.buffer)throw new Error('先に録音するか、音声ファイルを開いてください。');return new root.Blob([encodeWav(this.buffer,Number(this.start.number.value),Number(this.end.number.value),this.normalize.checked)],{type:'audio/wav'});}
  async playPreview(){try{root.MonjiButtonAudio?.silence();this.stopPreview();this.options.beforeSound?.();const blob=this.output(),url=root.URL.createObjectURL(blob);this.urls.push(url);const audio=this.previewAudio=new root.Audio(url);this.releasePreview=root.MonjiAudioBalance?.attach(audio,'file');audio.onended=()=>this.stopPreview();audio.onerror=()=>{this.stopPreview();this.message('試聴できませんでした。');};await audio.play();this.message('選んだ範囲を試聴しています。');}catch(e){this.stopPreview();this.message(e.message);}}
  async apply(){const token=this.sequence;this.use.disabled=true;try{const blob=this.output();if(blob.size>2*1024*1024)throw new Error('音声が大きすぎます。範囲を短くしてください。');const encoded=await dataURL(blob);if(token!==this.sequence)return;await this.change(encoded);if(token===this.sequence)this.close();}catch(e){if(token===this.sequence)this.message(e.message);}finally{this.use.disabled=false;}}
 }
 root.MonjiReadingAudio={samples,encodeWav,dataURL,Editor};if(typeof module!=='undefined')module.exports=root.MonjiReadingAudio;
})(globalThis);
