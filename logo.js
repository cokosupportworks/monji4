/* Fit visible artwork into the existing out-of-flow header window. */
(function(root){
 'use strict';
 function bounds(data,width,height){
  let left=width,top=height,right=-1,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  return right<0?null:{x:left,y:top,width:right-left+1,height:bottom-top+1};
 }
 function fit(width,height,box){
  if(!box||width<=0||height<=0||box.width<=0||box.height<=0)return null;
  const frameHeight=124/512,scale=Math.min(1/box.width,frameHeight/box.height);
  return {width:width*scale*100,left:((1-box.width*scale)/2-box.x*scale)*100,top:((frameHeight-box.height*scale)/2-box.y*scale)/frameHeight*100};
 }
 function install(){
  const img=document.querySelector('.logo-art>img');if(!img)return;
  const reset=()=>{for(const key of ['width','height','left','top'])img.style.removeProperty('--logo-image-'+key);};
  const update=()=>{
   reset();if(!img.naturalWidth||!img.naturalHeight)return;
   try{
    const canvas=document.createElement('canvas'),ratio=Math.min(1,2048/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const box=bounds(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height),fitted=fit(canvas.width,canvas.height,box);
    if(!fitted)return;
    for(const key of ['width','left','top'])img.style.setProperty('--logo-image-'+key,fitted[key]+'%');
    img.style.setProperty('--logo-image-height','auto');
   }catch{ /* Restricted canvas access: the natural-image contain fallback still works. */ }
  };
  img.addEventListener('load',update);img.addEventListener('error',reset);
  if(img.complete)update();
 }
 root.MonjiLogo={bounds,fit,install};
 if(typeof module==='object'&&module.exports)module.exports={bounds,fit};
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',install);
})(globalThis);
