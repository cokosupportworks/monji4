import {render} from './speech.mjs?v=4.5.41';
let chain=Promise.resolve();
self.onmessage=({data:{id,text}})=>{
  chain=chain.then(async()=>{
    try {
      const {samples,sampleRate}=await render(text);
      self.postMessage({id,samples,sampleRate},[samples.buffer]);
    } catch(error) {
      self.postMessage({id,error:error.message});
    }
  });
};
