import {onScopeDispose,ref,watch,type Ref} from 'vue';
import {storage} from '../storage';
import type {ResolvedWidgetOptions} from '../../../shared/hub/options';
import type {AndroidBridge} from '../native/bridge';

type LocalBridge = Pick<AndroidBridge, 'getHubLocalState' | 'saveHubLocalState'>;

function localRecord(computer:string, bridge?:LocalBridge) {
 const key='plumelink-hub-local-'+computer.slice(0,96);
 const native=/^[a-f0-9]{24}$/.test(computer) && bridge?.getHubLocalState && bridge?.saveHubLocalState ? bridge : undefined;
 let committed=native?.getHubLocalState?.() || '';
 const legacy=storage.getItem(key);
 const pendingBase=storage.getItem(key+'-base');
 const initial=(legacy && pendingBase===committed ? legacy : committed || legacy) || '';
 let shadow=legacy!==null || pendingBase!==null;
 function clearShadow(){
  if(shadow){storage.removeItem(key);storage.removeItem(key+'-base');shadow=false;}
 }
 if(native && committed && pendingBase!==committed)clearShadow();
 return {initial,write(value:string,empty:boolean,hadItems:boolean){
  if(!native){storage.setItem(key,value);return;}
  if(!committed && empty && !hadItems){clearShadow();return;}
  if(value===committed){clearShadow();return;}
  if(native.saveHubLocalState!(value)){
   committed=value;clearShadow();
  }else{
   storage.setItem(key+'-base',committed);storage.setItem(key,value);shadow=true;
  }
 }};
}

type Timer={remaining:number;total:number;end:number;rest:boolean};
export function useHubLocal(computer:string,visible:Readonly<Ref<boolean>>,monotonic:()=>number=()=>performance.now(),displayed?:Readonly<Ref<readonly string[]>>,bridge?:LocalBridge){
 const record=localRecord(computer,bridge),origin=Date.now(),started=monotonic(),clock=ref(origin),revision=ref(0);
 let lastSample=started;const now=()=>{const sample=monotonic();if(Number.isFinite(sample)&&sample>=lastSample)lastSample=sample;return origin+lastSample-started;};
 let done:Record<string,boolean>={},timers:Record<string,Timer>={};
 try{const saved=JSON.parse(record.initial||'{}');for(const [id,value] of Object.entries(saved.done||{}).slice(0,32768))if(typeof value==='boolean')done[id]=value;for(const [id,value] of Object.entries(saved.timers||{}).slice(0,2048)){const v=value as Timer;if(v&&Number.isFinite(v.remaining)&&v.remaining>=0&&v.remaining<=10800000&&Number.isFinite(v.total)&&v.total>0&&v.total<=10800000&&Number.isFinite(v.end)&&v.end>=0&&typeof v.rest==='boolean')timers[id]=v;}}catch{}
 const hadItems=Object.keys(done).length>0||Object.keys(timers).length>0;
 let tick:ReturnType<typeof setTimeout>|undefined,disposed=false;
 function schedule(at:number){
  clearTimeout(tick);
  if(disposed||!visible.value)return;
  const ids=displayed?.value??Object.keys(timers);
  for(const id of ids){
   const remaining=(timers[id]?.end??0)-at;
   if(remaining>0){tick=setTimeout(refreshClock,Math.ceil(remaining%1000||1000));break;}
  }
 }
 function refreshClock(){clock.value=now();schedule(clock.value);}
 function save(){
  const at=now(),wall=Date.now(),saved:Record<string,Timer>={};
  for(const [id,timer] of Object.entries(timers))saved[id]={...timer,end:timer.end?Math.max(1,wall+(timer.end-at)):0};
  record.write(JSON.stringify({done,timers:saved}),!Object.keys(done).length&&!Object.keys(saved).length,hadItems);
  revision.value++;clock.value=at;schedule(at);
 }
 watch(visible,(shown,wasShown)=>{if(!shown&&wasShown)save();else refreshClock();},{immediate:true});
 if(displayed)watch(displayed,refreshClock);
 onScopeDispose(()=>{disposed=true;clearTimeout(tick);save();});
 function timer(id:string,options:ResolvedWidgetOptions,at=clock.value){revision.value;let v=timers[id]||{remaining:options.timerMinutes*60000,total:options.timerMinutes*60000,end:0,rest:false};
  if(v.end>0&&v.end<=at){v={remaining:0,total:v.total,end:0,rest:v.rest};if(options.timerAutoBreak&&!v.rest){const duration=options.timerBreakMinutes*60000,end=timers[id].end+duration;v={remaining:Math.max(0,end-at),total:duration,end:end>at?end:0,rest:true};}timers[id]=v;queueMicrotask(()=>{if(!disposed)save();});}
  return {remaining:v.end?Math.max(0,v.end-at):v.remaining,total:v.total,running:v.end>at,rest:v.rest};
 }
 return {checked(id:string,item:{id:string;text:string;done:boolean}){revision.value;return done[id+':'+item.id]??done[id+':'+item.id+':'+item.text]??item.done;},toggle(id:string,item:{id:string;text:string;done:boolean}){const itemKey=id+':'+item.id;done[itemKey]=!(done[itemKey]??done[itemKey+':'+item.text]??item.done);delete done[itemKey+':'+item.text];save();},timer,
 toggleTimer(id:string,options:ResolvedWidgetOptions,expected?:{running:boolean;rest:boolean}){
  const at=now(),state=timer(id,options,at);
  if(expected&&(expected.running!==state.running||expected.rest!==state.rest))return;
  const remaining=state.remaining||options.timerMinutes*60000;
  timers[id]={remaining,total:state.remaining?state.total:remaining,end:state.running?0:at+remaining,rest:state.remaining?state.rest:false};save();
 },
 resetTimer(id:string,options:ResolvedWidgetOptions){timers[id]={remaining:options.timerMinutes*60000,total:options.timerMinutes*60000,end:0,rest:false};save();},
 retain(ids:ReadonlySet<string>,items?:ReadonlyMap<string,ReadonlySet<string>>){const legacy=new Map<string,string>();for(const id of ids){const widget=id.slice(id.lastIndexOf(':')+1);if(!legacy.has(widget))legacy.set(widget,id);}for(const id of Object.keys(timers)){const mapped=legacy.get(id);if(mapped){timers[mapped]=timers[id];delete timers[id];}else if(!ids.has(id))delete timers[id];}for(const id of Object.keys(done)){const prefix=id.split(':').slice(0,2).join(':'),mapped=legacy.get(id.slice(0,16));if(ids.has(prefix)){const stable=id.split(':').slice(0,3).join(':');if(stable!==id){if(done[stable]===undefined)done[stable]=done[id];delete done[id];}}else if(mapped){const stable=mapped+':'+id.split(':')[1];if(done[stable]===undefined)done[stable]=done[id];delete done[id];}else delete done[id];}if(items)for(const id of Object.keys(done)){const parts=id.split(':');if(!items.get(parts.slice(0,2).join(':'))?.has(parts[2]))delete done[id];}save();},
 format(ms:number){const seconds=Math.ceil(ms/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}};
}
