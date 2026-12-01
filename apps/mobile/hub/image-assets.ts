import {onScopeDispose,watch,type Ref} from 'vue';
import type {AndroidBridge} from '../native/bridge';
type Remote={apiBytes(path:string,init?:RequestInit,maximum?:number):Promise<Uint8Array>};
export function useHubImageAssets(android:Pick<AndroidBridge,'hasHubImageAsset'|'cacheHubImageAsset'|'failHubImageAsset'|'beginHubImageAsset'|'appendHubImageAsset'|'finishHubImageAsset'|'cancelHubImageAsset'>|undefined,remote:Remote,ids:Readonly<Ref<string[]>>,active:Readonly<Ref<boolean>>){
 let epoch=0,request:AbortController|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 function reset(){epoch++;request?.abort();clearTimeout(timer);}
 watch([active,()=>[...new Set(ids.value)].sort().join(',')],([visible,keys])=>{
  reset();if(!visible||!keys||!android?.cacheHubImageAsset||!android.hasHubImageAsset)return;
  const mark=epoch;
  async function load(attempt:number){
   let pending=false;
   for(const id of keys.split(',')){
    if(mark!==epoch)return;
    if(android!.hasHubImageAsset!(id))continue;
    const abort=new AbortController();request=abort;
    try{
     const bytes=await remote.apiBytes('/api/hub/images/'+id,{signal:abort.signal},7*1024*1024/2);
     if(mark!==epoch)return;
     if(!bytes.length||abort.signal.aborted)throw new Error('unavailable');
     if(android!.beginHubImageAsset&&android!.appendHubImageAsset&&android!.finishHubImageAsset&&android!.cancelHubImageAsset){
      const token=android!.beginHubImageAsset(id,bytes.length);if(!token)throw Error('unavailable');
      try{
       for(let offset=0;offset<bytes.length;offset+=256*1024){
        if(mark!==epoch||abort.signal.aborted)throw Error('cancelled');
        const chunk=bytes.subarray(offset,offset+256*1024);let raw='';for(let i=0;i<chunk.length;i+=8192)raw+=String.fromCharCode(...chunk.subarray(i,i+8192));
        if(!android!.appendHubImageAsset(token,btoa(raw)))throw Error('unavailable');
        if(offset+chunk.length<bytes.length)await new Promise<void>(resolve=>setTimeout(resolve,0));
       }
       if(mark!==epoch||abort.signal.aborted||!android!.finishHubImageAsset(token))throw Error('unavailable');
      }finally{android!.cancelHubImageAsset(token);}
     }else{
      let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
      android!.cacheHubImageAsset!(id,btoa(raw));
     }
     pending=true;
    }catch{pending=true;}
    finally{if(request===abort)request=undefined;}
   }
   if(mark===epoch&&(pending||attempt===0)){
    if(attempt<4)timer=setTimeout(()=>void load(attempt+1),Math.min(30000,3000*2**attempt));
    else timer=setTimeout(()=>{if(mark!==epoch)return;for(const id of keys.split(','))if(!android!.hasHubImageAsset!(id))android!.failHubImageAsset?.(id);},3000);
   }
  }
  void load(0);
 },{immediate:true,flush:'sync'});
 onScopeDispose(reset);
}
