import {onScopeDispose,watch,type Ref} from 'vue';
import type {AndroidBridge} from '../native/bridge';
type Remote={apiBytes(path:string,init?:RequestInit,maximum?:number):Promise<Uint8Array>};
export function useHubPetAssets(android:Pick<AndroidBridge,'hasHubPetAsset'|'cacheHubPetAsset'>|undefined,remote:Remote,ids:Readonly<Ref<string[]>>,active:Readonly<Ref<boolean>>){
 let epoch=0,request:AbortController|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 function reset(){epoch++;request?.abort();clearTimeout(timer);}
 watch([active,()=>[...new Set(ids.value)].sort().join(',')],([visible,keys])=>{
  reset();if(!visible||!keys||!android?.cacheHubPetAsset||!android.hasHubPetAsset)return;
  const mark=epoch;
  async function load(attempt:number){
   let pending=false;
   for(const id of keys.split(',')){
    if(mark!==epoch)return;
    if(android!.hasHubPetAsset!(id))continue;
    const abort=new AbortController();request=abort;
    try{
     const bytes=await remote.apiBytes('/api/hub/pets/'+id,{signal:abort.signal},20*1024*1024);
     if(mark!==epoch)return;
     if(!bytes.length||abort.signal.aborted)throw new Error('unavailable');
     let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
     android!.cacheHubPetAsset!(id,btoa(raw));
     pending=true;
    }catch{pending=true;}
    finally{if(request===abort)request=undefined;}
   }
   if(mark===epoch&&pending&&attempt<4)timer=setTimeout(()=>void load(attempt+1),Math.min(30000,3000*2**attempt));
  }
  void load(0);
 },{immediate:true,flush:'sync'});
 onScopeDispose(reset);
}
