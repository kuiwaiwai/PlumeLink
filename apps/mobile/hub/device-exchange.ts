import {watch,onScopeDispose,type Ref} from 'vue';
import type {HubLibrary} from '../../../shared/hub/library';
import type {AndroidBridge} from '../native/bridge';
type Remote={api(path:string,init?:RequestInit,maximum?:number):Promise<Response>};
export function useHubDeviceExchange(android:Pick<AndroidBridge,'getHubAssetInfo'|'readHubAssetChunk'>|undefined,remote:Remote,library:Readonly<Ref<HubLibrary>>,active:Readonly<Ref<boolean>>){
 let epoch=0,timer:ReturnType<typeof setTimeout>|undefined,abort:AbortController|undefined;
 let assetKey='',assetSize=0;
 function reset(){epoch++;clearTimeout(timer);abort?.abort();assetKey='';assetSize=0;}
 watch(active,value=>{
  reset();if(!value||!android?.getHubAssetInfo||!android.readHubAssetChunk)return;
  const mark=epoch;
  async function poll(){
   if(mark!==epoch)return;const controller=new AbortController();abort=controller;
   let job='';
   try{
    const response=await remote.api('/api/hub/exchange',{signal:controller.signal,headers:{'X-Hub-Plan-Count':String(library.value.plans.length)}},8192);
    if(!response.ok)throw Error('unavailable');const task=await response.json();if(mark!==epoch||controller.signal.aborted)return;job=typeof task.id==='string'&&/^[a-f0-9]{16}$/.test(task.id)?task.id:'';
    if(job&&task.action==='catalog'){
     const body=JSON.stringify(library.value);const uploaded=await remote.api('/api/hub/exchange/'+job+'/catalog',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body},4096);if(!uploaded.ok)throw Error('unavailable');
    }else if(job&&task.action==='asset'){
     const asset=task.asset;if(!asset||!['image','pet'].includes(asset.kind)||!/^[a-f0-9]{64}$/.test(asset.id)||!Number.isSafeInteger(task.offset)||task.offset<0)throw Error('invalid-task');
     const key=job+':'+asset.kind+':'+asset.id;
     if(key!==assetKey){const info=JSON.parse(android!.getHubAssetInfo!(asset.kind,asset.id)||'null');if(!info||!Number.isSafeInteger(info.size)||info.size<1||info.size>(asset.kind==='image'?3670016:20971520))throw Error('missing-asset');assetKey=key;assetSize=info.size;}
     let offset=task.offset;
     for(let count=0;count<4&&offset<assetSize;count++){
      if(mark!==epoch||controller.signal.aborted)return;const length=Math.min(256*1024,assetSize-offset),encoded=android!.readHubAssetChunk!(asset.kind,asset.id,offset,length);if(!encoded)throw Error('missing-asset');const raw=atob(encoded);if(raw.length!==length)throw Error('missing-asset');const bytes=Uint8Array.from(raw,ch=>ch.charCodeAt(0));
      const result=await remote.api('/api/hub/exchange/'+job+'/asset/'+asset.kind+'/'+asset.id+'?offset='+offset+'&size='+assetSize,{method:'PUT',signal:controller.signal,headers:{'Content-Type':'application/octet-stream'},body:bytes},4096);if(!result.ok)throw Error('unavailable');offset+=length;
     }
    }
   }catch(error){
    if(mark===epoch&&job&&error instanceof Error&&error.message==='missing-asset')try{await remote.api('/api/hub/exchange/'+job+'/error',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'手机缺少方案素材，请先在手机上打开对应方案并联网加载后重试。'})},4096);}catch{}
   }finally{if(abort===controller)abort=undefined;if(mark===epoch)timer=setTimeout(()=>void poll(),job?150:3000);}
  }
  void poll();
 },{immediate:true,flush:'sync'});
 onScopeDispose(reset);
}
