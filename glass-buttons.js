/* Original button text remains the layout/accessibility source. No DOM wrapping,
   fixed box sizes, padding changes, focus changes, or duplicate text nodes. */
(function(root){
 'use strict';
 const selector='button.btn,button.tool-btn,button.tab-btn,button.char-card';
 function fontSize(text,measure,width,height,preferred,spacing=0){
  let low=.5,high=Math.max(.5,Math.min(preferred*1.25,height/1.15));
  const gaps=Math.max(0,Array.from(text).length-1);
  for(let i=0;i<15;i++){const mid=(low+high)/2;if(measure(mid)+gaps*spacing<=width)low=mid;else high=mid;}
  return Math.floor(low*100)/100;
 }
 const faces={frame:null,observer:null,resizer:null,watched:new Set(),names:new WeakMap(),cache:new WeakMap(),dirty:new Set(),all:false,context:null,
  schedule(button){
   if(button)this.dirty.add(button);else this.all=true;
   if(this.frame!==null)return;
   this.frame=root.requestAnimationFrame(()=>{this.frame=null;const targets=this.all?null:[...this.dirty];this.all=false;this.dirty.clear();this.refresh(targets);});
  },
  observe(){this.observer?.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','disabled','aria-pressed','aria-selected','aria-expanded']});},
  clear(button){
   if(button.classList.contains('glass-lettered'))button.classList.remove('glass-lettered');
   this.cache.delete(button);
   if(this.names.has(button)&&button.getAttribute('aria-label')===this.names.get(button)){button.removeAttribute('aria-label');this.names.delete(button);}
  },
  refresh(targets=null){
   if(!root.getComputedStyle)return;
   this.observer?.disconnect();
   try{
    const buttons=targets||Array.from(document.querySelectorAll(selector));
    if(!targets){const current=new Set(buttons);for(const button of this.watched)if(!current.has(button)){this.resizer?.unobserve?.(button);this.watched.delete(button);this.cache.delete(button);}}
    if(!this.context){try{this.context=document.createElement('canvas').getContext('2d');}catch{}}
    if(!this.context)return;
    const plans=[];
    for(const button of buttons){
     if(button.isConnected===false)continue;
     if(!this.watched.has(button)){this.resizer?.observe(button);this.watched.add(button);}
     if(!button.clientWidth||!button.clientHeight||button.hidden)continue;
     const tool=button.classList.contains('tool-btn'),children=Array.from(button.children);
     // Rich content (SVG, stamps, canvases, icons and captions) keeps its native
     // children and sizing. Never duplicate/rebuild a drawing or speaker icon.
     if(children.length&&!(tool&&children.every(n=>n.tagName==='SPAN'))){this.clear(button);continue;}
     const text=(tool?Array.from(button.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join(''):button.textContent).replace(/\s+/g,' ').trim();
     if(!text){this.clear(button);continue;}
     const style=root.getComputedStyle(button),base=parseFloat(style.fontSize);
     if(!Number.isFinite(base))continue;
     const icon=tool&&children[0],iconHeight=icon?(icon.offsetHeight||parseFloat(root.getComputedStyle(icon).height)||0):0;
     const top=tool?Math.max(2,parseFloat(style.paddingTop)||0)+iconHeight+2:2;
     const height=Math.max(1,button.clientHeight-top-2),width=Math.max(1,button.clientWidth-6),spacing=parseFloat(style.letterSpacing)||0;
     const geometry=JSON.stringify([text,width,height,base,style.fontStyle,style.fontWeight,style.fontFamily,style.letterSpacing]);
     const state=JSON.stringify([String(button.className||'').split(/\s+/).filter(c=>c!=='glass-lettered').join(' '),button.disabled,button.getAttribute('aria-pressed'),button.getAttribute('aria-selected'),button.getAttribute('aria-expanded'),button.style.color]);
     const signature=geometry+'|'+state,previous=this.cache.get(button);
     if(previous?.signature===signature&&button.classList.contains('glass-lettered'))continue;
     // Only a changed button needs its native color sampled. Unchanged buttons
     // keep their class and painted face; no global style invalidation occurs.
     let color=style.color;
     if(button.classList.contains('glass-lettered')){button.classList.remove('glass-lettered');color=root.getComputedStyle(button).color;}
     const measure=size=>{this.context.font=`${style.fontStyle||'normal'} ${style.fontWeight||'700'} ${size}px ${style.fontFamily}`;return this.context.measureText(text).width;};
     const size=previous?.geometry===geometry?previous.size:fontSize(text,measure,width,height,base,spacing);
     plans.push({button,text,color,spacing:style.letterSpacing||'normal',top,size,geometry,signature});
    }
    for(const p of plans){
     const name=p.button.getAttribute('aria-label');
     // Generated paint must not duplicate the accessible name. Preserve any
     // explicit label (e.g. character-button instructions), and track our own.
     if(!name||name===this.names.get(p.button)){if(name!==p.text)p.button.setAttribute('aria-label',p.text);this.names.set(p.button,p.text);}
     if(p.button.dataset.glassLabel!==p.text)p.button.dataset.glassLabel=p.text;
     for(const [key,value]of [['--glass-ink',p.color],['--glass-font',p.size+'px'],['--glass-spacing',p.spacing],['--glass-label-top',p.top+'px']])if((p.button.style.getPropertyValue?.(key)??p.button.style[key])!==value)p.button.style.setProperty(key,value);
     if(!p.button.classList.contains('glass-lettered'))p.button.classList.add('glass-lettered');
     this.cache.set(p.button,{signature:p.signature,geometry:p.geometry,size:p.size});
    }
   }finally{this.observe();}
  },
  install(){
   if(!root.getComputedStyle||!root.requestAnimationFrame)return;
   if(root.MutationObserver)this.observer=new root.MutationObserver(records=>{
    // Drawing/rail animation updates must not remeasure the whole palette.
    for(const record of records){const target=record.target.nodeType===3?record.target.parentElement:record.target,button=target?.closest?.(selector);
     if(button){this.schedule(button);continue;}
     if(record.type==='attributes'){
      if(record.attributeName==='class'&&target?.classList?.contains('modal-overlay'))this.schedule();
      else if(target?.querySelector?.(selector)){this.cache=new WeakMap();this.schedule();}
      continue;
     }
     if([...record.addedNodes||[],...record.removedNodes||[]].some(node=>node.matches?.(selector)||node.querySelector?.(selector)))this.schedule();
    }
   });
   if(root.ResizeObserver)this.resizer=new root.ResizeObserver(entries=>{if(!entries?.length)this.schedule();else for(const entry of entries)this.schedule(entry.target);});
   this.observe();root.addEventListener('resize',()=>this.schedule());root.addEventListener('orientationchange',()=>this.schedule());
   const fontsChanged=()=>{this.cache=new WeakMap();this.schedule();};
   document.fonts?.ready?.then(fontsChanged);document.fonts?.addEventListener?.('loadingdone',fontsChanged);
   this.refresh();
  }
 };
 root.MonjiGlassButtons=faces;
 if(typeof module==='object'&&module.exports)module.exports={fontSize,faces};
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>faces.install());
})(globalThis);
