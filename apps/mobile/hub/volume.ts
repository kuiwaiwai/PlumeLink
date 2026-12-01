import {computed,onScopeDispose,ref,watch,type Ref} from 'vue';
import type {Command} from '../../../shared/protocol';
import type {HubAvState} from '../../../shared/hub/av-state';
type Draft={widget:string;gesture:number;endpoint:string;level:number;final:boolean;generation:number};
export function useHubVolume(remote:{send(command:Command):Promise<void>},state:Readonly<Ref<HubAvState>>,active:Readonly<Ref<boolean>>,allowed:(command:Command)=>boolean,failed:()=>void,refresh?:()=>void){
 const bindingRevision=ref(0),draft=ref<Draft>(),tracking=ref(false),sending=ref(false),queued=ref(false);let pending:Draft|undefined,epoch=0,lastSent=-Infinity,lastAck:Draft|undefined,disposed=false;
 let timer:ReturnType<typeof setTimeout>|undefined,settled:ReturnType<typeof setTimeout>|undefined;
 const command=(value:Draft):Command=>({type:'volume-set',level:value.level,endpoint:value.endpoint});
 const usable=(value:Draft)=>!disposed&&active.value&&value.generation===epoch&&state.value.volume.state==='ready'&&state.value.volume.endpoint===value.endpoint&&allowed(command(value));
 function cancel(){epoch++;clearTimeout(timer);clearTimeout(settled);pending=undefined;queued.value=false;tracking.value=false;draft.value=undefined;lastAck=undefined;}
 function invalidate(){
  cancel();
  bindingRevision.value++;
 }
 function settle(value:Draft){if(!usable(value)||tracking.value||pending)return;refresh?.();clearTimeout(settled);settled=setTimeout(()=>{if(draft.value?.generation===value.generation&&!tracking.value&&!pending&&!sending.value)draft.value=undefined;},2500);}
 async function drain(){
  clearTimeout(timer);if(sending.value||!pending)return;
  const value=pending;if(!usable(value)){cancel();return;}
  const delay=100-(performance.now()-lastSent);if(delay>0){timer=setTimeout(()=>void drain(),delay);return;}
  pending=undefined;queued.value=false;
  if(lastAck&&lastAck.generation===value.generation&&lastAck.level===value.level){if(value.final)settle(value);return;}
  sending.value=true;lastSent=performance.now();
  try{await remote.send(command(value));if(usable(value)){lastAck=value;if(value.final)settle(value);}}
  catch{if(!disposed&&value.generation===epoch){invalidate();failed();}}
  finally{sending.value=false;if(pending)void drain();}
 }
 function input(widget:string,event:unknown){
  if(!event||typeof event!=='object')return;const value=event as {phase?:unknown;gesture?:unknown;endpoint?:unknown;level?:unknown};
  if(!['begin','move','end','cancel'].includes(value.phase as string)||!Number.isSafeInteger(value.gesture)||(value.gesture as number)<1)return;
  if(value.phase==='begin'){
   if(!active.value||state.value.volume.state!=='ready'||value.endpoint!==state.value.volume.endpoint)return;
   if(tracking.value&&draft.value?.widget!==widget)return;
   cancel();draft.value={widget,gesture:value.gesture as number,endpoint:value.endpoint as string,level:state.value.volume.level,final:false,generation:epoch};tracking.value=true;
  }
  const current=draft.value;if(!current||current.widget!==widget||current.gesture!==value.gesture||current.endpoint!==value.endpoint)return;
  if(value.phase==='cancel'){cancel();return;}
  if(!usable(current)||!Number.isInteger(value.level)||(value.level as number)<0||(value.level as number)>100){cancel();return;}
  if(value.phase!=='begin'&&!tracking.value)return;
  const next={...current,level:value.level as number,final:value.phase==='end'};draft.value=next;pending=next;queued.value=true;if(next.final)tracking.value=false;void drain();
 }
 const endpoint=computed(()=>state.value.volume.state==='ready'?state.value.volume.endpoint:'');
 const permitted=computed(()=>{
  const volume=state.value.volume;
  return volume.state==='ready'&&allowed({type:'volume-set',level:volume.level,endpoint:volume.endpoint});
 });
 watch([active,endpoint,permitted],invalidate,{flush:'sync'});
 watch(()=>state.value.volume,value=>{if(value.state==='ready'&&draft.value&&!tracking.value&&!pending&&!sending.value&&value.endpoint===draft.value.endpoint&&value.level===draft.value.level){clearTimeout(settled);draft.value=undefined;}},{flush:'sync'});
 onScopeDispose(()=>{disposed=true;cancel();});
 return {input,cancel,invalidate,bindingRevision,draft,tracking,busy:computed(()=>tracking.value||sending.value||queued.value)};
}
