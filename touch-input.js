/* iPad practice uses a single Touch Events stream. Other controls keep their own handlers. */
(function(root){
 'use strict';
 function isIPad(){
  const n=root.navigator||root.window?.navigator||{},ua=n.userAgent||'';
  if(/iPhone|iPod/.test(ua))return false;if(/iPad/.test(ua))return true;
  if(!/Mac/.test(n.platform||'')||!(n.maxTouchPoints>1))return false;
  const screen=root.screen||root.window?.screen||{};
  return !(screen.width>0&&screen.height>0&&Math.min(screen.width,screen.height)<600);
 }
 function bind(doc,canvas,handlers){
  const listeners=[];const on=(target,type,fn,options)=>{target?.addEventListener?.(type,fn,options);listeners.push(()=>target?.removeEventListener?.(type,fn,options));};
  const convert=(touch,event,end=false)=>({pointerId:touch.identifier,pointerType:touch.touchType==='stylus'?'pen':'touch',button:0,buttons:end?0:1,pressure:end?0:(Number.isFinite(touch.force)?touch.force:0),clientX:touch.clientX,clientY:touch.clientY,timeStamp:event.timeStamp,inputSource:'touch',preventDefault:()=>{if(event.cancelable!==false)event.preventDefault?.();}});
  const process=event=>{
   const touches=Array.from(event.changedTouches||[]),active=handlers.active();
   const startsHere=event.target===canvas;
   const writing=startsHere||touches.some(t=>t.identifier===active);
   const main=!!event.target?.closest?.('main');
   // Keep browser pinch/scroll prevention separate from accepting a stroke.
   if(['touchstart','touchmove'].includes(event.type)&&(writing||(main&&event.touches?.length>1))&&event.cancelable!==false)event.preventDefault?.();
   if(event.type==='touchstart'){
    if(!startsHere)return;
    // A resting finger must not win a mixed batch over a stylus.
    touches.sort((a,b)=>(b.touchType==='stylus')-(a.touchType==='stylus'));
    for(const touch of touches)handlers.begin(convert(touch,event));
   }else{
    for(const touch of touches){
     if(touch.identifier!==handlers.active())continue;
     if(event.type==='touchmove')handlers.move(convert(touch,event));
     else if(event.type==='touchend')handlers.finish(convert(touch,event,true));
     else if(event.type==='touchcancel')handlers.cancel();
    }
   }
  };
  for(const type of ['touchstart','touchmove','touchend','touchcancel'])on(doc,type,process,{capture:true,passive:false});
  // Safari gesture events control browser zoom; OS-owned gestures remain OS-owned.
  const blockZoom=event=>{if(event.cancelable!==false)event.preventDefault?.();};
  for(const type of ['gesturestart','gesturechange'])on(doc,type,blockZoom,{capture:true,passive:false});
  on(doc,'visibilitychange',()=>{if(doc.hidden)handlers.cancel();});
  on(root,'pagehide',()=>handlers.cancel());
  return ()=>{handlers.cancel();for(const off of listeners)off();};
 }
 const api={isIPad,bind};root.MonjiTouchInput=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
