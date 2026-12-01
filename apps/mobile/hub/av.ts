import {onScopeDispose,ref,watch,type Ref} from 'vue';
import {avStateSchema,type HubAvState} from '../../../shared/hub/av-state';
import {readResponseBytes} from '../limited-response';
export {readResponseBytes as readAvBytes} from '../limited-response';
const empty=():HubAvState=>({version:1,media:{state:'loading'},volume:{state:'loading'}});
export function useHubAv(remote:{api(path:string,init?:RequestInit,maximum?:number):Promise<Response>},active:Readonly<Ref<boolean>>){
 const state=ref<HubAvState>(empty()),issue=ref('');let epoch=0,failures=0;
 let timer:ReturnType<typeof setTimeout>|undefined,request:AbortController|undefined;
 type ReadyMedia=Extract<HubAvState['media'],{state:'ready'}>;
 const identity=(media:ReadyMedia)=>JSON.stringify([media.session,media.item,media.title,media.artist,media.album]);
 let expected:{identity:string;playing:boolean;until:number}|undefined,fastUntil=0,disposed=false;
 async function poll(mark:number){
  if(mark!==epoch||!active.value)return;
  const abort=new AbortController();request=abort;const deadline=setTimeout(()=>abort.abort(),4500);
  try{
   const response=await remote.api('/api/hub/av',{signal:abort.signal},8192);if(!response.ok)throw new Error(response.status===404?'unsupported':response.status===403?'forbidden':'unavailable');
   const bytes=await readResponseBytes(response,8192),value=avStateSchema.parse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
   if(mark!==epoch)return;
   if(abort.signal.aborted)throw new Error('timeout');
   const item=response.headers.get('x-plumelink-media-item');
   if(value.media.state==='ready'&&item&&/^[a-f0-9]{32}$/.test(item))value.media.item=item;
   if(expected){
    if(value.media.state==='ready'&&identity(value.media)===expected.identity&&value.media.playing!==expected.playing&&Date.now()<expected.until){
     value.media.playing=expected.playing;
    }else{expected=undefined;fastUntil=0;}
   }
   state.value=value;issue.value='';failures=0;
  }catch(error){if(mark!==epoch)return;expected=undefined;fastUntil=0;state.value={version:1,media:{state:'unavailable'},volume:{state:'unavailable'}};issue.value=error instanceof Error&&['unsupported','forbidden'].includes(error.message)?error.message:'unavailable';failures++;}
  finally{clearTimeout(deadline);if(request===abort)request=undefined;}
  if(mark===epoch&&active.value)timer=setTimeout(()=>void poll(mark),failures?Math.min(30000,2000*2**Math.min(4,failures)):Date.now()<fastUntil?250:1000);
 }
 function refresh(playing?:boolean){
  if(disposed||!active.value)return;
  const media=state.value.media;
  fastUntil=Date.now()+1500;
  if(playing!==undefined&&media.state==='ready'){
   expected={identity:identity(media),playing,until:fastUntil};
   state.value={...state.value,media:{...media,playing}};
  }
  epoch++;clearTimeout(timer);request?.abort();void poll(epoch);
 }
 function reset(){expected=undefined;fastUntil=0;epoch++;clearTimeout(timer);request?.abort();request=undefined;state.value=empty();issue.value='';failures=0;if(active.value)void poll(epoch);}
 watch(active,reset,{immediate:true,flush:'sync'});onScopeDispose(()=>{disposed=true;epoch++;clearTimeout(timer);request?.abort();});
 return {state,issue,reset,refresh};
}
