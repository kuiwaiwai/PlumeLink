import {onScopeDispose,watch,type Ref} from 'vue';
import type {HubAvState} from '../../../shared/hub/av-state';
import type {AndroidBridge} from '../native/bridge';
import {readResponseBytes} from '../limited-response';
export function useHubArtwork(android:Pick<AndroidBridge,'cacheHubArtwork'|'clearHubArtwork'>|undefined,remote:{api(path:string,init?:RequestInit,maximum?:number):Promise<Response>},state:Readonly<Ref<HubAvState>>,active:Readonly<Ref<boolean>>){
 let epoch=0,request:AbortController|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 function reset(){epoch++;request?.abort();clearTimeout(timer);}
 watch([active,()=>state.value.media.state==='ready'?state.value.media.artwork:null],([visible,key],previous)=>{
  reset();if(!visible||!key){if(!visible||previous?.[1])android?.clearHubArtwork?.();return;}if(!android?.cacheHubArtwork)return;
  const mark=epoch;
  async function load(attempt:number){
   const abort=new AbortController();request=abort;const deadline=setTimeout(()=>abort.abort(),4500);
   try{
    const response=await remote.api('/api/hub/artwork/'+key,{signal:abort.signal},262144);
    if(!response.ok||!['image/png','image/jpeg'].includes(response.headers.get('content-type')?.split(';')[0]||''))throw new Error('unavailable');
    const bytes=await readResponseBytes(response,262144);
    if(mark!==epoch)return;
    if(!bytes.length||abort.signal.aborted)throw new Error('unavailable');
    let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    android!.cacheHubArtwork!(key!,btoa(raw));
   }catch{if(mark===epoch&&attempt<3)timer=setTimeout(()=>void load(attempt+1),Math.min(30000,5000*2**attempt));}
   finally{clearTimeout(deadline);if(request===abort)request=undefined;}
  }
  void load(0);
 },{immediate:true,flush:'sync'});
 onScopeDispose(()=>{reset();android?.clearHubArtwork?.();});
}
