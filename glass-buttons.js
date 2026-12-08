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
 const faces={frame:null,observer:null,resizer:null,watched:new Set(),names:new WeakMap(),context:null,
  schedule(){if(this.frame!==null)return;this.frame=root.requestAnimationFrame(()=>{this.frame=null;this.refresh();});},
  observe(){this.observer?.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','disabled','aria-pressed','aria-selected','aria-expanded']});},
  refresh(){
   if(!root.getComputedStyle)return;
   this.observer?.disconnect();
   try{
    const buttons=Array.from(document.querySelectorAll(selector));
    const current=new Set(buttons);
    for(const button of this.watched)if(!current.has(button)){this.resizer?.unobserve?.(button);this.watched.delete(button);}
    // Remove only the painted text color before sampling state changes.
    for(const button of buttons)button.classList.remove('glass-lettered');
    if(!this.context){try{this.context=document.createElement('canvas').getContext('2d');}catch{}}
    if(!this.context)return;
    const plans=[];
    for(const button of buttons){
     if(!this.watched.has(button)){this.resizer?.observe(button);this.watched.add(button);}
     if(!button.clientWidth||!button.clientHeight||button.hidden)continue;
     const tool=button.classList.contains('tool-btn'),children=Array.from(button.children);
     // Rich content (SVG, stamps, canvases, icons and captions) keeps its native
     // children and sizing. Never duplicate/rebuild a drawing or speaker icon.
     if(children.length&&!(tool&&children.every(n=>n.tagName==='SPAN')))continue;
     const text=(tool?Array.from(button.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join(''):button.textContent).replace(/\s+/g,' ').trim();
     if(!text)continue;
     const style=root.getComputedStyle(button),base=parseFloat(style.fontSize);
     if(!Number.isFinite(base))continue;
     const icon=tool&&children[0],iconHeight=icon?(icon.offsetHeight||parseFloat(root.getComputedStyle(icon).height)||0):0;
     const top=tool?Math.max(2,parseFloat(style.paddingTop)||0)+iconHeight+2:2;
     const height=Math.max(1,button.clientHeight-top-2),width=Math.max(1,button.clientWidth-6),spacing=parseFloat(style.letterSpacing)||0;
     const measure=size=>{this.context.font=`${style.fontStyle||'normal'} ${style.fontWeight||'700'} ${size}px ${style.fontFamily}`;return this.context.measureText(text).width;};
     plans.push({button,text,color:style.color,spacing:style.letterSpacing||'normal',top,size:fontSize(text,measure,width,height,base,spacing)});
    }
    for(const p of plans){
     const name=p.button.getAttribute('aria-label');
     // Generated paint must not duplicate the accessible name. Preserve any
     // explicit label (e.g. character-button instructions), and track our own.
     if(!name||name===this.names.get(p.button)){p.button.setAttribute('aria-label',p.text);this.names.set(p.button,p.text);}
     p.button.dataset.glassLabel=p.text;p.button.style.setProperty('--glass-ink',p.color);p.button.style.setProperty('--glass-font',p.size+'px');p.button.style.setProperty('--glass-spacing',p.spacing);p.button.style.setProperty('--glass-label-top',p.top+'px');p.button.classList.add('glass-lettered');
    }
   }finally{this.observe();}
  },
  install(){
   if(!root.getComputedStyle||!root.requestAnimationFrame)return;
   if(root.MutationObserver)this.observer=new root.MutationObserver(records=>{
    // Drawing/rail animation updates must not remeasure the whole palette.
    if(records.some(record=>{const target=record.target.nodeType===3?record.target.parentElement:record.target;
     if(target?.closest?.(selector))return true;
     if(record.type==='attributes')return record.attributeName==='class'&&target?.classList?.contains('modal-overlay');
     return Array.from(record.addedNodes||[]).some(node=>node.matches?.(selector)||node.querySelector?.(selector));
    }))this.schedule();
   });
   if(root.ResizeObserver)this.resizer=new root.ResizeObserver(()=>this.schedule());
   this.observe();root.addEventListener('resize',()=>this.schedule());root.addEventListener('orientationchange',()=>this.schedule());
   document.fonts?.ready?.then(()=>this.schedule());document.fonts?.addEventListener?.('loadingdone',()=>this.schedule());
   this.refresh();
  }
 };
 root.MonjiGlassButtons=faces;
 if(typeof module==='object'&&module.exports)module.exports={fontSize,faces};
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>faces.install());
})(globalThis);
