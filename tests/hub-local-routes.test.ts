import {afterEach, expect, it, vi} from 'vitest';
import {effectScope, ref} from 'vue';
import {useHubLocal} from '../apps/mobile/hub/local';
import {newWidget} from '../shared/hub/model';
import {widgetOptions} from '../shared/hub/options';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

const pcA='a'.repeat(24), pcB='b'.repeat(24), id='plan:widget';
const item={id:'task',text:'Task',done:false};
const options=widgetOptions(newWidget('timer','Focus'));
function setup(){
 vi.useFakeTimers();
 const records=new Map<string,string>(), origins=new Map<string,Map<string,string>>();
 let fail=false;
 function open(origin:string, pc=pcA, native=true){
  const web=origins.get(origin) ?? new Map<string,string>();
  origins.set(origin,web);
  vi.stubGlobal('localStorage',{getItem:(key:string)=>web.get(key)??null,setItem:(key:string,value:string)=>web.set(key,value),removeItem:(key:string)=>web.delete(key)});
  const scope=effectScope(), bridge={
   getHubLocalState:()=>records.get(pc)||'',
   saveHubLocalState:(value:string)=>{if(fail)return false;records.set(pc,value);return true;},
  };
  const local=scope.run(()=>useHubLocal(pc,ref(true),undefined,undefined,native?bridge:undefined))!;
  return {local,web,close:()=>scope.stop()};
 }
 return {open,records,setFailure:(v:boolean)=>{fail=v;}};
}

it('restores checklist and running or paused timers across origins and isolates paired computers',async()=>{
 const s=setup(), wifi=s.open('lan');
 wifi.local.toggle(id,item);wifi.local.toggleTimer(id,options);wifi.close();
 await vi.advanceTimersByTimeAsync(2400);
 const usb=s.open('usb');
 expect(usb.local.checked(id,item)).toBe(true);
 expect(usb.local.timer(id,options)).toMatchObject({running:true,remaining:1497600});
 usb.local.toggleTimer(id,options);usb.close();
 const other=s.open('usb',pcB);
 expect(other.local.checked(id,item)).toBe(false);
 expect(other.local.timer(id,options).running).toBe(false);other.close();
 await vi.advanceTimersByTimeAsync(5000);
 const port=s.open('newPort');expect(port.local.timer(id,options)).toMatchObject({running:false,remaining:1497600});port.close();
});
it('imports populated legacy storage after an unused route without resurrecting deleted tasks',()=>{
 const s=setup(), old=s.open('lan',pcA,false);old.local.toggle(id,item);old.close();
 const unused=s.open('usb',pcA,false);unused.close();s.open('usb').close();
 expect(s.records.size).toBe(0);
 const restored=s.open('lan');expect(restored.local.checked(id,item)).toBe(true);restored.close();
 expect(restored.web.size).toBe(0);
 const usb=s.open('usb');usb.local.retain(new Set());usb.close();
 const lan=s.open('lan');expect(lan.local.checked(id,item)).toBe(false);lan.close();
});
it('retries a failed native save and prefers newer edits from another origin',()=>{
 const s=setup(), first=s.open('lan');first.local.toggle(id,item);first.close();
 s.setFailure(true);const failed=s.open('lan');failed.local.toggle(id,item);failed.close();
 s.setFailure(false);const retry=s.open('lan');expect(retry.local.checked(id,item)).toBe(false);retry.close();
 expect(retry.web.size).toBe(0);
 s.setFailure(true);const stale=s.open('lan');stale.local.toggle(id,item);stale.close();
 s.setFailure(false);const usb=s.open('usb');usb.local.resetTimer(id,options);usb.close();
 const current=s.open('lan');expect(current.local.checked(id,item)).toBe(false);current.close();
});
