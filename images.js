/* Decode scene images before they are revealed; keep exact CSS/image URLs cached. */
(function(root){
 'use strict';const version=root.MonjiAppVersion||'4.5.40',pending=new Map(),images=new Map(),supported=typeof root.Image==='function';
 const critical=['assets/welcome-train.jpg','assets/title-logo.png','assets/hotaruko/poses.png','assets/hotaruko/cab-departure2.png','assets/hotaruko/coach-arrival.png','assets/hotaruko/coach-guide.png','assets/hotaruko/coach-request.png','assets/hotaruko/coach-praise.png'];
 const stationURL=path=>path+'?v='+version+'-stations';
 const stations=(root.MonjiStations?.stations||[]).flatMap(s=>[s.side,s.top]),background=['assets/hotaruko/album-bust.png','assets/rail-top.svg','assets/rail-side.svg',...stations,...stations.map(stationURL)];
 for(const model of ['A','B','C'])for(const view of ['side','top'])for(const kind of ['train','locomotive'])for(const color of ['white','green','blue','red'])background.push(root.MonjiTrainAsset(`assets/trains/${model}/${kind}-${view}-${color}.svg`));
 function load(url){if(!supported)return Promise.resolve();if(pending.has(url))return pending.get(url);const img=new root.Image();img.decoding='async';img.fetchPriority=critical.includes(url)?'high':'low';const promise=new Promise((resolve,reject)=>{let ended=false;const finish=error=>{if(ended)return;ended=true;clearTimeout(timer);img.onload=img.onerror=null;if(error){pending.delete(url);images.delete(url);const e=new Error('画像を読み込めませんでした。');e.assetURL=url;reject(e);}else{images.set(url,img);resolve(img);}};const timer=setTimeout(()=>finish(true),20000);img.onload=()=>{if(img.decode)Promise.resolve().then(()=>img.decode()).then(()=>finish(false),()=>finish(true));else finish(false);};img.onerror=()=>finish(true);img.src=url;});pending.set(url,promise);promise.catch(()=>{if(pending.get(url)===promise)pending.delete(url);});return promise;}
 const assets={version,stationURL,critical,background,criticalReady:!supported,load,
  async prepareCritical(){await Promise.all(critical.map(load));this.criticalReady=true;},
  async warm(){await this.prepareCritical();let next=0;const urls=[...new Set(background)];await Promise.all(Array.from({length:4},async()=>{while(next<urls.length)await load(urls[next++]);}));},
  async ready(){await this.prepareCritical();await Promise.all(background.map(load));}
 };
 root.MonjiImages=assets;assets.warm().catch(()=>{});
})(globalThis);
