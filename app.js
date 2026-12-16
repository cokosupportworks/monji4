
  (function() {
    'use strict';

    // 1. Web Audio Synthesizer
    class Sound {
      constructor() { this.ctx = null; this.on = true; }
      retire(){
        this.stopScene();this.stopButton?.();this.stopButton=null;this.stopFeedback?.();this.stopFeedback=null;this.releaseBalance?.();this.releaseBalance=null;this.output=null;
        const ctx=this.ctx;this.ctx=null;this.noiseBuffer=null;this.airBuffer=null;this.railNoiseBuffer=null;this.ready=null;
        try{Promise.resolve(ctx?.close?.()).catch(()=>{});}catch{}
      }
      init() {
        try {
          if(this.ctx?.state==='closed'||this.ctx?.state==='interrupted')this.retire();
          if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(AC)this.ctx=new AC();}
          if(!this.ctx)return;
          const ctx=this.ctx;
          if(!this.output&&globalThis.MonjiAudioBalance&&ctx.createGain){this.output=ctx.createGain();this.releaseBalance=MonjiAudioBalance.connect(this.output,ctx,'effects');}
          if(ctx.state==='suspended'||ctx.state==='interrupted')this.ready=Promise.resolve(ctx.resume()).catch(error=>{this.lastError=error;return false;});
          else this.ready=Promise.resolve(true);
        }catch(error){this.lastError=error;}
      }
      whenReady(play,active=()=>true){
        const ctx=this.ctx;if(!ctx)return;
        const run=()=>{if(this.on&&this.ctx===ctx&&(!ctx.state||ctx.state==='running')&&active())play(ctx);};
        if(!ctx.state||ctx.state==='running')run();else Promise.resolve(this.ready).then(run).catch(error=>{this.lastError=error;});
      }
      // SFX Vibe Forge Studio (© 2026 ココサポートワークス).
      // Exponential ramps require a positive target, so 0 is represented by 0.0001.
      preset(kind,slot){
        const feedback=slot==='stopFeedback';if(!feedback)this[slot]?.();if(!this.on)return;this.init();const requested=performance.now(),sources=[],nodes=[];let active=true,remaining=0;
        const stop=()=>{if(!active)return;active=false;for(const source of sources)try{source.stop();}catch{}for(const node of nodes)node.disconnect?.();if(feedback)this.feedbackStops?.delete(stop);else if(this[slot]===stop)this[slot]=null;};if(feedback){this.feedbackStops||=new Set();this.feedbackStops.add(stop);this.stopFeedback=()=>{for(const end of [...this.feedbackStops])end();};}else this[slot]=stop;
        const spec=kind==='correct'?{wave:'sine',volume:.60,attack:.003,decay:.353,duration:.503,from:659,to:659,glide:.100,voices:[[1,0],[1.2599,.110]]}:kind==='cancel'?{wave:'triangle',volume:.38,attack:.002,decay:.092,duration:.122,from:450,to:210,glide:.080,voices:[[1,0],[.7492,.060]]}:{wave:'sine',volume:.50,attack:.003,decay:.133,duration:.163,from:380,to:540,glide:.060,voices:[[1,0],[2,.020]]};
        this.whenReady(ctx=>{try{const now=ctx.currentTime,main=ctx.createGain();nodes.push(main);main.gain.setValueAtTime(spec.volume,now);main.connect(this.output||ctx.destination);remaining=spec.voices.length;
          for(const [factor,offset]of spec.voices){const t=now+offset,gain=ctx.createGain(),src=ctx.createOscillator();nodes.push(gain,src);sources.push(src);gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(1,t+spec.attack);gain.gain.exponentialRampToValueAtTime(.0001,t+spec.decay);gain.gain.exponentialRampToValueAtTime(.0001,t+spec.duration);src.type=spec.wave;src.frequency.setValueAtTime(spec.from*factor,t);if(kind==='correct')src.frequency.linearRampToValueAtTime(spec.to*factor,t+spec.glide);else src.frequency.exponentialRampToValueAtTime(spec.to*factor,t+spec.glide);src.connect(gain);gain.connect(main);src.onended=()=>{if(--remaining===0)stop();};src.start(t);src.stop(t+spec.duration+.05);}
        }catch(error){this.lastError=error;stop();}},()=>active&&performance.now()-requested<400);return stop;
      }
      success(){return this.preset('correct','stopFeedback');}
      decision(){return this.preset('decision','stopButton');}
      cancelButton(){return this.preset('cancel','stopButton');}
      repeatRoll(duration=1.2){return this.railwayEffect('stopRepeatRoll',duration,({now,master,filter,tone})=>{const f=filter('lowpass',900,.7);if(f)f.connect(master);tone('triangle',190,130,now,duration,.035,f||master);for(let i=0;i<6;i++)tone('triangle',320,110,now+i*.18,.075,.027,f||master);});}
      fail() {
        if (!this.on) return; this.init(); if (!this.ctx) return;
        try {
          const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'triangle'; o.frequency.setValueAtTime(329.63, t); o.frequency.linearRampToValueAtTime(261.63, t + 0.2);
          g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          o.connect(g); g.connect(this.output||this.ctx.destination); o.start(t); o.stop(t + 0.25);
        } catch(e){}
      }
      stopScene(keepTrain=false){
        for(const slot of ['stopTrain','stopAir','stopDoor','stopBell','stopChime','stopRepeatRoll']){if(keepTrain&&slot==='stopTrain')continue;this[slot]?.();this[slot]=null;}
      }
      // Every scene uses the existing gesture-unlocked context and owns all its sources.
      railwayEffect(slot,duration,build){
        this[slot]?.();
        if(!this.on)return()=>{};this.init();
        let active=true,pending=0;const sources=[],nodes=[],requested=performance.now();
        const cleanup=()=>{for(const node of nodes)node.disconnect?.();if(this[slot]===stop)this[slot]=null;};
        const stop=()=>{if(!active)return;active=false;for(const source of sources)try{source.stop();}catch{}cleanup();};
        this[slot]=stop;
        this.whenReady(ctx=>{
          try{
            const now=ctx.currentTime,end=now+duration,master=ctx.createGain();
            master.gain.setValueAtTime(.72,now);master.connect(this.output||ctx.destination);nodes.push(master);
            const gain=(value,target=master)=>{const g=ctx.createGain();g.gain.setValueAtTime(value,now);g.connect(target);nodes.push(g);return g;};
            const filter=(type,freq,q=1)=>{if(!ctx.createBiquadFilter)return null;const f=ctx.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,now);f.Q.setValueAtTime(q,now);nodes.push(f);return f;};
            const play=(source,at,length)=>{
              const finish=Math.min(at+length,end);if(finish<=at)return;
              sources.push(source);nodes.push(source);pending++;
              source.onended=()=>{if(--pending===0&&active){active=false;cleanup();}};
              source.start(at);source.stop(finish);
            };
            const tone=(type,from,to,at,length,volume,target=master)=>{
              length=Math.min(length,end-at);if(length<.008)return;
              const o=ctx.createOscillator(),g=gain(.001,target);o.type=type;
              o.frequency.setValueAtTime(from,at);if(from!==to)o.frequency.exponentialRampToValueAtTime(to,at+length*.85);
              g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(Math.max(.001,volume),at+.004);g.gain.exponentialRampToValueAtTime(.001,at+length);
              o.connect(g);play(o,at,length);return o;
            };
            build({ctx,now,end,master,gain,filter,play,tone,nodes});
            if(!sources.length){active=false;cleanup();}
          }catch(error){this.lastError=error;stop();}
        },()=>active&&!document.hidden&&performance.now()-requested<500);
        return stop;
      }
      railwayNoise(ctx,pink=false){
        const key=pink?'railNoiseBuffer':'airBuffer';if(this[key])return this[key];
        const rate=ctx.sampleRate||44100,buffer=ctx.createBuffer(1,Math.ceil(rate*2),rate),data=buffer.getChannelData(0);
        let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
        for(let i=0;i<data.length;i++){
          const white=Math.random()*2-1;
          if(pink){
            b0=.99886*b0+white*.0555179;b1=.99332*b1+white*.0750759;b2=.969*b2+white*.153852;
            b3=.8665*b3+white*.3104856;b4=.55*b4+white*.5329522;b5=-.7616*b5-white*.016898;
            data[i]=(b0+b1+b2+b3+b4+b5+b6+white*.5362)*.09;b6=white*.115926;
          }else data[i]=white;
        }
        this[key]=buffer;return buffer;
      }
      train(duration,delay=0,motion='cruise',tailMs=0){
        this.stopAir?.();this.stopDoor?.();
        const motionSeconds=Math.max(.001,duration/1000),tailSeconds=Math.max(0,tailMs/1000),seconds=motionSeconds+tailSeconds;
        return this.railwayEffect('stopTrain',(duration+delay)/1000+tailSeconds,({ctx,now,end,master,gain,filter,play,tone})=>{
          const start=now+delay/1000;
          const state=p=>{
            p=Math.min(1,p);
            const speed=motion==='arrival'?65*Math.pow(1-p,1.3):motion==='departure'?65*Math.pow(p,1.3):25;
            const proximity=motion==='arrival' ? .25+.75*Math.min(1,p*2) : motion==='departure' ? 1-.75*p : .8;
            return {speed,proximity};
          };
          let rolling,rumble,railFilter,brakeGain,brakeOsc;
          if(ctx.createBuffer&&ctx.createBufferSource&&ctx.createBiquadFilter){
            const buffer=this.railwayNoise(ctx,true);
            const noiseLayer=(type,freq,q)=>{
              const source=ctx.createBufferSource(),f=filter(type,freq,q),g=gain(.0001);source.buffer=buffer;source.loop=true;
              source.connect(f);f.connect(g);play(source,start,seconds);return {g,f};
            };
            ({g:rolling,f:railFilter}=noiseLayer('bandpass',260,.6));
            ({g:rumble}=noiseLayer('lowpass',140,.7));
            const ambient=noiseLayer('lowpass',280,.7).g;
            ambient.gain.setValueAtTime(.03,start);ambient.gain.exponentialRampToValueAtTime(.0001,end);
            if(motion==='arrival'){
              const f=filter('bandpass',2600,18);brakeGain=gain(.0001);brakeOsc=ctx.createOscillator();brakeOsc.type='sawtooth';
              brakeOsc.frequency.setValueAtTime(2650,start);brakeOsc.connect(f);f.connect(brakeGain);play(brakeOsc,start,seconds);
            }
            // Schedule finite speed automation rather than leave always-running nodes behind.
            for(let elapsed=0;elapsed<seconds;elapsed+=.05){
              const {speed,proximity}=state(elapsed/motionSeconds),norm=Math.min(speed/65,1),at=start+elapsed;
              rolling.gain.setValueAtTime(Math.max(.0001,Math.pow(norm,.85)*.82*proximity),at);
              rumble.gain.setValueAtTime(Math.max(.0001,Math.pow(norm,.75)*.68*proximity),at);
              railFilter.frequency.setValueAtTime(160+norm*620,at);
              if(brakeOsc){
                brakeOsc.frequency.setValueAtTime(2480+speed*14,at);
                brakeGain.gain.setValueAtTime(speed>1&&speed<24 ? .016*Math.sin(speed/24*Math.PI)*proximity : .0001,at);
              }
            }
            for(const g of [rolling,rumble,brakeGain].filter(Boolean))g.gain.exponentialRampToValueAtTime(.0001,end);
          }
          // Integrate speed between joints so acceleration cannot schedule a long
          // interval using only the initial near-zero departure speed.
          let phase=motion==='departure'?0:1,lastJoint=-1;
          for(let elapsed=0;elapsed<seconds;elapsed+=.02){
            const {speed,proximity}=state(elapsed/motionSeconds);
            if(speed<=3)continue;
            if(phase>=1&&elapsed-lastJoint>=.24-.0001){
              phase=Math.max(0,phase-1);lastJoint=elapsed;
              const volume=proximity*Math.min(1,.35+speed/22);
              for(const [offset,pitch]of [[0,96],[.115,78]]){
                const at=start+elapsed+offset;if(at>=end)continue;
                tone('triangle',pitch,26,at,.1,.40*volume);
                tone('square',pitch*4.5,pitch*1.2,at,.04,.10*volume);
              }
            }
            phase+=.02/Math.max(.24,11/speed);
          }
          const fadeSeconds=motion==='cruise'?Math.min(.3,motionSeconds):.015;
          master.gain.setValueAtTime(.72,tailSeconds?start+motionSeconds:Math.max(now,end-fadeSeconds));master.gain.exponentialRampToValueAtTime(.0001,end);
        });
      }
      approach(){
        return this.railwayEffect('stopChime',1.55,({now,master,filter,tone})=>{
          const f=filter('lowpass',2400,.7);if(f)f.connect(master);
          const notes=[[659.25,0,.2],[783.99,.14,.2],[1046.5,.28,.28],[987.77,.49,.2],[783.99,.63,.2],[880,.77,.28],[783.99,.98,.2],[1046.5,1.12,.36]];
          for(const [hz,at,length]of notes){tone('sine',hz,hz,now+at,length,.095,f||master);tone('sine',hz*2,hz*2,now+at,.08,.018,f||master);}
        });
      }
      bell(){
        return this.railwayEffect('stopBell',2.35,({ctx,now,master,gain,filter,play,tone})=>{
          const f=filter('bandpass',1800,.9);if(f)f.connect(master);
          const bell=gain(.001,f||master);bell.gain.exponentialRampToValueAtTime(.09,now+.04);bell.gain.setValueAtTime(.09,now+2.22);bell.gain.exponentialRampToValueAtTime(.001,now+2.3);
          const modulation=gain(.035,bell.gain),tremolo=ctx.createOscillator();tremolo.type='square';tremolo.frequency.setValueAtTime(22,now);tremolo.connect(modulation);play(tremolo,now,2.35);
          [1180,1790,2410,3120].forEach((hz,i)=>tone(i%2?'sine':'triangle',hz,hz,now,2.35,.4/(i+1),bell));
        });
      }
      air(duration=.65,volume=.24){
        return this.railwayEffect('stopAir',duration,({ctx,now,master,filter,gain,play})=>{
          const source=ctx.createBufferSource(),f=filter('highpass',1600,.7),g=gain(.001);source.buffer=this.railwayNoise(ctx);source.loop=true;
          f.frequency.exponentialRampToValueAtTime(700,now+duration);
          g.gain.exponentialRampToValueAtTime(volume,now+.04);g.gain.exponentialRampToValueAtTime(.001,now+duration);
          source.connect(f);f.connect(g);play(source,now,duration);
        });
      }
      door(opening){
        const stopAir=this.air(.55,.18);
        const stopDoor=this.railwayEffect('stopDoor',opening ? .87 : 1,({now,tone})=>tone('triangle',opening?115:85,28,now+(opening ? .72 : .85),.15,.18));
        return()=>{stopAir();stopDoor();};
      }
      complete() {
        if (!this.on) return; this.init(); if (!this.ctx) return;
        try {
          const t = this.ctx.currentTime;
          [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
            const o = this.ctx.createOscillator(), g = this.ctx.createGain();
            o.type = 'triangle'; o.frequency.setValueAtTime(f, t + i * 0.09);
            g.gain.setValueAtTime(0.18, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.6);
            o.connect(g); g.connect(this.output||this.ctx.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.6);
          });
        } catch(e){}
      }
    }
    const sound = new Sound();
    globalThis.MonjiAppVoice?.install(sound);

    // User-supplied recordings share the same unlocked audio context as the effects.
    class RecordedVoice {
      constructor(){this.enabled=true;this.generation=0;this.buffers=new Map();this.files=new Map();this.paths={speed:'assets/voice/slow.wav',pause:'assets/voice/imagine.wav',complete:'assets/voice/completed.wav',departure:'assets/voice/departure.wav',shape:'assets/voice/shape.wav',welcome:'assets/voice/welcome.wav'};}
      unlock(){
        const ctx=sound.ctx;if(!ctx?.decodeAudioData||typeof fetch!=='function')return;
        if(this.context!==ctx){this.context=ctx;this.buffers.clear();}
        for(const [kind,url]of Object.entries(this.paths))if(!this.buffers.has(kind)){
          if(!this.files.has(url)){
            const file=fetch(url).then(response=>{if(!response.ok)throw new Error('音声を読み込めません: '+url);return response.arrayBuffer();});
            this.files.set(url,file);file.catch(()=>{if(this.files.get(url)===file)this.files.delete(url);});
          }
          const loading=this.files.get(url).then(data=>ctx.decodeAudioData(data.slice(0)));
          this.buffers.set(kind,loading);
          loading.catch(error=>{this.lastError=error;if(this.buffers.get(kind)===loading)this.buffers.delete(kind);});
        }
      }
      cancel(){this.generation++;if(this.current){try{this.current.stop();}catch{}this.current=null;}}
      play(kind,onStarted){
        this.cancel();if(!this.enabled||!sound.on||!this.paths[kind])return;
        this.kind=kind;sound.init();this.unlock();const token=this.generation,ctx=sound.ctx,pending=this.buffers.get(kind),requested=performance.now();if(!pending)return;globalThis.MonjiButtonAudio?.silence();
        const active=()=>token===this.generation&&this.enabled&&sound.on&&!document.hidden&&performance.now()-requested<4000;
        pending.then(buffer=>{if(!active()||sound.ctx!==ctx)return;sound.whenReady(()=>{
          if(!active())return;
          try{const source=ctx.createBufferSource();source.buffer=buffer;const release=globalThis.MonjiAudioBalance?MonjiAudioBalance.connect(source,ctx,'file'):(source.connect(ctx.destination),()=>{});this.current=source;globalThis.MonjiButtonAudio?.silence();source.onended=()=>{release();source.disconnect?.();if(this.current===source)this.current=null;};source.start();onStarted?.();}
          catch(error){this.lastError=error;}
        },active);}).catch(error=>{this.lastError=error;});
      }
    }
    const speech = new RecordedVoice();
    globalThis.MonjiButtonAudio?.install(sound,()=>!!speech.current||!!window.app?.reading?.player.cancel||!!window.app?.reading?.audioEditor?.previewAudio);

    // 2. Preset Lists
    const PRESETS = {
      hiragana: 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'.split(''),
      katakana: 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン'.split(''),
      kanji1: '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六'.split(''),
      kanji2: '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話'.split(''),
      numbers: Array.from({length:61},(_,i)=>String(i))
    };

    // 3. Official KanjiVG Stroke Vector Loader
    class StrokeLoader {
      constructor() {
        this.cache = new Map();
        this.pending = new Map(); this.activeRequests = 0; this.requestQueue = [];
      }
      getHex(ch) {
        return ch.codePointAt(0).toString(16).padStart(5, '0');
      }
      load(ch) {
        const fallback = () => /^[0-9]{2}$/.test(ch)
          ? Promise.all([this.load(ch[0]), this.load(ch[1])]).then(([left, right]) => [...left.map(d => 'L:' + d), ...right.map(d => 'R:' + d)])
          : this.loadStandard(ch);
        if(this.modelStore)return this.modelStore.resolve(ch).then(custom=>custom?custom.paths.slice():fallback());
        if(globalThis.MonjiNameStrokes?.[ch])return Promise.resolve(globalThis.MonjiNameStrokes[ch].paths.slice());
        return fallback();
      }
      loadStandard(ch) {
        if (this.cache.has(ch)) return Promise.resolve(this.cache.get(ch));
        if (this.pending.has(ch)) return this.pending.get(ch);
        const task = (async () => {
          if (this.activeRequests < 4) this.activeRequests++;
          else await new Promise(resolve => this.requestQueue.push(resolve));
          try { return await this.loadSource(ch); }
          finally {
            const next = this.requestQueue.shift();
            if (next) next(); else this.activeRequests--;
          }
        })().finally(() => this.pending.delete(ch));
        this.pending.set(ch, task); return task;
      }

      async loadSource(ch) {
        if (this.cache.has(ch)) return this.cache.get(ch);
        const symbols={'ー':['M20,54.5 L89,54.5'],'、':['M40,38 Q48,44 52,54'],'。':['M55,38 C35,38 35,62 55,62 C75,62 75,38 55,38']};
        if(symbols[ch]){this.cache.set(ch,symbols[ch]);return symbols[ch];}
        const bundled = globalThis.MonjiBundledStrokes?.characters?.[ch];
        if (Array.isArray(bundled) && bundled.length) {
          const paths = bundled.slice(); this.cache.set(ch, paths); return paths;
        }
        const k = `kvg_${ch}`;
        try {
          const local = localStorage.getItem(k);
          if (local) {
            const p = JSON.parse(local);
            if (Array.isArray(p) && p.length > 0 && p.every(v => typeof v === 'string' && /^[Mm]/.test(v))) {
              this.cache.set(ch, p);
              return p;
            }
          }
        } catch(e) {}

        const hex = this.getHex(ch);
        const urls = [
          `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`,
          `https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex}.svg`,
          `https://unpkg.com/kanjivg@latest/kanji/${hex}.svg`
        ];

        for (const u of urls) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6000);
          try {
            const res = await fetch(u, { cache: 'force-cache', signal: controller.signal });
            if (res.ok) {
              const txt = await res.text();
              const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
              const paths = Array.from(doc.querySelectorAll('path[d]'))
                .filter(p => !((p.getAttribute('id') || '').includes('StrokeNumbers')))
                .map(p => p.getAttribute('d'));
              if (paths.length > 0) {
                this.cache.set(ch, paths);
                try { localStorage.setItem(k, JSON.stringify(paths)); } catch(e) {}
                return paths;
              }
            }
          } catch(e) {} finally{clearTimeout(timer);}
        }

        throw new Error('この文字の書き順を取得できません。未対応または通信の問題です。');
      }
    }
    const loader = new StrokeLoader();

    // 4. SVG Curve Sampler
    // Cache design-space geometry once. Resizing scales points, not SVG curves.
    const pathCache = new Map();
    function samplePath(dStr, w, h) {
      let entry = pathCache.get(dStr);
      if (!entry) {
        try {
          const slot = dStr.startsWith('L:') ? 'L' : dStr.startsWith('R:') ? 'R' : null;
          const rawD = slot ? dStr.slice(2) : dStr;
          const path = document.getElementById('svgHelperPath');
          if (!path?.getTotalLength) return [];
          path.setAttribute('d', rawD);
          const length = path.getTotalLength();
          if (!(length > 0) || !Number.isFinite(length)) return [];
          const scale = 460 * 0.76 / 109, margin = 460 * 0.12;
          const count = Math.max(30, Math.min(2048, Math.ceil(length * scale / 2)));
          const points = [];
          for (let i = 0; i <= count; i++) {
            const pt = path.getPointAtLength(i * length / count);
            let x = margin + pt.x * scale, y = margin + pt.y * scale;
            if (slot) {
              const cx = slot === 'L' ? 132 : 328;
              x = cx + (x - 230) * 0.60;
              y = 230 + (y - 230) * 0.60;
            }
            points.push({ x, y });
          }
          entry = { points, sizes: new Map() }; pathCache.set(dStr, entry);
          if (pathCache.size > 256) pathCache.delete(pathCache.keys().next().value);
        } catch { return []; }
      } else {
        pathCache.delete(dStr); pathCache.set(dStr, entry);
      }
      if (w === 460 && h === 460) return entry.points;
      const key = w + ':' + h;
      if (!entry.sizes.has(key)) {
        entry.sizes.set(key, entry.points.map(pt => ({x:pt.x*w/460,y:pt.y*h/460})));
        if (entry.sizes.size > 3) entry.sizes.delete(entry.sizes.keys().next().value);
      }
      return entry.sizes.get(key);
    }

    const placedGlyphs=new WeakMap();
    function sampleCharacterPath(d,w,h,char,paths,direction){
      if(!MonjiCore.directionSensitive(char)||!paths)return samplePath(d,w,h);
      if(!placedGlyphs.has(paths))placedGlyphs.set(paths,new Map());
      const cache=placedGlyphs.get(paths),key=char+'|'+direction;
      if(!cache.has(key)){
        const placed=MonjiCore.placeGlyphLines(char,paths.map(path=>samplePath(path,460,460)),direction),lines=new Map();
        paths.forEach((path,i)=>lines.set(path,placed[i]));
        cache.set(key,{lines,sizes:new Map()});
      }
      const glyph=cache.get(key);if(w===460&&h===460)return glyph.lines.get(d)||[];
      const sizeKey=w+':'+h;if(!glyph.sizes.has(sizeKey)){
        const lines=new Map();for(const[path,points]of glyph.lines)lines.set(path,points.map(p=>({x:p.x*w/460,y:p.y*h/460})));glyph.sizes.set(sizeKey,lines);
        if(glyph.sizes.size>3)glyph.sizes.delete(glyph.sizes.keys().next().value);
      }
      return glyph.sizes.get(sizeKey).get(d)||[];
    }

    // 5. Strict Stroke Evaluator
    const evaluateStroke = MonjiCore.evaluate;

    // 6. Main App Controller
    class App {
      constructor() {
        this.word = '';
        this.chars = (globalThis.MonjiText?.split||Array.from)(this.word);
        this.cIdx = 0;
        this.strokes = [];
        this.sIdx = 0;
        this.drawing = [];
        this.userStrokes = []; // 軌跡保存用配列
        this.isDown = false;
        this.showGrid = true;
        this.showGuide = true;
        this.currentCategoryTab = 'hiragana';
        this.knownChars=new Set();this.lessonSequence=[];this.lessonIndex=0;
        const progress=window.monjiStationProgress||{};
        this.stationProgress={completed:Number.isSafeInteger(progress.completed)&&progress.completed>=0?progress.completed:0,recent:Array.isArray(progress.recent)?progress.recent.filter(id=>typeof id==='string').slice(-128):[]};
        
        // もんじぼたる設定
        this.baseOpacity = 1.0;
        this.hotaru = {
          enabled: true,
          visibleSec: 1.5,
          hiddenSec: 3.0,
          currentOpacity: 1.0,
          startTime: 0
        };

        // 学習履歴の読み込み
        this.history = this.loadHistory();

        this.level = 'relaxed';
        this.params = {
          relaxed: { relaxed:true, dev:46, startTol:460, maxRatio:2.5, validRatio:.60, minCoverage:.55 },
          easy: { dev: 38, startTol: 45, maxRatio: 2.2, validRatio: 0.72, minCoverage: 0.65 },
          normal: { dev: 26, startTol: 32, maxRatio: 1.6, validRatio: 0.85, minCoverage: 0.80 },
          strict: { dev: 16, startTol: 20, maxRatio: 1.3, validRatio: 0.92, minCoverage: 0.90 }
        };

        this.stage = document.getElementById('stage');
        this.tplCanvas = document.getElementById('templateCanvas');
        this.drwCanvas = document.getElementById('drawCanvas');
        this.anmCanvas = document.getElementById('animCanvas');
        this.inkCanvas = document.getElementById('inkCanvas');
        this.tplCtx = this.tplCanvas.getContext('2d');
        this.drwCtx = this.drwCanvas.getContext('2d');
        this.anmCtx = this.anmCanvas.getContext('2d');
        this.inkCtx = this.inkCanvas.getContext('2d');
        this.toast = document.getElementById('toast');
        this.hanamaru = document.getElementById('hanamaru');

        const unlockAudio=event=>{if(sound.on&&!event.isComposing){sound.init();speech.unlock();if(this.welcomeVoicePending&&['pointerdown','touchend','keydown'].includes(event.type))this.playWelcomeVoice();}};
        for(const type of (globalThis.MonjiTouchInput?.isIPad()?['touchstart','touchend','click','keydown']:['pointerdown','pointerup','touchend','click','keydown']))document.addEventListener(type,unlockAudio,true);
        this.bindEvents();
        this.bindFoundationEvents();
        this.bindPracticeTools();
        this.resize();
        window.addEventListener('resize', () => { const extras=document.getElementById('selectionExtras');if(extras&&!(window.innerWidth<=700&&window.innerHeight>window.innerWidth))extras.open=true;this.resize(); this.render();this.updateOrientation(); });
        window.addEventListener('orientationchange',()=>this.updateOrientation());
        this.restoreSettings(window.monjiSettings || {});
        this.bindSettingsSliders();
        if(globalThis.MonjiTemplates&&this.archive){
          this.templateStore=new MonjiTemplates.Store(this.archive);loader.modelStore=this.templateStore;
          this.templateEditor=new MonjiTemplates.Editor(this,this.templateStore);
          this.templateStore.ready.then(()=>{if(this.currentCategoryTab==='names')this.populateGrid('names');}).catch(()=>{});
        }
        if(globalThis.MonjiLessons)this.lessonLibrary=new MonjiLessons.LessonLibrary({
          archive:this.archive,currentWord:()=>this.word,onCharacter:(word,end)=>this.reading?.palette(word,end),onDraftChange:()=>this.reading?.sync(),
          canStart:()=>this.orientationReady(),
          onOrientationRequired:button=>this.showOrientationPrompt(button),
          startSequence:words=>this.startSequence(words),
          start:word=>{
            if(this.finishing||this.transitioning||this.isDown||!this.orientationReady())return false;
            this.setWord(word);document.getElementById('modalSelect').classList.remove('open');return true;
          }
        });
        if(globalThis.MonjiReading)this.reading=new MonjiReading.Controller(this);
        this.journey = new JourneyView(this.stage, () => { this.resize(); this.render(); }, (index,event) => this.selectFixed(index,event));
        this.journey.apply(this.display);if(globalThis.MonjiRepeat)this.repeat=new MonjiRepeat.Controller(this,sound);this.resize();
        this.bindJourneyEvents();
        if(typeof ResizeObserver==='function'){
          this.coachResizeObserver=new ResizeObserver(()=>this.fitCoachMessage());
          const coach=document.getElementById('hotarukoCoach');if(coach)this.coachResizeObserver.observe(coach);
        }
        document.fonts?.ready?.then(()=>this.fitCoachMessage());
        window.visualViewport?.addEventListener('resize',()=>{this.resize();this.render();this.fitCoachMessage();});
        this.updateOrientation();
        this.journey.beginReset();
        this.setNotice('');
        this.renderPills();
        this.welcomeVoicePending=true;this.playWelcomeVoice();
      }

      playWelcomeVoice(){
        if(!this.welcomeVoicePending||this.word||document.hidden||globalThis.MonjiOpening?.active)return;
        speech.play('welcome',()=>{this.welcomeVoicePending=false;});
      }

      loadHistory() {
        try {
          const raw = localStorage.getItem('trace_study_history');
          return raw ? JSON.parse(raw) : {};
        } catch(e) {
          return {};
        }
      }

      saveHistoryRecord(char) {
        if (!char) return;
        if (!this.history[char]) {
          this.history[char] = { count: 0, lastDate: null };
        }
        this.history[char].count += 1;
        this.history[char].lastDate = new Date().toISOString();
        try {
          localStorage.setItem('trace_study_history', JSON.stringify(this.history));
        } catch(e) {}
      }

      startHotaru() {
        if (!this.orientationReady() || this.awaitingArrival || this.preparingWord || !this.hotaru.enabled || this.transitioning || this.loading || this.sIdx >= this.strokes.length || document.hidden || document.querySelector('.modal-overlay.open')) return;
        this.cancelHotaruWork();
        this.hotaru.startTime = performance.now();
        this.hotaruRunning = true;
        const generation = this.hotaruGeneration;
        const loop = (time) => {
          if (generation !== this.hotaruGeneration) return;
          this.hotaruAnimId = this.hotaruWaitTimer = null;
          if (!this.hotaru.enabled || document.hidden || !this.orientationReady() || this.awaitingArrival || this.preparingWord || this.transitioning || this.loading || this.sIdx >= this.strokes.length || document.querySelector('.modal-overlay.open')) {
            this.stopHotaru();
            return;
          }
          const elapsed = Math.max(0, (time - this.hotaru.startTime) / 1000);
          const visible = this.hotaru.visibleSec, hidden = this.hotaru.hiddenSec;
          if (this.hotaru.once && elapsed >= visible) {
            this.applyModelOpacity(0);
            this.hotaruRunning = false;
            return;
          }
          // Absolute time keeps phase timing correct even when a timeout is late.
          const phase = elapsed % (visible + hidden);
          const fade = Math.min(0.3, visible / 2, hidden / 2);
          let value, wait = 0;
          if (phase < fade) value = phase / fade;
          else if (phase < visible - fade) { value = 1; wait = visible - fade - phase; }
          else if (phase < visible) value = (visible - phase) / fade;
          else { value = 0; wait = visible + hidden - phase; }
          this.applyModelOpacity(value * this.baseOpacity);
          if (wait > 0) {
            // Stable visible/hidden periods do not need an animation frame.
            this.hotaruWaitTimer = setTimeout(() => loop(performance.now()), Math.max(1, Math.ceil(wait * 1000)));
          } else this.hotaruAnimId = requestAnimationFrame(loop);
        };
        this.hotaruAnimId = requestAnimationFrame(loop);
      }

      cancelHotaruWork() {
        this.hotaruGeneration = (this.hotaruGeneration || 0) + 1;
        if (this.hotaruAnimId != null) cancelAnimationFrame(this.hotaruAnimId);
        if (this.hotaruWaitTimer != null) clearTimeout(this.hotaruWaitTimer);
        this.hotaruAnimId = this.hotaruWaitTimer = null;
        this.hotaruRunning = false;
      }

      stopHotaru() {
        this.cancelHotaruWork();
        this.applyModelOpacity(this.baseOpacity);
      }

      applyModelOpacity(value) {
        this.hotaru.currentOpacity = value;
        const opacity = Math.round(value * 255) / 255;
        if (opacity !== this.modelOpacity) {
          this.modelOpacity = opacity; this.tplCanvas.style.opacity = String(opacity);
        }
        const hidden = value < 0.05;
        if (hidden !== this.modelHidden) {
          this.modelHidden = hidden;
          this.journey?.setModelVisibility(!hidden);
        }
      }

      resize() {
        this.fitCoachMessage();
        const w = this.stage.clientWidth || 460, h = this.stage.clientHeight || 460,dpr=window.devicePixelRatio||1;
        if(w===this.W&&h===this.H&&dpr===this.pixelRatio)return false;
        this.cancelDrawingFrame();
        const previousW=this.W,previousH=this.H;
        const normalized=previousW?MonjiCore.pack(this.userStrokes,previousW,previousH):null;
        this.isDown=false;this.pointerId=null;this.activePointerType=null;this.drawing=[];
        this.pixelRatio=dpr;
        [this.tplCanvas, this.inkCanvas, this.drwCanvas, this.anmCanvas].forEach(c => {
          c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
          c.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
        });
        this.W = w; this.H = h;
        if (normalized) this.userStrokes = MonjiCore.unpack(normalized, w, h);
      }

      showOrientationPrompt(returnFocus){
        if(!this.orientationPopup){
          const popup=document.createElement('div');popup.id='orientationPopup';popup.className='modal-overlay orientation-popup';
          popup.setAttribute('role','alertdialog');popup.setAttribute('aria-modal','true');popup.setAttribute('aria-labelledby','orientationPopupTitle');popup.setAttribute('aria-describedby','orientationPopupMessage');
          const card=document.createElement('div');card.className='modal';
          const title=document.createElement('h2');title.id='orientationPopupTitle';title.textContent='がめんの むきを かえてね';
          const message=document.createElement('p');message.id='orientationPopupMessage';
          const okay=document.createElement('button');okay.className='btn btn-primary';okay.textContent='わかった';
          const close=()=>{popup.classList.remove('open');this.orientationReturnFocus?.focus?.();};
          okay.onclick=close;
          const change=document.createElement('button');change.className='btn btn-primary';
          change.onclick=async()=>{
            if(change.disabled||this.transitioning)return;
            change.disabled=true;
            try{
              document.getElementById('journey-direction').value=window.innerHeight>window.innerWidth?'vertical':'horizontal';
              await this.applyJourneySettings();
              const start=this.orientationReturnFocus;
              close();this.updateOrientation();
              if(document.getElementById('modalSelect').classList.contains('open'))start?.click?.();
            }finally{change.disabled=false;}
          };
          popup.addEventListener('keydown',event=>{
            if(event.key==='Tab'){
              event.preventDefault();
              (document.activeElement===okay&&!change.disabled?change:okay).focus?.();
            }
          });
          document.addEventListener('keydown',event=>{if(event.key==='Escape'&&popup.classList.contains('open')){event.preventDefault();close();}});
          card.append(title,message,change,okay);popup.append(card);document.querySelector('body').append(popup);
          this.orientationPopup=popup;this.orientationPopupMessage=message;this.orientationPopupOkay=okay;this.orientationPopupChange=change;
        }
        this.orientationReturnFocus=returnFocus||document.activeElement;
        this.orientationPopupMessage.textContent=this.display.direction==='vertical'
          ?'たてがきの おだいだよ。\nがめんを たてにしてね。\nそのあと「はじめる」を おしてね。'
          :'よこがきの おだいだよ。\nがめんを よこにしてね。\nそのあと「はじめる」を おしてね。';
        this.orientationPopupChange.textContent=window.innerHeight>window.innerWidth?'たてがきに かえて つづける':'よこがきに かえて つづける';
        this.orientationPopup.classList.add('open');this.orientationPopupOkay.focus?.();
      }
      orientationReady(){return globalThis.MonjiOrientationMatches(this.display?.direction||'vertical',window.innerWidth,window.innerHeight);}
      updateOrientation(){
        const ready=this.orientationReady();this.journey?.setOrientationBlocked(!!this.word&&!ready,this.display?.direction||'vertical');
        const hint=document.getElementById('selectionOrientationHint');
        if(hint){hint.hidden=ready;hint.textContent=this.display?.direction==='vertical'?'がめんを たてにすると はじめられるよ。':'がめんを よこにすると はじめられるよ。';}
        this.lessonLibrary?.syncDraft();
        if(!this.word)return;
        if(!ready){this.cancelDrawingFrame();this.isDown=false;this.pointerId=null;this.drawing=[];this.renderDrawing();clearTimeout(this.autoAdvanceTimer);clearTimeout(this.stopRequestTimer);this.stopHotaru();sound.stopScene();this.journey?.animation?.finish();}
        else if(this.awaitingArrival && !this.loading && !this.preparingWord)this.resumeArrival();
        else if(this.hotaru.enabled && this.inputEnabled())this.startHotaru();
        else if(!this.loading&&!this.preparingWord&&!this.transitioning&&this.strokes.length&&this.sIdx>=this.strokes.length)this.scheduleAdvance();
      }
      async resumeArrival(){
        if(this.wordDataReady===false || !this.awaitingArrival || !this.orientationReady() || this.loading || this.transitioning || document.hidden || document.querySelector('.modal-overlay.open'))return false;
        this.awaitingArrival=false;
        if(this.journey?.canBookend())return this.runTrainScene('arrival');
        this.journey?.revealPrepared();
        if(this.hotaru.enabled && this.inputEnabled())this.startHotaru();
        return true;
      }
      startSequence(words){
        if(this.finishing||this.transitioning||this.isDown||!words.length||!this.orientationReady())return false;
        this.lessonSequence=[...words];this.lessonIndex=0;
        this.setWord(words[0],null,true);
        document.getElementById('modalSelect').classList.remove('open');return true;
      }
      recordStationCompletion(){
        if(!this.chars.length||!this.chars.every((_,i)=>this.sessions[i]?.complete))return;
        if(!this.stationCounted){
          if(!this.stationProgress.recent.includes(this.practiceId)){
            this.stationProgress.completed++;this.stationProgress.recent.push(this.practiceId);this.stationProgress.recent=this.stationProgress.recent.slice(-128);
            const copy={completed:this.stationProgress.completed,recent:[...this.stationProgress.recent]};
            window.monjiStationProgress=copy;this.archive.saveState('stationJourney',copy).catch(()=>this.storageStatus(false));
          }
          this.stationCounted=true;this.stationScene=globalThis.MonjiStations?.forCount(this.stationProgress.completed).id||'seaside';
        }
      }
      showPracticeEnd(){
        this.recordStationCompletion();
        this.departedPractice=this.practiceId;
        this.journey?.showFinale(this.sessions,{
          hasNext:!!this.lessonSequence?.[this.lessonIndex+1],
          alreadyLeft:!!this.trainHasLeft,
          station:globalThis.MonjiStations?.byId(this.stationScene||'seaside'),
          again:()=>this.setWord(this.word,null,true),
          next:()=>this.departFinale()

        });
        if(this.finishing)for(const button of this.journey?.finale?.querySelectorAll('button')||[])button.disabled=true;
        this.updatePracticeTools();this.renderPills();
        this.hanamaru.classList.remove('show');this.saveDraft();
      }
      async finishPractice(){
        if(this.transitioning||this.finishing||this.departedPractice===this.practiceId||!this.chars.length||!this.chars.every((_,i)=>this.sessions[i]?.complete))return;
        this.coachSay('ぜんぶ かけたね！','praise');speech.play('complete');
        this.showPracticeEnd();
      }
      async departFinale(){
        if(this.trainHasLeft||this.transitioning||this.finishing||!this.journey?.finale)return;
        this.trainHasLeft=true;this.saveDraft();
        this.transitioning=true;
        const practice=this.practiceId,header=Array.from(document.querySelectorAll('header button')).map(button=>[button,button.disabled]);
        for(const [button]of header)button.disabled=true;
        this.coachSay('しゅっぱつ、しんこう！','praise');speech.play('departure');
        const tailMs=this.lessonSequence?.[this.lessonIndex+1]?0:1500;
        let departed=false,tailContinues=false;
        try{departed=await this.journey.departFinale(duration=>{
          // Close the doors during the stationary first second, then accelerate.
          const stopRail=sound.train(Math.max(0,duration-1000),1000,'departure',tailMs);sound.bell();const stopDoor=sound.door(false);return completed=>{if(completed&&tailMs)tailContinues=true;else stopRail();stopDoor();sound.stopBell?.();};
        });}
        finally{this.transitioning=false;for(const [button,disabled]of header)button.disabled=disabled;}
        if(!departed){speech.cancel();this.coachSay('ぜんぶ かけたね！','praise');return;}
        if(practice!==this.practiceId)return;
        this.trainHasLeft=true;this.saveDraft();
        if(this.lessonSequence?.[this.lessonIndex+1]){this.lessonIndex++;await this.setWord(this.lessonSequence[this.lessonIndex],null,true);}
        else{
          this.keepDepartureTailOnSelect=tailContinues;
          try{document.getElementById('btnOpenSelect').click();}finally{this.keepDepartureTailOnSelect=false;}
        }
      }
      silenceForReading(){speech.cancel();sound.stopScene();sound.stopFeedback?.();sound.stopButton?.();clearTimeout(this.stopRequestTimer);}
      pauseForReading(){
        this.silenceForReading();clearTimeout(this.autoAdvanceTimer);this.stopHotaru();this.stopAnim();this.isDown=false;this.pointerId=null;this.drawing=[];this.renderDrawing();this.saveDraft();
      }
      async setWord(w, draft = null, keepSequence = false) {
        this.clearStrokeAccepted();
        if (!w || !w.trim() || this.finishing || this.transitioning) return;
        this.repeat?.reset();clearTimeout(this.autoAdvanceTimer);clearTimeout(this.stopRequestTimer);
        const wordToken=this.wordLoadToken=(this.wordLoadToken||0)+1;
        this.wordDataReady=false;this.loading=true;this.loadGeneration=(this.loadGeneration||0)+1;this.journey?.setDataLoading(true);
        this.preparingWord=true;this.awaitingArrival=!draft;this.stopHotaru();this.stopAnim();sound.stopScene();
        this.journey?.beginReset();this.journey?.clearFinale();
        if(this.journey?.welcome)this.journey.welcome.hidden=true;
        document.querySelector('body')?.classList.remove('no-task');
        this.welcomeVoicePending=false;speech.cancel();speech.unlock();
        if(draft?.sequence?.length){this.lessonSequence=[...draft.sequence];this.lessonIndex=draft.sequenceIndex||0;}
        else if(!keepSequence){this.lessonSequence=[];this.lessonIndex=0;}
        this.reading?.player.stop();
        this.word = globalThis.MonjiText?MonjiText.normalize(w.trim()):w.trim().normalize('NFC');
        this.reading?.sync();
        document.getElementById('btnTools').disabled=false;
        this.chars = (globalThis.MonjiText?.split||Array.from)(this.word);
        const matchingDraft = draft?.word === this.word;this.awaitingArrival=!matchingDraft;
        this.trainHasLeft=!!(matchingDraft&&draft.trainHasLeft);
        this.stationCounted=!!(matchingDraft&&draft.stationCounted);this.stationScene=matchingDraft?draft.stationScene:null;
        this.sessions = matchingDraft && Array.isArray(draft.items) ? draft.items : [];
        this.practiceId = matchingDraft && typeof draft.practiceId === 'string' ? draft.practiceId : null;
        this.practiceStartedAt = matchingDraft && draft.practiceStartedAt ? draft.practiceStartedAt : null;
        if (matchingDraft && !this.practiceStartedAt)
          this.practiceStartedAt = this.sessions.map(item => item?.date).filter(Boolean).sort()[0] || null;
        this.ensurePractice();
        this.practiceAssociation = matchingDraft && this.archive.associateDraft
          ? this.archive.associateDraft(this.word,this.sessions,this.practiceId,this.practiceStartedAt).catch(() => this.showToast('まえに かいた もじは、ひとつずつ みられるよ'))
          : Promise.resolve();
        this.cIdx = draft ? Math.max(0, Math.min(this.chars.length - 1, draft.index || 0)) : 0;
        this.loadedIndex = null;
        this.renderPills();
        const practice=this.practiceId;
        this.strokes=[];this.userStrokes=[];this.drawing=[];this.render();
        this.practiceTemplates=matchingDraft&&draft.templates?JSON.parse(JSON.stringify(draft.templates)):{};
        const templateMap=this.practiceTemplates;
        this.practiceLoader={load:ch=>this.loadPracticeTemplate(ch,templateMap)};
        const preload=Promise.all([...new Set(this.chars)].map(async ch=>{try{return await this.loadPracticeTemplate(ch,templateMap);}catch(error){error.character=ch;throw error;}}));preload.catch(()=>{});
        const known=new Set([...(this.knownChars||[]),...Object.keys(this.history||{}).filter(ch=>this.history[ch]?.count>0)]);
        try {for(const record of await (this.archive.list?.()||Promise.resolve([])))if(record.char)known.add(record.char);}catch{}
        if(practice!==this.practiceId)return;
        this.knownChars=known;
        this.trainTheme=matchingDraft&&draft.trainTheme?draft.trainTheme:globalThis.MonjiTrainColor(this.chars,known);
        this.journey?.setTheme(this.trainTheme,this.chars,this.templateStore?.models||[]);
        if(!matchingDraft)this.journey?.prepareArrival();
        try {
          await Promise.all([preload,globalThis.MonjiImages?.ready()]);
          if(wordToken!==this.wordLoadToken)return;
          await this.loadChar();
          if(this.loadedIndex===null)throw new Error('おてほんを ひらけなかったよ');
          await this.journey?.ready;
          if(wordToken!==this.wordLoadToken)return;
          this.wordDataReady=true;this.journey?.setDataLoading(false);
          if(!matchingDraft)this.lessonLibrary?.recordPractice(this.word);
          if(matchingDraft && draft.finished)this.showPracticeEnd();
          else if(!matchingDraft && practice===this.practiceId && this.loadedIndex===0) await this.resumeArrival();
          else if(matchingDraft || this.loadedIndex===null){this.awaitingArrival=false;this.journey?.revealPrepared();}
        } catch(error){
          if(wordToken!==this.wordLoadToken)return;
          this.loading=false;this.loadedIndex=null;this.wordDataReady=false;
          this.journey?.setDataError(error.assetURL?'がぞうを よみこめなかったよ。もういちど ためしてね。':error.character?`「${error.character}」の おてほんが ないよ。せっていで おとなのひとに とうろくしてもらってね。`:'もじの データを よみこめなかったよ。もういちど ためしてね。',()=>this.setWord(this.word,null,true));
        } finally {
          if(practice===this.practiceId){this.preparingWord=false;this.updateOrientation();this.reading?.onCharacter();}
        }

      }

      async runTrainScene(kind) {
        if(!this.orientationReady() || !this.journey?.canBookend() || this.transitioning || document.hidden || document.querySelector('.modal-overlay.open'))return false;
        if(kind==='departure' && this.cIdx!==this.chars.length-1) {
          await this.travelTo(this.chars.length-1);
          if(this.cIdx!==this.chars.length-1 || document.hidden || document.querySelector('.modal-overlay.open'))return false;
        }
        this.transitioning=true;this.stopHotaru();this.stopAnim();
        this.journey.viewport.classList.add('moving');
        const practice=this.practiceId;
        this.coachSay(kind==='arrival'?'ほたるこちゃんの でんしゃが くるよ！':'ぜんぶ かけました！ しゅっぱつ、しんこう〜',kind==='arrival'?'arrival':'praise');
        try {
          const played=await this.journey.bookend(kind,duration=>{const stopRail=sound.train(duration,0,kind);if(kind==='arrival')sound.approach();return()=>{stopRail();sound.stopChime?.();};});
          if(played && kind==='arrival' && practice===this.practiceId && this.orientationReady() && !document.hidden && !document.getElementById('manualViewer') && !document.querySelector('.modal-overlay.open'))sound.door(true);
          if(!played && kind==='arrival')this.awaitingArrival=true;
          if(played && kind==='departure')this.showPracticeEnd();
          return played;
        }
        finally {
          this.transitioning=false;this.journey.viewport.classList.remove('moving');
          if(practice===this.practiceId && kind==='arrival' && !this.awaitingArrival) {
            this.coachSay('とまったよ。かたちを おもいうかべて、かいてみよう');this.reading?.onCharacter();
            if(this.inputEnabled() && this.hotaru.enabled)this.startHotaru();
          }
        }
      }

      renderPills() {
        const container = document.getElementById('wordPills');
        const vertical=this.display.direction==='vertical',rail=document.getElementById('verticalProgress'),home=document.querySelector('.word-overview');
        document.body?.classList.toggle('vertical-progress',vertical&&this.chars.length>0);
        if(rail&&home){const parent=vertical?rail:home;if(container.parentNode!==parent)parent.append(container);rail.hidden=!vertical||!this.chars.length;}

        if(!this.chars.length){container.replaceChildren();document.getElementById('wordProgress').textContent='';return;}
        const key = this.practiceId + ':' + this.word;
        const reuse = container.dataset.practice === key && container.children.length === this.chars.length;
        if (!reuse) { container.replaceChildren(); container.dataset.practice = key; }
        container.style.setProperty('--word-count',String(this.chars.length));
        let completed = 0;
        this.chars.forEach((ch,index) => {
          let item = this.sessions?.[index];
          if (this.loadedIndex === index && !this.loading && this.strokes.length)
            item = { ...item, complete: this.sIdx >= this.strokes.length, strokes: MonjiCore.pack(this.userStrokes,this.W,this.H), skipped: this.skipped };
          const done = !!item?.complete; if (done) completed++;
          const button = reuse ? container.children[index] : document.createElement('button'); button.type='button';
          button.className = `word-pill word-slot ${index === this.cIdx ? 'active' : ''} ${done ? 'completed' : ''}`;
          button.setAttribute('aria-label',`${index+1}もじめ、${done?'かきおわり'+(item.skipped?.some(Boolean)?'、おてつだいあり':''):index===this.cIdx?'いま かく ます':'まだ かいていない ます'}`);
          button.setAttribute('aria-current',index === this.cIdx ? 'step' : 'false');
          const thumb = reuse ? button.querySelector('canvas') : document.createElement('canvas');
          if (!reuse) {
            thumb.width=thumb.height=96;thumb.className='word-thumb';thumb.setAttribute('aria-hidden','true');
            const number=document.createElement('span');number.className='slot-number';number.textContent=String(index+1);
            button.append(thumb,number);container.append(button);
          }
          const signature = done ? String(item.id || 'draft-'+(item.strokes||[]).length)+'|'+(item.skipped||[]).join(',') : 'empty';
          if (thumb.dataset.signature !== signature) {
            if (done) MonjiWords.paintRecord(thumb,{...item,strokes:(item.strokes||[]).map((line,i)=>item.skipped?.[i]?[]:line)});
            else if (reuse) MonjiWords.paintRecord(thumb,null);
            thumb.dataset.signature=signature;
          }
          button.onclick=()=>{if(this.display.mode==='fixed'&&index!==this.cIdx)return;this.travelTo(index);};
          button.disabled=this.practiceEnded()||(this.display.mode==='fixed'&&index!==this.cIdx);
        });
        document.getElementById('wordProgress').textContent=`いま ${this.cIdx+1}/${this.chars.length}　かけた ${completed}/${this.chars.length}`;
        this.updatePracticeTools();this.reading?.sync();
      }

      templateLines(paths) {
        return paths.map(d=>samplePath(d,460,460).map(p=>[Math.max(0,Math.min(109,(p.x/460-.12)/.76*109)),Math.max(0,Math.min(109,(p.y/460-.12)/.76*109))]));
      }

      loadPracticeTemplate(ch,templates=this.practiceTemplates||(this.practiceTemplates={})) {
        const saved=templates[ch];
        if(saved)return Promise.resolve(saved.paths.slice());
        const use=chosen=>{if(chosen){templates[ch]=JSON.parse(JSON.stringify(chosen));return chosen.paths.slice();}if(globalThis.MonjiPrivateFont?.isPrivate(ch))throw new Error('自作文字のお手本がありません。お手本ファイルを取り込んでください。');return loader.load(ch);};
        if(this.templateStore)return this.templateStore.resolve(ch).then(use);
        if(globalThis.MonjiNameStrokes?.[ch])return Promise.resolve(use(globalThis.MonjiNameStrokes[ch]));
        return loader.load(ch);
      }

      async loadChar() {
        this.clearStrokeAccepted();
        if(!this.chars.length)return;
        if (this.finishing || (this.transitioning && !this.travelLoading)) return;
        this.rememberCurrent();
        const generation = ++this.loadGeneration, index = this.cIdx, ch = this.chars[index];
        this.loading = true; this.isDown = false; this.pointerId = null;
        this.hanamaru.classList.remove('show');
        this.stopAnim(); this.stopHotaru(); this.strokes = []; this.drawing = []; this.userStrokes = [];
        this.setNotice('おてほんを じゅんびしているよ…'); this.renderPills(); this.render();
        try {
          const strokes = await this.loadPracticeTemplate(ch);
          if (generation !== this.loadGeneration) return;
          this.installChar(index, strokes);
        } catch (error) {
          if (generation !== this.loadGeneration) return;
          this.loading = false; this.loadedIndex = null;
          document.getElementById('curStroke').textContent = '—'; document.getElementById('totalStroke').textContent = '—';
          this.setNotice(`「${ch}」の おてほんを ひらけなかったよ。おとなのひとに おしえてね。`, true);
        }
      }

      coachSay(message, pose = 'guide') {
        const coach = document.getElementById('hotarukoCoach');
        if (coach) coach.dataset.pose = pose;
        document.getElementById('coachMessage').textContent = message;
        this.fitCoachMessage();
      }
      fitCoachMessage(){
        const message=document.getElementById('coachMessage'),copy=message?.parentNode;
        if(!message||!copy||!window.getComputedStyle||!copy.clientHeight||!message.clientWidth)return;
        message.style.fontSize='';
        const preferred=parseFloat(window.getComputedStyle(message).fontSize);
        if(!Number.isFinite(preferred))return;
        // Restore the responsive preferred size for every message, then fit all lines.
        for(let size=preferred;copy.scrollHeight>copy.clientHeight&&size>12;){
          size=Math.max(12,size-1);message.style.fontSize=size+'px';
        }
      }

      installChar(index, strokes) {
        this.coachSay('かたちを おもいうかべて、かいてみよう');
        this.cIdx = index;
        this.hanamaru.classList.remove('show');
        this.renderPills();
          this.strokes = strokes; this.loading = false; this.loadedIndex = index;
          if(this.sessions[index]?.repeatOnly&&!this.repeat?.enabled)this.sessions[index]={};
          const previous = this.sessions[index] || {};
          this.sIdx = Math.min(strokes.length, previous.strokeIndex || 0);
          this.userStrokes = MonjiCore.unpack(previous.strokes || [], this.W, this.H);
          this.skipped = [...(previous.skipped || [])];
          this.attemptStart = performance.now();
          let maxTime = 0;
          for (const line of this.userStrokes) for (const p of line) if ((p.t || 0) > maxTime) maxTime = p.t || 0;
          this.timeOffset = maxTime;
          document.getElementById('curStroke').textContent = Math.min(strokes.length, this.sIdx + 1);
          document.getElementById('totalStroke').textContent = strokes.length;
          this.setNotice(''); this.render(); this.saveDraft();this.reading?.onCharacter();
          this.journey?.refresh(this.chars, index, this.sessions, this.practiceLoader||loader, sampleCharacterPath);
          if (this.sIdx >= strokes.length) {
            this.hanamaru.classList.remove('show');
            if (!previous.archived) this.finishChar();
          } else if (this.hotaru.enabled && !document.querySelector('.modal-overlay.open')) this.startHotaru();
      }

      selectFixed(index, event) {
        if(index!==this.cIdx)return;
        if(this.inputMethod==='pen'&&event?.pointerType==='touch'){event.preventDefault?.();return;}
        if(this.isDown&&event?.pointerType==='pen'&&this.activePointerType==='touch')this.cancelStroke?.();
        if (this.practiceEnded() || this.display.mode !== 'fixed' || !Number.isInteger(index) || index < 0 || index >= this.chars.length ||
            this.loading || this.finishing || this.transitioning || this.isDown) return;
        if (event && ((event.pointerType === 'mouse' && event.button !== 0) || this.pointerId != null)) return;
        if (event) this.beginPointer(event);
      }

      sampleStroke(d,w,h){return sampleCharacterPath(d,w,h,this.chars[this.cIdx],this.strokes,this.display.direction);}

      render() {
        this.updatePracticeTools();this.reading?.positionSpeaker();this.repeat?.position();
        // 描画エンジンを分離し、必要なレイヤーだけを更新できるように最適化
        this.renderTemplate();
        this.renderCompleted();
        this.renderDrawing();
      }

      renderTemplate() {
        this.applyModelOpacity(this.hotaru.currentOpacity);
        const ctx = this.tplCtx;
        ctx.clearRect(0, 0, this.W, this.H);
        if (!this.strokes || this.strokes.length === 0) return;

        ctx.save(); ctx.scale(this.W / 460, this.H / 460);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        this.strokes.forEach((d, i) => {
          const pts = this.sampleStroke(d, 460, 460);
          if (pts.length === 0) return;

          if (i >= this.sIdx) {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);

            if (i === this.sIdx) {
              // 完成後でない場合のみ半透明や点滅を適用
              if (this.sIdx < this.strokes.length) {
                ctx.globalAlpha = 1;
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)'; ctx.lineWidth = 18; ctx.stroke();
                ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
              
                // 空間認知・方向ガイド（始点バッジ ＋ 運筆方向の矢印表示）
                if (this.showGuide && pts.length > 0) {
                  const sp = pts[0];
                  ctx.beginPath(); ctx.arc(sp.x, sp.y, 14, 0, Math.PI*2); ctx.fillStyle = 'rgba(239,68,68,0.25)'; ctx.fill();
                  ctx.beginPath(); ctx.arc(sp.x, sp.y, 8, 0, Math.PI*2); ctx.fillStyle = '#dc2626'; ctx.fill();
                  ctx.beginPath(); ctx.arc(sp.x - 18, sp.y - 18, 12, 0, Math.PI*2); ctx.fillStyle = '#2563eb'; ctx.fill();
                  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                  ctx.fillText(i + 1, sp.x - 18, sp.y - 18);
                  
                  // 運筆方向の矢印を2箇所程度に描画
                  this.drawDirectionArrows(ctx, pts);
                }
              }
            } else {
              ctx.globalAlpha = 1;
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'; ctx.lineWidth = 14; ctx.stroke();
            }
            ctx.globalAlpha = 1.0;
          }
        });
        ctx.restore();
      }

      renderCompleted() {
        const ctx = this.inkCtx;
        ctx.clearRect(0,0,this.W,this.H);
        ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 14 * this.W / 460;
        this.userStrokes.forEach((points,i) => {
          if (i >= this.sIdx || !points.length) return;
          ctx.strokeStyle = this.skipped?.[i] ? '#94a3b8' : '#1e293b';
          ctx.beginPath(); ctx.moveTo(points[0].x,points[0].y);
          for (let j=1;j<points.length;j++) ctx.lineTo(points[j].x,points[j].y);
          ctx.stroke();
        });
      }

      cancelDrawingFrame() {
        if (this.drawingFrame != null) cancelAnimationFrame(this.drawingFrame);
        this.drawingFrame = null;
      }

      renderDrawing() {
        this.cancelDrawingFrame();
        this.drwCtx.clearRect(0,0,this.W,this.H);
        this.paintedPoints = 0; this.paintDrawingIncrement();
      }

      queueDrawing() {
        if (this.drawingFrame != null) return;
        this.drawingFrame = requestAnimationFrame(() => {
          this.drawingFrame = null;
          if (this.isDown) this.paintDrawingIncrement();
        });
      }

      paintDrawingIncrement() {
        const points = this.drawing, count = points.length;
        const painted = this.paintedPoints || 0;
        if (count <= painted) return;
        const ctx = this.drwCtx, width = 14 * this.W / 460;
        ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = '#1e293b';
        if (count === 1) {
          ctx.beginPath(); ctx.arc(points[0].x,points[0].y,width/2,0,Math.PI*2);
          ctx.fillStyle = '#1e293b'; ctx.fill();
        } else {
          const start = Math.max(0,painted-1);
          ctx.beginPath(); ctx.moveTo(points[start].x,points[start].y);
          for(let i=start+1;i<count;i++)ctx.lineTo(points[i].x,points[i].y);
          ctx.stroke();
        }
        this.paintedPoints = count;
      }

      // 運筆方向の矢印を描画するヘルパー
      drawDirectionArrows(ctx, pts) {
        if (!pts || pts.length < 5) return;
        const arrowIndices = [Math.floor(pts.length * 0.35), Math.floor(pts.length * 0.7)];
        arrowIndices.forEach(idx => {
          if (idx > 0 && idx < pts.length) {
            const p1 = pts[idx - 1];
            const p2 = pts[idx];
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            const size = 9;

            ctx.save();
            ctx.translate(p2.x, p2.y);
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-size, -size * 0.6);
            ctx.lineTo(-size * 0.5, 0);
            ctx.lineTo(-size, size * 0.6);
            ctx.closePath();
            ctx.fillStyle = '#0284c7';
            ctx.fill();
            ctx.restore();
          }
        });
      }

      getPos(e, bounds) {
        const r = bounds || this.drwCanvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) * this.W / r.width, y: (e.clientY - r.top) * this.H / r.height };
      }

      bindEvents() {
        const useTouch=!!globalThis.MonjiTouchInput?.isIPad();this.touchInputMode=useTouch;
        const blockRestingHand=event=>{if(this.inputMethod==='pen'&&event.target?.closest?.('main')&&!event.target?.closest?.('button,input,select,textarea,a'))event.preventDefault();};
        if(!useTouch)for(const type of ['touchstart','touchmove'])document.addEventListener(type,blockRestingHand,{capture:true,passive:false});
        const c = this.drwCanvas;
        const addPoint = (event,bounds) => {
          if(!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY))return;
          const stamp=Number.isFinite(event.timeStamp)?event.timeStamp:null;
          if(stamp!==null&&this.lastSampleTime!==null&&stamp<this.lastSampleTime)return;
          if(stamp!==null)this.lastSampleTime=stamp;
          const point=this.getPos(event,bounds);point.t=this.timeOffset+performance.now()-this.attemptStart;
          const previous=this.drawing.at(-1);if(!previous||MonjiCore.distance(previous,point)>.2)this.drawing.push(point);
        };
        const cancelStroke=()=>{
          const id=this.pointerId;
          clearTimeout(this.stopRequestTimer);this.cancelDrawingFrame();this.isDown=false;this.pointerId=null;this.activePointerType=null;this.drawing=[];this.renderDrawing();
          try{if(!useTouch&&id!=null)c.releasePointerCapture(id);}catch{}
        };
        this.cancelStroke=cancelStroke;
        const finishPointer=(event,includeEnd=true)=>{
          if(!this.isDown||event.pointerId!==this.pointerId)return;
          event.preventDefault?.();if(includeEnd)addPoint(event);
          this.cancelDrawingFrame();this.paintDrawingIncrement();
          const id=this.pointerId;if(this.activePointerType==='pen')this.lastPenAt=performance.now();
          this.isDown=false;this.pointerId=null;this.activePointerType=null;clearTimeout(this.stopRequestTimer);
          try{if(!useTouch)c.releasePointerCapture(id);}catch{}
          this.checkStroke();
        };
        this.beginPointer=event=>{
          if(this.inputMethod==='pen'&&event.pointerType==='touch'){event.preventDefault?.();return;}
          if(!this.inputEnabled()||(event.pointerType==='mouse'&&event.button!==0))return;
          // A resting finger must not own the stroke once the Pencil touches down.
          if(this.pointerId!=null){if(event.pointerType==='pen'&&this.activePointerType==='touch')cancelStroke();else return;}
          if(event.pointerType==='touch'&&performance.now()-(this.lastPenAt??-Infinity)<350)return;
          this.reading?.player.stop();this.fadeStrokeAccepted();
          event.preventDefault();sound.init();this.pointerId=event.pointerId;this.activePointerType=event.pointerType||'touch';this.isDown=true;this.drawing=[];
          this.lastSampleTime=null;this.penHadContact=event.pointerType==='pen'&&(event.buttons===1||event.pressure>0);
          this.speedPoints=[];this.armStopRequest();try{if(!useTouch)c.setPointerCapture(event.pointerId);}catch{}
          addPoint(event);this.renderDrawing();
        };
        const movePointer=event=>{
          if(!this.isDown||event.pointerId!==this.pointerId)return;
          event.preventDefault();
          let samples=[];try{samples=Array.from(event.getCoalescedEvents?.()||[]);}catch{}
          samples=samples.filter(sample=>!Number.isFinite(event.timeStamp)||!Number.isFinite(sample.timeStamp)||sample.timeStamp<=event.timeStamp).sort((a,b)=>(a.timeStamp||0)-(b.timeStamp||0));
          const hover=!useTouch&&this.activePointerType==='pen'&&event.buttons===0&&event.pressure===0;
          const batchContact=samples.some(sample=>sample.buttons===1||sample.pressure>0);
          if(hover&&!batchContact&&this.penHadContact){finishPointer(event,false);return;}
          if(this.activePointerType==='pen'&&(event.buttons===1||event.pressure>0||batchContact))this.penHadContact=true;
          const bounds=c.getBoundingClientRect();for(const sample of samples)addPoint(sample,bounds);
          // Some engines return only earlier samples: always retain the dispatched endpoint.
          if(!hover)addPoint(event,bounds);this.observeMovement(this.drawing.at(-1));this.queueDrawing();
        };
        if(useTouch){
          this.touchInputCleanup=globalThis.MonjiTouchInput.bind(document,c,{begin:this.beginPointer,move:movePointer,finish:finishPointer,cancel:cancelStroke,active:()=>this.pointerId});
        }else{
        c.addEventListener('pointerdown',this.beginPointer);
        document.addEventListener('pointermove',movePointer,{capture:true,passive:false});
        document.addEventListener('pointerup',event=>finishPointer(event),{capture:true,passive:false});
        document.addEventListener('pointercancel',event=>{if(event.pointerId===this.pointerId)cancelStroke();},true);
        // Capture loss alone is not a cancelled stroke. Document listeners still own its pen-up.
        c.addEventListener('lostpointercapture',()=>{});
        }

        const onClk = (id, fn) => {
          const el = document.getElementById(id);
          if (el) el.onclick = fn;
        };

        onClk('btnDemo', () => this.playDemo());
        onClk('btnGrid', (e) => {
          this.showGrid = !this.showGrid;
          const gl = document.getElementById('gridLayer');
          if (gl) gl.style.display = this.showGrid ? 'block' : 'none';
          e.currentTarget.classList.toggle('active', this.showGrid);
        });
        onClk('btnGuide', (e) => {
          this.showGuide = !this.showGuide;
          if(!this.showGuide&&document.getElementById('coachMessage')?.textContent==='はじめの しるしから かいてみよう'){this.coachSay('かたちを おもいうかべて、かいてみよう','guide');this.toast?.classList.remove('show');}
          e.currentTarget.classList.toggle('active', this.showGuide);
          this.render();
        });
        onClk('badgeStrict', () => {
          const lvls = ['relaxed', 'easy', 'normal', 'strict'];
          this.setStrict(lvls[(lvls.indexOf(this.level) + 1) % lvls.length]);
        });

        const mSel = document.getElementById('modalSelect');
        const mSet = document.getElementById('modalSettings');
        const mRec = document.getElementById('modalRecord');

        // 学習記録モーダル
        onClk('btnOpenRecord', () => {
          this.renderRecordModal(this.currentRecordTab || 'hiragana');
          if (mRec) mRec.classList.add('open');
        });
        onClk('btnCloseRecord', () => { if (mRec) mRec.classList.remove('open'); });

        // お題選択モーダル
        onClk('btnOpenSelect', () => {
          this.lessonLibrary?.clearEditor();this.lessonLibrary?.say('');
          const extras=document.getElementById('selectionExtras');if(extras)extras.open=!(window.innerWidth<=700&&window.innerHeight>window.innerWidth);
          this.selectCategoryTab(this.currentCategoryTab || 'hiragana');
          if (mSel) mSel.classList.add('open');
          const body=mSel?.querySelector('.modal-body');if(body)body.scrollTop=0;
        });
        onClk('btnWelcomeSelect',()=>document.getElementById('btnOpenSelect').click());
        onClk('btnCloseSelect', () => { if (mSel) mSel.classList.remove('open'); });
        onClk('btnSettings', () => { if (mSet) mSet.classList.add('open');this.refreshRecoveryButtons(); });
        onClk('btnCloseSettings', () => { if (mSet) mSet.classList.remove('open'); });

        document.querySelectorAll('#tabBar .tab-btn').forEach(btn => {
          btn.onclick = () => {
            this.selectCategoryTab(btn.dataset.tab);
          };
        });

        document.querySelectorAll('.set-strict').forEach(btn => {
          btn.onclick = () => this.setStrict(btn.dataset.level);
        });

        const sldTol = document.getElementById('sldTol');
        if (sldTol) {
          sldTol.oninput = (e) => {
            const v = parseInt(e.target.value, 10);
            this.params[this.level].dev = v;
            const lbl = document.getElementById('lblTol');
            if (lbl) lbl.textContent = `${v}px`;
          };
        }

        const sldFill = document.getElementById('sldFill');
        if (sldFill) {
          sldFill.oninput = (e) => {
            const v = parseFloat(e.target.value) / 10;
            this.params[this.level].maxRatio = v;
            const lbl = document.getElementById('lblFill');
            if (lbl) lbl.textContent = `${v}倍まで`;
          };
        }

        const sldOpac = document.getElementById('sldOpac');
        if (sldOpac) {
          sldOpac.oninput = (e) => {
            const v = parseInt(e.target.value, 10);
            this.baseOpacity = v / 100;
            const lbl = document.getElementById('lblOpac');
            if (lbl) lbl.textContent = `${v}%`;
            if (!this.hotaru.enabled) {
              this.hotaru.currentOpacity = this.baseOpacity;
              this.render();
            }
          };
        }

        const chkHotaru = document.getElementById('chkHotaru');
        if (chkHotaru) {
          chkHotaru.onchange = (e) => {
            this.hotaru.enabled = e.target.checked;
            if (this.hotaru.enabled) {
              this.startHotaru();
            } else {
              this.stopHotaru();
            }
          };
        }

        const sldHotaruVis = document.getElementById('sldHotaruVis');
        if (sldHotaruVis) {
          sldHotaruVis.oninput = (e) => {
            const v = parseFloat(e.target.value) / 10;
            this.hotaru.visibleSec = v;
            const lbl = document.getElementById('lblHotaruVis');
            if (lbl) lbl.textContent = `${v.toFixed(1)}秒`;
          };
        }

        const sldHotaruHid = document.getElementById('sldHotaruHid');
        if (sldHotaruHid) {
          sldHotaruHid.oninput = (e) => {
            const v = parseFloat(e.target.value) / 10;
            this.hotaru.hiddenSec = v;
            const lbl = document.getElementById('lblHotaruHid');
            if (lbl) lbl.textContent = `${v.toFixed(1)}秒`;
          };
        }
      }



      restoreSettings(saved) {
        this.archive = window.monjiArchive;
        globalThis.MonjiAudioBalance?.configure(saved.audioBalance||{});
        this.display = { mode: saved.display?.mode === 'fixed' ? 'fixed' : 'flow', direction: saved.display?.direction === 'vertical' ? 'vertical' : 'horizontal',
          train: saved.display?.train !== false, reduced: saved.display?.reduced === true,
          size: ['small','medium','large'].includes(saved.display?.size)?saved.display.size:'large',
          auto: saved.display?.auto !== false };
        document.getElementById('journey-direction').value = this.display.direction;
        document.getElementById('journey-mode').value = this.display.mode;
        document.getElementById('journey-size').value = this.display.size;
        document.getElementById('journey-size').disabled = this.display.mode==='fixed';
        for (const key of ['train','reduced','auto']) document.getElementById('journey-' + key).checked = this.display[key];
        this.sessions = [];
        this.unsavedRecords = {};
        this.requests = { speed: saved.requests?.speed !== false, pause: saved.requests?.pause !== false,
          voice: saved.requests?.voice !== false, speedLimit: Math.max(0.5, Math.min(4, saved.requests?.speedLimit || 1.8)),
          pauseMs: Math.max(1500, Math.min(10000, saved.requests?.pauseMs || 2500)) };
        this.inputMethod=saved.inputMethod==='pen'?'pen':'auto';
        document.getElementById('practice-input-method').value=this.inputMethod;document.querySelector('body')?.classList.toggle('pen-input-mode',this.inputMethod==='pen');
        this.loading = true;
        this.loadGeneration = 0;
        this.loadedIndex = null;
        this.baseOpacity = Math.max(0.1, Math.min(1, saved.baseOpacity || 1));
        this.hotaru.enabled = saved.hotaru?.enabled !== false;
        this.hotaru.visibleSec = Math.max(0.5, Math.min(10, saved.hotaru?.visibleSec ?? 1.5));
        this.hotaru.hiddenSec = Math.max(0.5, Math.min(10, saved.hotaru?.hiddenSec ?? 3));
        this.hotaru.once = saved.hotaru?.once === true;
        this.hotaru.currentOpacity = this.baseOpacity;
        this.showGuide = saved.showGuide !== false;
        this.showGrid = saved.showGrid !== false;
        sound.on = true; speech.enabled = true;
        if (['relaxed','easy','normal','strict'].includes(saved.level)) this.level = saved.level;
        if (saved.params) for (const level of ['easy','normal','strict']) {
          const p = saved.params[level];
          if (p && Number.isFinite(p.dev) && Number.isFinite(p.maxRatio)) {
            this.params[level].dev = Math.max(14, Math.min(46, p.dev));
            this.params[level].maxRatio = Math.max(1.2, Math.min(2.5, p.maxRatio));
          }
        }
        document.getElementById('chkHotaru').checked = this.hotaru.enabled;
        document.getElementById('chkOnce').checked = this.hotaru.once;
        document.getElementById('sldHotaruVis').value = this.hotaru.visibleSec * 10;
        document.getElementById('sldHotaruHid').value = this.hotaru.hiddenSec * 10;
        document.getElementById('lblHotaruVis').textContent = this.hotaru.visibleSec.toFixed(1) + '秒';
        document.getElementById('lblHotaruHid').textContent = this.hotaru.hiddenSec.toFixed(1) + '秒';
        document.getElementById('sldOpac').value = this.baseOpacity * 100;
        document.getElementById('lblOpac').textContent = Math.round(this.baseOpacity * 100) + '%';
        document.getElementById('gridLayer').style.display = this.showGrid ? 'block' : 'none';
        document.getElementById('btnGrid').classList.toggle('active', this.showGrid);
        document.getElementById('btnGuide').classList.toggle('active', this.showGuide);
        for (const key of ['speed','pause','voice']) document.getElementById('request-' + key).checked = this.requests[key];
        document.getElementById('request-wait').value = this.requests.pauseMs / 1000;
        document.getElementById('request-speed-limit').value = this.requests.speedLimit;
        this.setStrict(this.level);
      }

      bindSettingsSliders(){
        for(const slider of document.querySelectorAll('#modalSettings input[type="range"]')){
          let pointer=null;
          const move=event=>{
            if(event.pointerId!==pointer||slider.disabled)return;event.preventDefault();
            const bounds=slider.getBoundingClientRect(),inset=Math.min(20,bounds.width/2),min=Number(slider.getAttribute('min')??0),max=Number(slider.getAttribute('max')??100),step=Number(slider.getAttribute('step')||1);
            const ratio=Math.max(0,Math.min(1,(event.clientX-bounds.left-inset)/Math.max(1,bounds.width-2*inset)));
            const value=Math.min(max,Math.max(min,min+Math.round(ratio*(max-min)/step)*step));slider.value=String(Number(value.toFixed(6)));slider.oninput?.({target:slider,currentTarget:slider});this.saveSettings();
          };
          slider.addEventListener('pointerdown',event=>{if(slider.disabled||pointer!==null||event.button>0)return;event.preventDefault();pointer=event.pointerId;slider.setPointerCapture?.(pointer);move(event);},{passive:false});
          slider.addEventListener('pointermove',move,{passive:false});
          const end=event=>{if(pointer!==event.pointerId)return;if(event.type==='pointerup')move(event);const id=pointer;pointer=null;try{slider.releasePointerCapture?.(id);}catch{}};
          for(const type of ['pointerup','pointercancel','lostpointercapture'])slider.addEventListener(type,end);
          for(const type of ['contextmenu','selectstart','touchstart'])slider.addEventListener(type,event=>event.preventDefault(),{passive:false});
        }
      }
      saveSettings() {
        const settings = { baseOpacity: this.baseOpacity, level: this.level, params: this.params,
          hotaru: { enabled: this.hotaru.enabled, once: !!this.hotaru.once, visibleSec: this.hotaru.visibleSec, hiddenSec: this.hotaru.hiddenSec },
          showGuide: this.showGuide, showGrid: this.showGrid, sound: sound.on, requests: this.requests, display: this.display,inputMethod:this.inputMethod||'auto',audioBalance:{...globalThis.MonjiAudioBalance?.levels} };
        this.archive.saveState('settings', settings).catch(() => this.storageStatus(false));
      }

      storageStatus(ok) {
        ok = ok && !Object.keys(this.unsavedRecords || {}).length;
        const el = document.getElementById('storageStatus');
        el.textContent = ok ? '' : 'もじを のこせなかったよ。とじずに おとなのひとを よんでね。';
        const details=document.getElementById('storageDetails');
        if(details)details.textContent=ok?'記録はこのブラウザー内に保存しています。環境を変える前に書き出してください。':'未保存の記録があります。画面を閉じる前に、下のボタンで練習中の筆跡を書き出してください。';
        el.classList.toggle('unsaved', !ok);
      }

      ensurePractice() {
        if (!this.practiceId) this.practiceId = globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random();
        if (!this.practiceStartedAt) this.practiceStartedAt = new Date().toISOString();
      }

      rememberCurrent() {
        if (this.loadedIndex === null || this.loading || !this.strokes.length||this.repeat?.enabled||this.sessions[this.loadedIndex]?.repeatOnly&&this.sessions[this.loadedIndex]?.complete) return;
        const old = this.sessions[this.loadedIndex] || {};
        this.sessions[this.loadedIndex] = { ...old, template:this.practiceTemplates?.[this.chars[this.loadedIndex]], strokeIndex: this.sIdx,
          strokes: MonjiCore.pack(this.userStrokes, this.W, this.H),
          skipped: [...(this.skipped || [])], complete: this.sIdx >= this.strokes.length };
        if (this.journey?.chars === this.chars) this.journey.updateSnapshot(this.loadedIndex, this.sessions[this.loadedIndex]);
      }

      saveDraft() {
        if(!this.word)return;
        this.rememberCurrent();
        const draft = { templates:this.practiceTemplates||{}, word: this.word, index: this.cIdx, items: this.repeat?this.repeat.snapshot(this.sessions):this.sessions, practiceId: this.practiceId, practiceStartedAt: this.practiceStartedAt, sequence:this.lessonSequence||[],sequenceIndex:this.lessonIndex||0,trainTheme:this.trainTheme,stationCounted:!!this.stationCounted,stationScene:this.stationScene,trainHasLeft:!!this.trainHasLeft,finished:this.departedPractice===this.practiceId };
        const copy = typeof structuredClone === 'function' ? structuredClone(draft) : JSON.parse(JSON.stringify(draft));
        this.archive.saveState('draft', copy).catch(() => this.storageStatus(false));
      }

      inputEnabled() {
        return !this.repeat?.rolling && !this.practiceEnded() && this.wordDataReady!==false && this.orientationReady() && !this.preparingWord && !this.awaitingArrival && !this.transitioning && !this.loading && !this.finishing && this.strokes.length > 0 && this.sIdx < this.strokes.length &&
          !document.hidden && !document.getElementById('manualViewer') && !document.querySelector('.modal-overlay.open');
      }

      askGently(kind) {
        if(this.reading?.player.cancel||document.querySelector('.reading-modal.open'))return;
        if (!this.inputEnabled() || !this.isDown || performance.now() - (this.lastRequest || -20000) < 15000) return;
        this.lastRequest = performance.now();
        const message = kind === 'speed' ? 'もうすこし、ゆっくり かいてみよう' :
          'かたちを おもいうかべて、つづきを かいてみよう';
        this.coachSay(message, 'request');
        if (this.requests.voice) speech.play(kind);
      }

      armStopRequest() {
        clearTimeout(this.stopRequestTimer);
        if (!this.requests.pause) return;
        this.stopRequestTimer = setTimeout(() => this.askGently('pause'), this.requests.pauseMs);
      }

      observeMovement(point) {
        const previous = this.speedPoints?.at(-1);
        if (!previous || MonjiCore.distance(previous, point) / this.W > 0.006) this.armStopRequest();
        const now = performance.now();
        this.speedPoints = [...(this.speedPoints || []), { ...point, time: now }].filter(p => now - p.time <= 180);
        if (!this.requests.speed || this.speedPoints.length < 4) return;
        const first = this.speedPoints[0], elapsed = (now - first.time) / 1000;
        if (elapsed >= 0.12 && MonjiCore.distance(first, point) / this.W / elapsed > this.requests.speedLimit) this.askGently('speed');
      }

      setNotice(text, retry = false) {
        const box = document.getElementById('loadMessage');
        box.hidden = !text;
        document.getElementById('loadText').textContent = text;
        document.getElementById('btnRetry').hidden = !retry;
      }

      resetAttempt() {
        if (this.loading || this.finishing || this.transitioning) return;
        if(this.departedPractice===this.practiceId)return this.setWord(this.word,null,true);
        clearTimeout(this.autoAdvanceTimer);
        this.isDown = false; this.pointerId = null; this.drawing = [];
        this.sIdx = 0; this.userStrokes = []; this.skipped = [];
        this.sessions[this.cIdx] = {};
        this.hanamaru.classList.remove('show');
        document.getElementById('curStroke').textContent = 1;
        this.renderPills(); this.render(); this.saveDraft();
        if (this.hotaru.enabled) this.startHotaru();
      }

      bindFoundationEvents() {
        document.getElementById('btnRetry').onclick = () => this.loadChar();
        document.getElementById('btnCloseRecord').addEventListener('click', () => { this.replayGeneration++; this.wordAlbum?.cancelReplay(); });
        document.getElementById('btnUndo').onclick = () => {
          if (this.loading || this.finishing || this.transitioning || !this.sIdx) return;
          clearTimeout(this.autoAdvanceTimer);
          this.sIdx--; this.userStrokes.length = this.sIdx; this.skipped.length = this.sIdx; this.drawing = [];
          this.sessions[this.cIdx] = { ...(this.sessions[this.cIdx] || {}), archived: false, id: null, date: null };
          this.hanamaru.classList.remove('show');
          document.getElementById('curStroke').textContent = this.sIdx + 1;
          if (this.hotaru.enabled && !this.hotaruRunning) this.startHotaru();
          this.renderPills(); this.render(); this.saveDraft();
        };
        document.getElementById('btnReset').onclick = () => this.resetAttempt();
        document.getElementById('btnSkip').onclick = () => {
          if (!this.inputEnabled() || this.isDown) return;
          this.userStrokes[this.sIdx] = this.sampleStroke(this.strokes[this.sIdx], this.W, this.H);
          this.skipped[this.sIdx] = true;
          this.sIdx++; this.saveDraft();
          if (this.sIdx >= this.strokes.length) this.finishChar();
          else { document.getElementById('curStroke').textContent = this.sIdx + 1; this.render(); }
        };
        document.getElementById('btnPrev').onclick = () => {
          this.travelTo(this.cIdx - 1);
        };
        document.getElementById('btnNext').onclick = () => {
          if(this.repeat?.enabled)return this.repeat.advance();
          if(!this.display.auto&&this.cIdx===this.chars.length-1)return this.finishPractice();
          this.travelTo(this.cIdx + 1);
        };
        document.getElementById('chkOnce').onchange = e => {
          this.hotaru.once = e.target.checked;
          if (this.hotaru.enabled) this.startHotaru();
          this.saveSettings();
        };
        for (const key of ['speed','pause','voice']) document.getElementById('request-' + key).onchange = e => { this.requests[key] = e.target.checked; this.saveSettings(); };
        document.getElementById('request-wait').onchange = e => { this.requests.pauseMs = Number(e.target.value) * 1000; this.saveSettings(); };
        document.getElementById('request-speed-limit').onchange = e => { this.requests.speedLimit = Number(e.target.value); this.saveSettings(); };
        const inputMethod=document.getElementById('practice-input-method');
        inputMethod.onchange=()=>{this.cancelStroke?.();this.inputMethod=inputMethod.value==='pen'?'pen':'auto';document.querySelector('body')?.classList.toggle('pen-input-mode',this.inputMethod==='pen');this.saveSettings();};
        const settings = document.getElementById('modalSettings');
        settings.addEventListener('input', () => this.saveSettings());
        settings.addEventListener('change', () => this.saveSettings());
        for (const id of ['btnGuide','btnGrid','badgeStrict'])
          document.getElementById(id).addEventListener('click', () => this.saveSettings());
        for (const button of settings.querySelectorAll('.set-strict')) button.addEventListener('click', () => this.saveSettings());
        const suspend = event => {
          clearTimeout(this.autoAdvanceTimer);
          this.travelGeneration = (this.travelGeneration || 0) + 1;
          if (this.journey?.animation){if(this.journey.finale?.classList.contains('finale-departing'))this.journey.animation.cancel();else this.journey.animation.finish();}
          sound.stopScene(!!this.keepDepartureTailOnSelect&&event?.currentTarget?.id==='btnOpenSelect');
          clearTimeout(this.stopRequestTimer);
          this.isDown = false; this.pointerId = null; this.drawing = []; this.renderDrawing();
          this.stopAnim(); this.stopHotaru(); this.saveDraft();
          if(event?.currentTarget?.id!=='btnOpenSelect'||speech.kind!=='welcome')speech.cancel();
        };
        for (const id of ['btnOpenSelect','btnOpenRecord','btnSettings']) document.getElementById(id).addEventListener('click', suspend);
        for (const id of ['btnCloseSelect','btnCloseRecord','btnCloseSettings']) document.getElementById(id).addEventListener('click', () => {
          this.updateOrientation();
        });
        document.addEventListener('visibilitychange', () => {
          if (document.hidden){suspend();speech.cancel();sound.retire();}
          else {sound.init();speech.unlock();if(this.welcomeVoicePending)this.playWelcomeVoice();this.updateOrientation();}
        });
        window.addEventListener('pagehide', () => {suspend();speech.cancel();sound.retire();});
        window.addEventListener('pageshow', () => {if(!document.hidden){sound.init();speech.unlock();}});
        this.bindBackupImport();
        const btnOpenManual=document.getElementById('btnOpenManual');
        if(btnOpenManual)btnOpenManual.onclick=()=>{
          if(document.getElementById('manualViewer'))return;
          suspend();
          const viewer=document.createElement('div');viewer.id='manualViewer';viewer.className='manual-viewer';viewer.setAttribute('role','dialog');viewer.setAttribute('aria-label','操作マニュアル');
          const close=document.createElement('button');close.className='btn';close.textContent='← アプリにもどる';
          const frame=document.createElement('iframe');frame.title='操作マニュアル';frame.src='manual.html?embedded=1';frame.addEventListener('load',()=>{try{globalThis.MonjiButtonAudio?.attach(frame.contentDocument);}catch{}});
          const receive=event=>{if(event.source===frame.contentWindow&&event.data==='monji-close-manual')dismiss();};
          const dismiss=()=>{window.removeEventListener('message',receive);viewer.remove();this.resize();this.render();this.updateOrientation();btnOpenManual.focus?.();};
          close.onclick=dismiss;window.addEventListener('message',receive);viewer.append(close,frame);document.body.append(viewer);close.focus?.();
        };
        document.getElementById('btnExportPending').onclick = () => {
          this.rememberCurrent();
          this.downloadJSON({ format: 'monjibotaru4-recovery', version: 1, templates:this.practiceTemplates||{},privateModels:(this.templateStore?.privateModels?.()||(this.templateStore?.models||[]).filter(m=>m.custom)),notices:globalThis.MonjiTemplateNotices||{}, date: new Date().toISOString(), word: this.word, items: this.repeat?this.repeat.snapshot(this.sessions,true):this.sessions, practiceId: this.practiceId, practiceStartedAt: this.practiceStartedAt, unsavedRecords: Object.values(this.unsavedRecords),index:this.cIdx,sequence:this.lessonSequence||[],sequenceIndex:this.lessonIndex||0 }, 'monjibotaru4-recovery.json');
        };
      }


      bindBackupImport(){
        const file=document.getElementById('backupFile'),apply=document.getElementById('btnImportBackup');
        file.onchange=()=>this.readBackupFile(file.files?.[0]);
        apply.onclick=()=>this.restoreSelectedBackup();
        document.getElementById('btnResumeRecovery').onclick=()=>this.resumeRecovery(false);
        document.getElementById('btnPreviousRecovery').onclick=()=>this.resumeRecovery(true);
      }
      async refreshRecoveryButtons(){
        if(!this.archive?.state)return;
        try{
          const [imported,previous]=await Promise.all([this.archive.state('importedRecovery'),this.archive.state('previousRecovery')]);
          document.getElementById('btnResumeRecovery').hidden=!imported?.word;
          document.getElementById('btnPreviousRecovery').hidden=!previous?.word;
        }catch{}
      }
      async readBackupFile(file){
        if(this.backupBusy)return;
        const token=this.backupReadToken=(this.backupReadToken||0)+1,status=document.getElementById('backupStatus'),button=document.getElementById('btnImportBackup');
        this.preparedBackup=null;button.disabled=true;
        if(!file){status.textContent='JSONファイルを選んでください。';return;}
        status.textContent='ファイルを確認しています…';
        try{
          if(file.size>64*1024*1024)throw new Error('ファイルが大きすぎます。64MB以内のファイルを選んでください。');
          let raw;try{raw=JSON.parse(await file.text());}catch{throw new Error('JSONファイルを読み取れません。もんじぼたる４で書き出したファイルを選んでください。');}
          const prepared=MonjiBackup.prepare(raw);if(token!==this.backupReadToken)return;
          this.preparedBackup=prepared;button.disabled=false;
          status.textContent=`作品帳の記録：${prepared.records.length}件。`+(prepared.draft?(prepared.privateModels?.length?`自作文字を含む練習途中：${prepared.draft.index+1}文字目。`:`練習途中：「${prepared.draft.word}」の${prepared.draft.index+1}文字目。`):'')+'既存の記録を残して追加し、同じ記録番号は追加しません。「確認して復元する」を押してください。';
        }catch(error){if(token===this.backupReadToken)status.textContent=error.message;}
      }
      async restoreSelectedBackup(){
        if(!this.preparedBackup||this.backupBusy)return;
        const file=document.getElementById('backupFile'),button=document.getElementById('btnImportBackup'),status=document.getElementById('backupStatus');
        this.backupBusy=true;button.disabled=file.disabled=true;
        try{
          const result=await this.archive.restoreBackup(this.preparedBackup);
          let glyphDisplayError=false;if(this.preparedBackup.privateModels?.length&&this.templateStore){try{await this.templateStore.read();}catch{glyphDisplayError=true;}}
          for(const ch of result.characters||this.preparedBackup.records.map(r=>r.char))this.knownChars?.add(ch);
          status.textContent=`復元しました。追加${result.added}件／重複${result.skipped}件。`+(result.recovery?'「復元した練習を再開」から続けられます。練習条件は現在の設定を使います。':'作品帳で確認できます。');
          if(glyphDisplayError)status.textContent+=' 記録とお手本は復元しましたが、字形の表示を更新できませんでした。アプリを開き直してください。';
          this.preparedBackup=null;await this.refreshRecoveryButtons();
        }catch(error){status.textContent='復元できませんでした。既存の記録は変更していません。'+error.message;button.disabled=false;}
        finally{this.backupBusy=false;file.disabled=false;}
      }
      async resumeRecovery(previous=false){
        if(this.backupBusy||this.transitioning||this.finishing)return;
        const status=document.getElementById('backupStatus');this.backupBusy=true;
        try{
          this.saveDraft();
          const draft=await this.archive.activateRecovery(previous);
          await this.setWord(draft.word,draft,true);
          document.getElementById('modalSettings').classList.remove('open');
          this.updateOrientation();await this.refreshRecoveryButtons();
        }catch(error){status.textContent='再開できませんでした。'+error.message;}
        finally{this.backupBusy=false;}
      }

      bindPracticeTools(){
        const button=document.getElementById('btnTools'),modal=document.getElementById('modalTools'),panel=modal.querySelector('.modal'),handle=document.getElementById('toolsDragHandle');
        const opening=()=>globalThis.MonjiOpening?.active||document.querySelector('body')?.classList.contains('opening-active');
        const close=()=>{modal.classList.remove('open');button.classList.remove('tools-open');button.setAttribute('aria-expanded','false');button.focus?.();};
        const position=(point=null)=>{
          if(!modal.classList.contains('open'))return;
          const vv=window.visualViewport,vx=vv?.offsetLeft||0,vy=vv?.offsetTop||0,vw=vv?.width||window.innerWidth||800,vh=vv?.height||window.innerHeight||600,edge=8;
          modal.style.width=Math.max(80,Math.min(600,vw-24))+'px';
          const anchor=document.querySelector('header .actions')?.getBoundingClientRect(),rect=panel.getBoundingClientRect();
          const size=rect.width||Math.min(600,vw-24)*.595;
          const preferred=point||this.toolsPosition||{x:(anchor?.right||vx+vw)-size,y:(anchor?.bottom||vy+60)+6};
          const x=Math.max(vx+edge,Math.min(preferred.x,vx+vw-size-edge));
          // Leave room for the complete header and allow the tool grid to scroll on short screens.
          const y=Math.max(vy+edge,Math.min(preferred.y,vy+vh-80));
          modal.style.left=x+'px';modal.style.top=y+'px';modal.style.setProperty('--tools-space',Math.max(40,vy+vh-y-edge)+'px');
          if(point||this.toolsPosition)this.toolsPosition={x,y};
        };
        this.positionPracticeTools=position;this.openPracticeTools=()=>{if(opening())return;modal.classList.add('open');button.classList.add('tools-open');button.setAttribute('aria-expanded','true');position();};
        button.onclick=()=>{
          if(modal.classList.contains('open')){close();return;}
          if(!this.word||this.isDown||this.transitioning||opening())return;
          this.openPracticeTools();handle.focus?.();
        };
        for(const id of ['btnDemo','btnUndo','btnReset','btnGrid','btnGuide','btnPrev','btnNext','btnSkip']){
          const tool=document.getElementById(id),action=tool.onclick;
          tool.onclick=event=>{if(tool.disabled||this.repeat?.rolling&&id!=='btnNext'||this.isDown||!this.word||globalThis.MonjiOpening?.active||this.practiceEnded()&&!['btnReset','btnGrid','btnGuide'].includes(id))return;return action?.call(tool,event);};
        }
        // A nonmodal palette does not trap Tab or pause writing, fireflies, or the train.
        modal.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}});
        window.addEventListener('resize',()=>position());
        window.visualViewport?.addEventListener('resize',()=>position());window.visualViewport?.addEventListener('scroll',()=>position());
        if(globalThis.ResizeObserver){this.toolsAnchorObserver=new ResizeObserver(()=>position());const anchor=document.querySelector('header .actions');if(anchor)this.toolsAnchorObserver.observe(anchor);}
        let drag;
        handle.addEventListener('pointerdown',event=>{
          if(event.button>0||drag||this.isDown||opening())return;
          const r=panel.getBoundingClientRect();drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:r.left,top:r.top};
          event.preventDefault();event.stopPropagation();try{handle.setPointerCapture(event.pointerId);}catch{}
        });
        handle.addEventListener('pointermove',event=>{if(drag?.id!==event.pointerId)return;event.preventDefault();position({x:drag.left+event.clientX-drag.x,y:drag.top+event.clientY-drag.y});});
        const release=event=>{if(drag?.id===event.pointerId){drag=null;try{handle.releasePointerCapture(event.pointerId);}catch{}}};
        for(const name of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(name,release);
        handle.addEventListener('keydown',event=>{const move={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[event.key];if(!move)return;event.preventDefault();const r=panel.getBoundingClientRect();position({x:r.left+move[0],y:r.top+move[1]});});
      }
      async applyJourneySettings() {
        if(this.transitioning)return false;
        clearTimeout(this.autoAdvanceTimer);
        this.display.direction=document.getElementById('journey-direction').value;
        this.display.mode=document.getElementById('journey-mode').value;
        this.display.size=document.getElementById('journey-size').value;
        document.getElementById('journey-size').disabled=this.display.mode==='fixed';
        for(const key of ['train','reduced','auto'])this.display[key]=document.getElementById('journey-'+key).checked;
        this.rememberCurrent();sound.stopScene();this.journey.beginReset();this.journey.apply(this.display);this.renderPills();this.resize();this.render();this.saveSettings();
        this.updateOrientation();
        await this.journey.refresh(this.chars,this.cIdx,this.sessions,this.practiceLoader||loader,sampleCharacterPath);
        if(this.departedPractice===this.practiceId)this.showPracticeEnd();
        else if(!this.awaitingArrival)this.journey.revealPrepared();
        this.updateOrientation();if(this.display.auto&&this.sessions[this.cIdx]?.complete)this.scheduleAdvance();return true;
      }
      bindJourneyEvents() {
        for(const id of ['journey-mode','journey-direction','journey-size','journey-train','journey-reduced','journey-auto'])
          document.getElementById(id).addEventListener('change',()=>this.applyJourneySettings());
      }

      practiceEnded(){return !!this.practiceId&&this.departedPractice===this.practiceId;}
      updatePracticeTools(){
        const ended=this.practiceEnded(),lastManual=(!this.display?.auto||this.repeat?.enabled)&&this.chars?.length>0&&this.cIdx===this.chars.length-1;
        for(const id of ['btnDemo','btnUndo','btnReset','btnGrid','btnGuide','btnPrev','btnNext','btnSkip']){
          const button=document.getElementById(id);if(!button)continue;
          button.disabled=ended&&!['btnReset','btnGrid','btnGuide'].includes(id)||!!this.repeat?.enabled&&id==='btnPrev';
          if(id==='btnNext'){
            const label=lastManual?'かきおわり':'つぎの もじ';
            if(button.getAttribute('aria-label')!==label){const icon=document.createElement('span');icon.textContent=lastManual?'✅':'➡️';const text=document.createElement('span');text.textContent=label;button.replaceChildren(icon,text);button.setAttribute('aria-label',label);}
            if(!ended&&lastManual&&!this.repeat?.enabled)button.disabled=!!this.finishing||!this.strokes?.length||this.sIdx<this.strokes.length||!this.chars.every((_,i)=>this.sessions[i]?.complete);
          }
        }
      }
      scheduleAdvance() {
        clearTimeout(this.autoAdvanceTimer);
        if(!this.chars.length||this.practiceEnded()||this.repeat?.enabled)return;
        const allDone=this.chars.every((_,i)=>this.sessions[i]?.complete);
        if(allDone && this.display?.auto && this.departedPractice!==this.practiceId) {
          this.finishPractice();
          return;
        }
        if (!this.display?.auto || this.cIdx >= this.chars.length - 1) return;
        const index = this.cIdx;
        this.autoAdvanceTimer = setTimeout(() => {
          if (this.cIdx === index && !document.hidden && !document.getElementById('manualViewer') && !document.querySelector('.modal-overlay.open')) this.travelTo(index + 1);
        }, 1200);
      }

      async travelTo(index) {
        if (this.repeat?.enabled || this.practiceEnded() || !this.orientationReady() || !Number.isInteger(index) || index < 0 || index >= this.chars.length || index === this.cIdx ||
          this.loading || this.finishing || this.isDown || this.transitioning) return;
        clearTimeout(this.autoAdvanceTimer); clearTimeout(this.stopRequestTimer);
        this.reading?.player.stop();
        this.transitioning = true; this.stopHotaru(); this.stopAnim(); this.rememberCurrent();
        const previous = this.cIdx;
        const token = this.travelGeneration = (this.travelGeneration || 0) + 1;
        this.journey?.viewport.classList.add('moving');
        try {
          // Validate the destination before moving the child's work out of view.
          await this.loadPracticeTemplate(this.chars[index]);
          if (token !== this.travelGeneration || document.hidden || document.querySelector('.modal-overlay.open')) return;
          if (this.journey) await this.journey.move(index - previous,duration=>sound.train(duration));
          if (token !== this.travelGeneration || document.hidden || document.querySelector('.modal-overlay.open')) {
            this.journey?.refresh(this.chars, previous, this.sessions, this.practiceLoader||loader, sampleCharacterPath);
            return;
          }
          this.cIdx = index; this.travelLoading = true;
          await this.loadChar();
        } catch {
          this.showToast('つぎの もじを ひらけなかったよ。おとなのひとに おしえてね。');
          this.journey?.refresh(this.chars, previous, this.sessions, this.practiceLoader||loader, sampleCharacterPath);
        } finally {
          this.travelLoading = false; this.transitioning = false;
          this.journey?.viewport.classList.remove('moving');this.reading?.onCharacter();
          if (this.hotaru.enabled && this.inputEnabled()) this.startHotaru();
        }
      }

      downloadJSON(data, name) {
        const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
        document.body?.append?.(a); a.click(); a.remove?.();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }

      async renderRecordModal() {
        this.wordAlbum?.cancelReplay();
        const generation = this.replayGeneration = (this.replayGeneration || 0) + 1;
        const body = document.querySelector('#modalRecord .modal-body');body.replaceChildren();
        const note = document.createElement('p');note.className='album-loading';note.textContent='さくひんを ひらいているよ…';body.append(note);
        let records;
        try { await this.practiceAssociation; records = await this.archive.list(); }
        catch { note.textContent='さくひんを ひらけなかったよ。おとなのひとと、もういちど ためしてね。'; return; }
        if(generation !== this.replayGeneration)return;
        note.hidden=true;
        const backup=document.createElement('button');backup.className='btn';backup.textContent='保存用のファイルを作る';
        backup.onclick=()=>this.downloadJSON({format:'monjibotaru4-archive',version:1,records,privateModels:(this.templateStore?.privateModels?.()||(this.templateStore?.models||[]).filter(m=>m.custom)),notices:globalThis.MonjiTemplateNotices||{}},'monjibotaru4-handwriting.json');
        const tabs=document.createElement('div');tabs.className='archive-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','さくひんちょうの みかた');
        const words=document.createElement('button'),characters=document.createElement('button');
        words.className=characters.className='btn';words.textContent='ことば・ぶん';characters.textContent='１もじずつ';
        words.id='archiveWordTab';characters.id='archiveCharTab';
        const wordPage=document.createElement('div'),charPage=document.createElement('div');
        wordPage.id='archiveWordPage';charPage.id='archiveCharPage';
        for(const [button,page]of [[words,wordPage],[characters,charPage]]){
          button.setAttribute('role','tab');button.setAttribute('aria-controls',page.id);
          page.setAttribute('role','tabpanel');page.setAttribute('aria-labelledby',button.id);
        }
        tabs.append(words,characters);body.append(tabs,wordPage,charPage);
        const stampVisibility=document.createElement('button');stampVisibility.id='btnToggleArchiveStamps';stampVisibility.className='btn';
        const syncStampVisibility=()=>{document.getElementById('modalRecord').classList.toggle('archive-stamps-hidden',!!this.archiveStampsHidden);stampVisibility.textContent=this.archiveStampsHidden?'スタンプをひょうじ':'スタンプをかくす';stampVisibility.setAttribute('aria-pressed',String(!this.archiveStampsHidden));};
        stampVisibility.onclick=()=>{this.archiveStampsHidden=!this.archiveStampsHidden;syncStampVisibility();};syncStampVisibility();tabs.append(stampVisibility);
        const grownup=document.createElement('details');grownup.className='album-grownup';
        const summary=document.createElement('summary');summary.textContent='大人の方へ';
        const help=document.createElement('p');help.textContent='言葉を選ぶと、その言葉の全履歴を削除できます。「１もじずつ」の「この文字の記録を消す」は、今表示している記録1件だけを削除します。同じ文字の別の日時の記録は残します。「すべての言葉」は作品帳の全記録（以前の文字単位の記録を含む）を削除します。登録済みのお題・お手本・設定は削除しません。「文字を選択して消去」では、チェック後に一覧上部の「消去」を押します。「１もじずつ」のチェックはそのカードの記録だけが対象です。タブを切り替えるとチェックは解除されます。必要な記録は、先に保存用のファイルを作ってください。';
        const remove=document.createElement('button');remove.id='btnDeleteArchiveRecords';remove.className='btn archive-delete';remove.textContent='選択した言葉の記録を消す';remove.disabled=true;
        const removeCharacter=document.createElement('button');removeCharacter.id='btnDeleteArchiveCharacter';removeCharacter.className='btn archive-delete';removeCharacter.textContent='この文字の記録を消す';removeCharacter.disabled=true;
        const removeAll=document.createElement('button');removeAll.id='btnDeleteAllArchiveRecords';removeAll.className='btn archive-delete';removeAll.textContent='すべての言葉の記録を消す';removeAll.disabled=!records.length;
        const targetInfo=document.createElement('p');targetInfo.className='archive-delete-target';targetInfo.textContent='削除する文字・言葉を選んでください。';
        const deletionStatus=document.createElement('p');deletionStatus.className='archive-delete-status';deletionStatus.setAttribute('role','status');
        const chooseDelete=document.createElement('button');chooseDelete.id='btnSelectArchiveDelete';chooseDelete.className='btn archive-delete';chooseDelete.textContent='文字を選択して消去';
        const bulkBar=document.createElement('div');bulkBar.className='archive-bulk-bar';bulkBar.hidden=true;
        const bulkCount=document.createElement('span');bulkCount.setAttribute('role','status');
        const bulkDelete=document.createElement('button');bulkDelete.id='btnConfirmArchiveDelete';bulkDelete.className='btn archive-delete';bulkDelete.append(MonjiWords.rubyText('消去','しょうきょ'));
        const bulkCancel=document.createElement('button');bulkCancel.className='btn';bulkCancel.textContent='やめる';
        bulkBar.append(bulkCount,bulkDelete,bulkCancel);
        // Deletion actions stay inside the adult-only details, including selection confirmation.
        body.replaceChildren(note,tabs,wordPage,charPage);
        let deleteTarget=null,deleting=false,selecting=false;const selectedCards=new Map();
        const syncDeleteButtons=()=>{remove.hidden=deleteTarget?.kind!=='word';removeCharacter.hidden=deleteTarget?.kind!=='record';remove.disabled=deleting||deleteTarget?.kind!=='word';removeCharacter.disabled=deleting||deleteTarget?.kind!=='record';removeAll.disabled=deleting||!records.length;chooseDelete.disabled=deleting||!records.length;bulkDelete.disabled=deleting||!selectedCards.size;bulkCancel.disabled=deleting;bulkCount.textContent=`${selectedCards.size}こ えらんだよ`;};
        const syncCheckboxes=()=>{for(const input of body.querySelectorAll('.archive-delete-checkbox')){input.hidden=!selecting;input.checked=selectedCards.has(input.dataset.key);input.disabled=deleting;}};
        const decorateCard=(button,target)=>{
          const wrapper=document.createElement('div');wrapper.className='archive-select-card';button.replaceWith(wrapper);
          const check=document.createElement('input');check.type='checkbox';check.setAttribute('type','checkbox');check.className='archive-delete-checkbox';check.hidden=!selecting;check.checked=false;
          const key=JSON.stringify(target);check.dataset.key=key;check.setAttribute('aria-label',`${globalThis.MonjiPrivateFont?.describe(target.value)||target.value}を消去対象に選択`);
          const changed=()=>{if(deleting)return;check.checked?selectedCards.set(key,target):selectedCards.delete(key);syncDeleteButtons();};
          check.onchange=changed;check.onclick=e=>e.stopPropagation();
          button.addEventListener('click',e=>{if(!selecting)return;e.preventDefault();e.stopPropagation();if(!deleting){check.checked=!check.checked;changed();}},true);
          wrapper.append(check,button);
        };
        const setSelecting=value=>{const changed=selecting!==value;selecting=value;selectedCards.clear();bulkBar.hidden=!value;chooseDelete.setAttribute('aria-pressed',String(value));body.classList.toggle('archive-selecting',value);if(value)grownup.open=true;if(changed)body.replaceChildren(note,tabs,...(value?[grownup,wordPage,charPage]:[wordPage,charPage,grownup]));syncCheckboxes();syncDeleteButtons();};
        const saveStamp=async(members,kind,label,set)=>{
          const stamp=await this.archive.stampRecords(members.map(r=>r.id),kind,label,set);
          const ids=new Set(members.map(r=>r.id)),field=kind==='word'?'wordStamp':'teacherStamp';
          for(const record of records)if(ids.has(record.id)){record[field]=label;record[field+'Set']=stamp.set;record[field+'At']=stamp.at;if(this.unsavedRecords?.[record.id])Object.assign(this.unsavedRecords[record.id],{[field]:label,[field+'Set']:stamp.set,[field+'At']:stamp.at});}
          MonjiWords.refreshStamps(body,records);
        };
        const setDeleteTarget=target=>{deleteTarget=target;syncDeleteButtons();const label=target&&(globalThis.MonjiPrivateFont?.describe(target.value)||target.value);targetInfo.textContent=target?`選択中：${target.kind==='word'?'言葉':'文字'}「${label}」${target.kind==='record'?' '+MonjiWords.childDate(target.date,true)+' の1件':'の全履歴'}`:'削除する言葉、または「１もじずつ」の文字を選んでください。';};
        const deleteRecords=async target=>{
          if(!target||deleting)return;
          const matchesTarget=(r,t)=>t.kind==='word'?(r.word||r.char)===t.value:t.kind==='records'?t.ids.includes(r.id):t.kind==='record'&&r.id===t.id;
          const matches=target.kind==='all'?records:records.filter(r=>target.kind==='bulk'?target.cards.some(t=>matchesTarget(r,t)):matchesTarget(r,target));
          if(!matches.length)return;
          const targetLabel=target.kind==='all'?'作品帳のすべての記録':target.kind==='bulk'?`チェックした${target.cards.length}枚のカードに対応する記録`:`${target.kind==='word'?'言葉':'文字'}「${globalThis.MonjiPrivateFont?.describe(target.value)||target.value}」${target.kind==='record'?' '+MonjiWords.childDate(target.date,true)+' の記録':'の全記録'}`;
          if(typeof window.confirm!=='function'||!window.confirm(`${targetLabel}${matches.length}件を削除します。作品帳の文字・言葉の両方に反映され、元に戻せません。登録済みのお題・お手本・設定は残します。削除しますか？`))return;
          deleting=true;syncDeleteButtons();syncCheckboxes();this.replayGeneration++;this.wordAlbum?.cancelReplay();
          try{
            await this.archive.deleteRecords(matches.map(r=>r.id));
            for(const r of matches)delete this.unsavedRecords?.[r.id];
            await this.renderRecordModal();
          }catch{deletionStatus.textContent='削除できませんでした。記録は表示したままです。もう一度お試しください。';deleting=false;syncDeleteButtons();syncCheckboxes();}
        };
        remove.onclick=()=>!remove.disabled&&deleteRecords(deleteTarget);
        removeCharacter.onclick=()=>!removeCharacter.disabled&&deleteRecords(deleteTarget);
        removeAll.onclick=()=>!removeAll.disabled&&deleteRecords({kind:'all'});
        chooseDelete.onclick=()=>{if(chooseDelete.disabled)return;setSelecting(!selecting);if(selecting&&!wordPage.hidden&&!wordPage.querySelector('.album-history-list'))this.wordAlbum.drawIndex();body.scrollTop=0;};
        bulkCancel.onclick=()=>setSelecting(false);
        bulkDelete.onclick=()=>!bulkDelete.disabled&&deleteRecords({kind:'bulk',cards:[...selectedCards.values()]});
        const adultActions=document.createElement('div');adultActions.className='album-adult-actions';adultActions.append(remove,removeCharacter,chooseDelete,removeAll,backup);
        grownup.append(summary,help,targetInfo,adultActions,bulkBar,deletionStatus);body.append(grownup);
        grownup.ontoggle=()=>{if(!grownup.open&&selecting)setSelecting(false);};
        const select=(wordMode,record)=>{
          selectedCards.clear();syncDeleteButtons();
          this.replayGeneration++;this.wordAlbum?.cancelReplay();
          wordPage.hidden=!wordMode;charPage.hidden=wordMode;
          words.setAttribute('aria-selected',String(wordMode));characters.setAttribute('aria-selected',String(!wordMode));
          setDeleteTarget(wordMode&&this.wordAlbum?.selectedEntry?{kind:'word',value:this.wordAlbum.selectedEntry.word}:null);
          if(!wordMode)this.renderCharacterArchive(records,charPage,record?.id,record=>setDeleteTarget({kind:'record',id:record.id,value:record.char,date:record.date}),decorateCard,{reset:()=>setSelecting(false),choose:()=>{setSelecting(true);body.scrollTop=0;},stamp:saveStamp});
          syncCheckboxes();
        };
        this.wordAlbum=new MonjiWords.WordAlbum(wordPage,records,record=>select(false,record),entry=>setDeleteTarget(entry?{kind:'word',value:entry.word}:null),decorateCard,{reset:()=>setSelecting(false),choose:()=>{setSelecting(true);body.scrollTop=0;},stamp:saveStamp,readWord:word=>this.reading?.listen(true,word),watchRead:(button,word)=>this.reading?.watchButton(button,()=>this.reading.profile(word))});
        words.onclick=()=>select(true);characters.onclick=()=>select(false);select(true);
      }

      renderCharacterArchive(records, container, selectedId, onSelected, onCard, historyActions={}) {
        const specialSelection=records.find(r=>r.id===selectedId&&['、','。','ー'].includes(r.char)&&!MonjiWords.isFullyAssisted(r));
        const excludedSelection=records.some(record=>record.id===selectedId&&MonjiWords.isFullyAssisted(record));
        records=records.filter(record=>!MonjiWords.isFullyAssisted(record)&&!['、','。','ー'].includes(record.char));
        container.replaceChildren();
        if(!records.length&&!specialSelection){const p=document.createElement('p');p.className='album-empty';p.textContent='もじを かいたら、ここに あつまるよ。';container.append(p);return;}
        const list = document.createElement('div'); list.className = 'archive-list';
        const detail = document.createElement('div'); detail.className = 'archive-detail';
        const sidebar=document.createElement('div');sidebar.className='archive-sidebar';sidebar.append(list);
        container.append(sidebar, detail);
        const history=document.createElement('div');history.className='album-character-history';history.hidden=true;container.append(history);
        const show = record => {
          historyActions.reset?.();history.hidden=true;sidebar.hidden=false;list.hidden=false;detail.hidden=false;container.classList.remove('archive-history-mode');
          onSelected?.(record);
          this.replayGeneration++;
          detail.replaceChildren();
          for(const button of list.querySelectorAll('.archive-letter-card'))button.setAttribute('aria-pressed',String(button.dataset.recordId===record.id));
          const title = document.createElement('div');title.className='album-piece-title';
          const letter=document.createElement('h3');letter.textContent=record.char;
          const date=document.createElement('span');date.textContent=MonjiWords.childDate(record.date,true);
          const badge=document.createElement('span');badge.className='album-piece-badge';badge.textContent=record.assisted?'おてつだいと いっしょ':'';badge.hidden=!record.assisted;
          title.append(letter,date,badge);MonjiWords.directionLabel(title,record);
          const context=document.createElement('p');context.className='album-piece-context';
          const promptText=record.word||record.char;
          context.textContent=(Number.isInteger(record.index)?`おだい「${promptText}」の ${record.index+1}もじめ`:`おだい「${promptText}」`)+` ／ ${record.settings?.hotaru?'ほたるで れんしゅう':'おてほんと れんしゅう'}`;
          const canvas = document.createElement('canvas'); canvas.className = 'archive-canvas'; canvas.width = canvas.height = 460;
          const ctx = canvas.getContext('2d');
          const draw = (elapsed = Infinity) => {
            ctx.clearRect(0,0,460,460); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 10;
            record.strokes.forEach((stroke, index) => {
              ctx.strokeStyle = record.skipped?.[index] ? '#94a3b8' : '#30483d';
              const points = stroke.filter(p => p.t <= elapsed);
              if (!points.length) return;
              ctx.beginPath(); ctx.moveTo(points[0].x * 460, points[0].y * 460);
              for (const p of points.slice(1)) ctx.lineTo(p.x * 460, p.y * 460);
              ctx.stroke();
            });
          };
          const replay = document.createElement('button'); replay.className = 'btn btn-primary'; replay.textContent = '▶ かいたところを みる';
          replay.onclick = () => {
            const token = ++this.replayGeneration, start = performance.now();
            let duration = 1;
            for (const line of record.strokes || []) for (const p of line) if ((p.t || 0) > duration) duration = p.t || 0;
            const frame = () => {
              if (token !== this.replayGeneration || !document.getElementById('modalRecord').classList.contains('open')) return;
              const elapsed = (performance.now() - start) / 3500 * duration;
              draw(elapsed);
              if (elapsed < duration) requestAnimationFrame(frame);
            }; requestAnimationFrame(frame);
          };
          const star = document.createElement('button'); star.className = 'btn'; star.textContent = record.favorite ? '★ おきにいり' : '☆ おきにいりに する';star.setAttribute('aria-pressed',String(!!record.favorite));
          star.onclick = async () => {
            const next = { ...record, favorite: !record.favorite };
            try { await this.archive.put(next); record.favorite = next.favorite; star.textContent = record.favorite ? '★ おきにいり' : '☆ おきにいりに する';star.setAttribute('aria-pressed',String(!!record.favorite));message.dataset.kind='saved';message.textContent=record.favorite?'おきにいりに いれたよ。':'おきにいりから はずしたよ。'; }
            catch { this.storageStatus(false);message.dataset.kind='error';message.textContent='ほぞんが できなかったよ。おとなのひとに おしえてね。'; }
          };
          const message=document.createElement('p');message.className='album-inline-status';message.setAttribute('role','status');
          const controls=document.createElement('div');controls.className='album-piece-controls';controls.append(replay,star);
          if(this.reading&&!['、','。','ー'].includes(record.char)){const listen=document.createElement('button');listen.type='button';listen.className='btn reading-whole-button album-read-character';listen.textContent='よみを きく';listen.onclick=()=>this.reading.listenRecord(record);this.reading.watchButton(listen,()=>this.reading.recordItem(record));controls.append(listen);}
          const allDates=document.createElement('button');allDates.className='btn album-show-history';allDates.textContent='ぜんぶを いちらん';
          allDates.onclick=()=>{
            this.replayGeneration++;history.replaceChildren();history.hidden=false;sidebar.hidden=true;list.hidden=true;detail.hidden=true;more.hidden=true;container.classList.add('archive-history-mode');
            const back=document.createElement('button');back.className='btn album-back';back.textContent='← おおきく みる';back.onclick=()=>{more.hidden=shown>=records.length;show(record);};
            const heading=document.createElement('h3');heading.textContent=record.char;const bar=document.createElement('div');bar.className='album-word-heading-bar';bar.append(back,heading);history.append(bar);
            const items=records.filter(r=>r.char===record.char).map(r=>({date:r.date,records:[r],target:{kind:'record',id:r.id,value:r.char},open:()=>{more.hidden=shown>=records.length;show(r);}}));
            items.sort((a,b)=>b.date.localeCompare(a.date));
            MonjiWords.historyGallery(history,items,{onCard,onChoose:historyActions.choose,onReset:historyActions.reset});
          };controls.append(allDates);
          controls.setAttribute('role','group');controls.setAttribute('aria-label','もじの さいせい');
          const ink=document.createElement('div');ink.className='album-stamped-detail';ink.append(canvas);MonjiWords.stampOverlay(ink,[record]);
          detail.append(controls,title,context,ink,message,MonjiWords.teacherMetadata([record]));
          if(historyActions.stamp)detail.append(MonjiWords.stampEditor([record],'character',historyActions.stamp));draw();
        };
        const displayedIds=new Set();
        const addCard=record=>{
          if(displayedIds.has(record.id))return;displayedIds.add(record.id);
          const button=document.createElement('button');button.className='archive-letter-card';button.type='button';button.dataset.recordId=record.id;
          button.setAttribute('aria-label',`${record.char}の かいたもじを みる`);
          const thumb=document.createElement('canvas');thumb.className='album-letter-thumb';thumb.width=thumb.height=128;thumb.setAttribute('aria-hidden','true');MonjiWords.paintRecord(thumb,record);
          const info=document.createElement('span');info.className='album-letter-info';
          const character=document.createElement('strong');character.textContent=record.char;
          const date=document.createElement('span');date.textContent=MonjiWords.childDate(record.date);
          info.append(character,date);MonjiWords.directionLabel(info,record);button.append(MonjiWords.stampedCanvas(thumb,record,false),info);MonjiWords.stampOverlay(button,[record]);button.onclick=()=>show(record);list.append(button);onCard?.(button,{kind:'record',id:record.id,value:record.char});
        };
        let shown=0;const more=document.createElement('button');more.className='btn album-more';more.textContent='もっと みる';
        const appendPage=()=>{for(const record of records.slice(shown,shown+60))addCard(record);shown+=60;more.hidden=shown>=records.length;};
        appendPage();more.onclick=appendPage;sidebar.append(more);
        const selected=records.find(record=>record.id===selectedId);if(selected&&records.indexOf(selected)>=60)addCard(selected);
        if(excludedSelection){
          const note=document.createElement('p');note.className='album-empty';note.textContent='この もじは、ぜんぶ おてつだいで かいたよ。１もじずつの きろくには いれていないよ。';detail.append(note);
        }else show(specialSelection||records.find(record => record.id === selectedId) || records[0]);
      }

      setStrict(lvl) {
        this.level = lvl;
        const b = document.getElementById('badgeStrict');
        if (b) {
          b.className = `badge ${lvl}`;
          const names = { relaxed:'げきあま', easy: 'やさしい', normal: 'ふつう', strict: 'しっかり' };
          b.textContent = `判定: ${names[lvl] || lvl}`;
        }
        document.querySelectorAll('.set-strict').forEach(btn => {
          btn.classList.toggle('btn-primary', btn.dataset.level === lvl);
        });
        for(const id of ['sldTol','sldFill']){const el=document.getElementById(id);if(el){el.disabled=lvl==='relaxed';el.parentNode.hidden=lvl==='relaxed';}}
        const p = this.params[lvl];
        const sldTol = document.getElementById('sldTol');
        const lblTol = document.getElementById('lblTol');
        const sldFill = document.getElementById('sldFill');
        const lblFill = document.getElementById('lblFill');
        if (sldTol) sldTol.value = p.dev;
        if (lblTol) lblTol.textContent = `${p.dev}px`;
        if (sldFill) sldFill.value = Math.round(p.maxRatio * 10);
        if (lblFill) lblFill.textContent = `${p.maxRatio}倍まで`;
        const names = { relaxed:'げきあま', easy: 'やさしい', normal: 'ふつう', strict: 'しっかり' };

      }

      selectCategoryTab(tab) {
        this.currentCategoryTab = tab || 'hiragana';
        document.querySelectorAll('#tabBar .tab-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.tab === this.currentCategoryTab);
        });
        this.populateGrid(this.currentCategoryTab);
      }

      populateGrid(tab) {
        const g = document.getElementById('charGrid');
        if (!g) return;
        g.replaceChildren();
        const kana=tab==='hiragana'||tab==='katakana';g.dataset.layout=kana?'kana':tab==='numbers'?'numbers':'kanji';
        document.getElementById('kanaModifiers').hidden=!kana;
        const key=(ch,variant=null)=>{
          const style=variant?.id?variant:null;
          if(!ch){const gap=document.createElement('span');gap.className='kana-gap';gap.setAttribute('aria-hidden','true');g.append(gap);return;}
          const b=document.createElement('button');b.className='char-card';b.textContent=ch;b.type='button';b.setAttribute('aria-label',((tab==='names'&&globalThis.MonjiNameStrokes?.[ch]?.label)||globalThis.MonjiPrivateFont?.describe(ch)||ch)+'を おだいに いれる');b.onclick=async()=>{if(!style){this.lessonLibrary.appendCharacter(ch);return;}if(b.disabled||this.lessonLibrary.busy)return;b.disabled=true;try{await this.templateStore.ready;let m=this.templateStore.models.find(m=>m.id===style.id);if(!m)m=await this.templateStore.save({...style,char:'',custom:true});this.lessonLibrary.appendCharacter(m.char);if(this.currentCategoryTab==='names')this.populateGrid('names');}catch(error){this.lessonLibrary.say('字形のお手本を追加できませんでした。'+error.message);}finally{b.disabled=false;}};
          if(style){b.dataset.variantId=style.id;b.setAttribute('aria-label',style.label+'を おだいに いれる');}
          // Native and generated Unicode glyphs use the exact same font stack as
          // the draft input. Only an unsaved, non-Unicode variant needs a preview.
          if(tab==='names'&&style){
            const selected=this.templateStore?.models?.find(m=>style?m.id===style.id:m.char===ch&&m.id===this.templateStore.selected[ch]);
            if(selected&&globalThis.MonjiPrivateFont?.isPrivate(selected.char)){b.textContent=selected.char;}
            const paths=selected?null:style.paths;
            if(paths){const img=document.createElement('img');img.alt='';img.setAttribute('aria-hidden','true');
              img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109"><g fill="none" stroke="#304f3b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">'+paths.map(d=>'<path d="'+d+'"/>').join('')+'</g></svg>');
              b.classList.add('model-glyph-key');b.append(img);}
          }
          g.append(b);
        };
        const heading=text=>{const title=document.createElement('div');title.className='keyboard-section-title';title.textContent=text;g.append(title);};
        const katakana=text=>tab==='katakana'?Array.from(text,ch=>String.fromCodePoint(ch.codePointAt(0)+0x60)).join(''):text;
        if(kana){
          heading(tab==='katakana'?'ア・カ・サ… の じゅん':'あ・か・さ… の じゅん');
          for(const row of ['あいうえお','かきくけこ','さしすせそ','たちつてと','なにぬねの','はひふへほ','まみむめも','や ゆ よ','らりるれろ','わ   を','ん ー、。'])for(const ch of row)key(ch===' '?null:['ー','、','。'].includes(ch)?ch:katakana(ch));
          heading('てんてん・まる');
          for(const ch of 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ')key(katakana(ch));
          // ヴ and ゔ are both supported, alongside the usual contracted sounds.
          key(tab==='katakana'?'ヴ':'ゔ');for(let i=0;i<4;i++)key(null);
          heading('ちいさい もじ');
          for(const row of ['ぁぃぅぇぉ','ゃ ゅ ょ','っゎ   '])for(const ch of row)key(ch===' '?null:katakana(ch));
        }else if(tab==='names'){heading('なまえに つかう もじ');[...new Set([...Object.keys(globalThis.MonjiNameStrokes||{}),...(this.templateStore?.models||[]).filter(m=>!(globalThis.MonjiNameVariants||[]).some(v=>v.id===m.id)).map(m=>m.char)])].forEach(ch=>key(ch));for(const v of globalThis.MonjiNameVariants||[])key(v.char,v);}
        else (PRESETS[tab]||[]).forEach(key);
        g.scrollTop=0;
      }

      flashStrokeAccepted() {
        this.clearStrokeAccepted();
        const light=document.createElement('div');light.className='stroke-accepted-light';light.setAttribute('aria-hidden','true');
        this.stage.querySelector('.counter').append(light);this.strokeAcceptedLight=light;
        this.strokeAcceptedTimer=setTimeout(()=>this.clearStrokeAccepted(),2000);
      }

      fadeStrokeAccepted() {
        if(!this.strokeAcceptedLight)return;
        clearTimeout(this.strokeAcceptedTimer);
        this.strokeAcceptedLight.classList.add('fading');
        this.strokeAcceptedTimer=setTimeout(()=>this.clearStrokeAccepted(),200);
      }

      clearStrokeAccepted() {
        clearTimeout(this.strokeAcceptedTimer);this.strokeAcceptedLight?.remove();this.strokeAcceptedLight=null;
      }

      checkStroke() {
        if (this.loading || this.sIdx >= this.strokes.length) return;
        const target = this.sampleStroke(this.strokes[this.sIdx], 460, 460);
        const scale = 460 / this.W;
        const normalize = pts => pts.map(p => ({ x: p.x * scale, y: p.y * scale }));
        const res = evaluateStroke(target, normalize(this.drawing), this.params[this.level]);
        if (res.pass) {
          sound.success(); this.flashStrokeAccepted(); this.userStrokes[this.sIdx] = this.drawing.map(p => ({ ...p }));
          this.skipped[this.sIdx] = false; this.drawing = []; this.sIdx++;
          this.saveDraft();
          if (this.sIdx >= this.strokes.length) this.finishChar();
          else { document.getElementById('curStroke').textContent = this.sIdx + 1; this.render(); }
        } else {
          const hiddenMessages=['ここから、こちらむきに かいてみよう','もうすこし さきまで かいてみよう','すこし せんを かいてみよう'];
          if(res.msg&&!hiddenMessages.includes(res.msg)&&(this.showGuide||res.msg!=='はじめの しるしから かいてみよう'))this.showToast(res.msg);
          else this.toast?.classList.remove('show');
          this.drawing = []; this.render();
        }
      }

      async finishChar() {
        if(this.repeat?.enabled)return this.repeat.complete();
        if (this.finishing) return;
        this.finishing = true; this.stopHotaru(); this.stopAnim(); this.rememberCurrent();
        this.ensurePractice();
        const index = this.cIdx, ch = this.chars[index], entry = this.sessions[index];
        entry.id = entry.id || (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random());
        entry.date = entry.date || new Date().toISOString();
        const record = { id: entry.id, date: entry.date, word: this.word, index, char: ch,
          practiceId: this.practiceId, practiceStartedAt: this.practiceStartedAt,
          strokes: entry.strokes, skipped: entry.skipped, assisted: entry.skipped.some(Boolean),
          settings: { display: { ...this.display }, level: this.level, showGuide:!!this.showGuide, showGrid:!!this.showGrid, params:{...this.params[this.level]}, hotaru: this.hotaru.enabled, once: !!this.hotaru.once,
            templateLabel:this.practiceTemplates?.[ch]?.label, templateRevision:this.practiceTemplates?.[ch]?.revision,
            visibleSec: this.hotaru.visibleSec, hiddenSec: this.hotaru.hiddenSec, width: this.W, height: this.H },
          template:this.practiceTemplates?.[ch], formatVersion: 2, favorite: false, source: this.practiceTemplates?.[ch]?.source || (globalThis.MonjiBundledStrokes?.characters?.[ch]
            ? 'KanjiVG bundled snapshot ' + globalThis.MonjiBundledStrokes.snapshot : 'KanjiVG (remote/cache)') };
        const allDone=this.chars.every((_,i)=>this.sessions[i]?.complete);
        if(allDone&&this.display.auto){this.coachSay('ぜんぶ かけたね！','praise');speech.play('complete');this.showPracticeEnd();}
        if (!entry.archived) {
          try {
            await this.archive.put(record); entry.archived = true;
            if(this.sessions[index]?.id===entry.id)this.sessions[index].archived=true;
            delete this.unsavedRecords[record.id];
            if (!record.assisted) this.saveHistoryRecord(ch);
            this.storageStatus(true);
          } catch { this.unsavedRecords[record.id] = record; this.storageStatus(false); }
        }
        this.finishing = false;
        for(const button of this.journey?.finale?.querySelectorAll('button')||[])button.disabled=false;
        this.render(); this.renderPills(); this.saveDraft();
        this.hanamaru.classList.remove('show');
        this.knownChars?.add(ch);
        if(!allDone){const coach=document.getElementById('hotarukoCoach');if(coach)coach.dataset.pose='guide';}
        this.scheduleAdvance();
      }

      showToast(msg, type = 'info') {
        this.coachSay(msg, 'request');
        if(msg==='せんの かたちを たしかめてみよう')speech.play('shape');
        if (this.display?.mode === 'fixed') {
          document.getElementById('coachMessage').textContent = msg;
          return;
        }
        if (!this.toast) return;
        this.toast.textContent = msg;
        this.toast.className = `toast show ${type}`;
        if (this.tTimer) clearTimeout(this.tTimer);
        this.tTimer = setTimeout(() => {
          if (this.toast) this.toast.classList.remove('show');
        }, 2400);
      }

      playDemo() {
        if (!this.inputEnabled() || this.isDown) return;
        this.stopAnim();
        const target = this.sampleStroke(this.strokes[this.sIdx], this.W, this.H);
        if (target.length === 0) return;

        let frame = 0, total = 45;
        const ctx = this.anmCtx;

        const loop = () => {
          ctx.clearRect(0, 0, this.W, this.H);
          const p = Math.min(1, frame / total);
          const idx = Math.floor(p * (target.length - 1));

          ctx.beginPath(); ctx.moveTo(target[0].x, target[0].y);
          for (let i = 1; i <= idx; i++) ctx.lineTo(target[i].x, target[i].y);
          ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 14 * this.W / 460; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();

          const tip = target[idx];
          ctx.beginPath(); ctx.arc(tip.x, tip.y, 8 * this.W / 460, 0, Math.PI*2); ctx.fillStyle = '#f97316'; ctx.fill();

          frame++;
          if (frame <= total) this.animId = requestAnimationFrame(loop);
          else this.demoClearTimer = setTimeout(() => ctx.clearRect(0, 0, this.W, this.H), 500);
        };
        this.animId = requestAnimationFrame(loop);
      }

      stopAnim() {
        clearTimeout(this.demoClearTimer);
        if (this.animId) cancelAnimationFrame(this.animId);
        this.anmCtx.clearRect(0, 0, this.W, this.H);
      }
    }

    let booting = false;
    async function init() {
      if (window.app || booting) return;
      booting = true;
      globalThis.MonjiOpening?.start();
      window.monjiArchive = new StrokeArchive();
      let storageError = false;
      try {
        [window.monjiSettings, window.monjiDraft, window.monjiStationProgress] = await Promise.all([
          monjiArchive.state('settings'), monjiArchive.state('draft'),monjiArchive.state('stationJourney')]);
      } catch { storageError = true; }
      try {
        if(!globalThis.MonjiLessons?.LessonLibrary)throw new Error("文字選択機能を読み込めませんでした");
        window.app = new App();
        if (storageError) window.app.storageStatus(false);
        if (globalThis.MonjiReturnedFromManual && window.monjiDraft?.word && !window.monjiDraft.finished) {
          window.app.setWord(window.monjiDraft.word, window.monjiDraft, true);
        }
      } catch(error) {
        console.error('もんじぼたる４の起動に失敗しました',error);
        const message=document.createElement('div');message.className='startup-error';message.setAttribute('role','alert');
        const text=document.createElement('p');text.textContent='アプリを じゅんびできなかったよ。もういちど ひらいてね。';
        const retry=document.createElement('button');retry.className='btn btn-primary';retry.textContent='もういちど ひらく';retry.onclick=()=>location.reload();
        message.append(text,retry);document.body.append(message);
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
    window.addEventListener('load', init);
  })();
