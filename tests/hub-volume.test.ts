import {afterEach,expect,it,vi} from 'vitest';
import {effectScope,ref,nextTick} from 'vue';
import {useHubVolume} from '../apps/mobile/hub/volume';
import type {HubAvState} from '../shared/hub/av-state';
import type {Command} from '../shared/protocol';
afterEach(()=>vi.useRealTimers());
const endpoint='b'.repeat(32);
function setup(send: (command:Command)=>Promise<void>=async()=>{}){
 vi.useFakeTimers();const scope=effectScope(),active=ref(true),state=ref<HubAvState>({version:1,media:{state:'empty'},volume:{state:'ready',level:32,muted:false,endpoint}}),permission=ref(true),allowed=vi.fn(()=>permission.value),failed=vi.fn(),remote={send:vi.fn(send)};
 const control=scope.run(()=>useHubVolume(remote,state,active,allowed,failed))!;
 const input=(phase:string,level=50,gesture=1,widget='one',device=endpoint)=>control.input(widget,{phase,level,gesture,endpoint:device});
 return {scope,active,state,allowed,permission,failed,remote,control,input};
}
it('coalesces a burst into the newest final value without overlapping writes',async()=>{
 let finish!:()=>void;const s=setup(()=>new Promise(resolve=>finish=resolve));s.input('begin',10);for(let n=11;n<=90;n++)s.input('move',n);s.input('end',91);
 expect(s.remote.send).toHaveBeenCalledTimes(1);finish();await vi.advanceTimersByTimeAsync(100);expect(s.remote.send).toHaveBeenCalledTimes(2);expect(s.remote.send.mock.calls[1][0]).toEqual({type:'volume-set',endpoint,level:91});expect(s.control.busy.value).toBe(true);finish();await vi.advanceTimersByTimeAsync(0);expect(s.control.busy.value).toBe(false);expect(s.control.draft.value?.level).toBe(91);s.scope.stop();
});
it('limits sustained changes to ten writes per second and includes the release value',async()=>{
 const s=setup();s.input('begin',1);for(let n=2;n<=51;n++){await vi.advanceTimersByTimeAsync(20);s.input('move',n);}s.input('end',73);await vi.advanceTimersByTimeAsync(200);expect(s.remote.send.mock.calls.length).toBeLessThanOrEqual(12);expect(s.remote.send.mock.calls.at(-1)![0]).toMatchObject({level:73});expect(s.failed).not.toHaveBeenCalled();s.scope.stop();
});
it('reuses an already acknowledged value instead of sending duplicate release commands',async()=>{const s=setup();s.input('begin',50);await vi.advanceTimersByTimeAsync(0);s.input('end',50);await vi.advanceTimersByTimeAsync(150);expect(s.remote.send).toHaveBeenCalledTimes(1);expect(s.control.busy.value).toBe(false);s.scope.stop();});
it.each(['cancel','disconnect','endpoint','permission','dispose'])('drops queued writes after %s',async reason=>{
 let finish!:()=>void;const s=setup(()=>new Promise(resolve=>finish=resolve));s.input('begin',10);s.input('move',90);
 if(reason==='cancel')s.input('cancel');if(reason==='disconnect')s.active.value=false;if(reason==='endpoint')s.state.value={...s.state.value,volume:{state:'ready',level:22,muted:false,endpoint:'c'.repeat(32)}};if(reason==='permission'){s.allowed.mockReturnValue(false);s.input('end',91);}if(reason==='dispose')s.scope.stop();
 await nextTick();finish();await vi.advanceTimersByTimeAsync(500);expect(s.remote.send).toHaveBeenCalledTimes(1);expect(s.control.draft.value).toBeUndefined();s.scope.stop();
});
it('does not replay uncertain commands after a failed acknowledgement',async()=>{
 let reject!:(error:Error)=>void;const s=setup(()=>new Promise((_,fail)=>reject=fail));s.input('begin',20);s.input('move',80);s.input('end',90);reject(new Error('unknown'));await vi.advanceTimersByTimeAsync(10000);expect(s.remote.send).toHaveBeenCalledTimes(1);expect(s.failed).toHaveBeenCalledTimes(1);expect(s.control.busy.value).toBe(false);s.scope.stop();
});
it('isolates successive gestures while a previous command is still in flight',async()=>{
 let finish!:()=>void;const s=setup(()=>new Promise(resolve=>finish=resolve));s.input('begin',20);s.input('cancel');s.input('begin',60,2,'two');s.input('move',99,1);s.input('end',62,2,'two');finish();await vi.advanceTimersByTimeAsync(100);expect(s.remote.send.mock.calls[1][0]).toMatchObject({level:62});finish();await vi.advanceTimersByTimeAsync(0);expect(s.failed).not.toHaveBeenCalled();s.scope.stop();
});
it('rejects invalid and out-of-session slider events',async()=>{const s=setup();s.input('move',40);s.input('begin',-1);s.input('begin',101);s.input('begin',50,1,'one','c'.repeat(32));s.input('begin',Number.NaN);s.control.input('one',{phase:'begin',gesture:1.5,endpoint,level:30});await vi.advanceTimersByTimeAsync(1000);expect(s.remote.send).not.toHaveBeenCalled();s.scope.stop();});

it('releases ownership when input permission disappears with the finger still down',async()=>{
 const s=setup();try{
  s.input('begin',12);s.input('move',80);
  const old=s.control.bindingRevision.value;
  s.permission.value=false;s.permission.value=true;
  s.input('move',84);s.input('end',84);
  await vi.advanceTimersByTimeAsync(250);
  expect(s.control.bindingRevision.value).toBeGreaterThan(old);
  expect(s.control.busy.value).toBe(false);expect(s.control.draft.value).toBeUndefined();
  expect(s.remote.send.mock.calls.map(([c])=>c)).toEqual([{type:'volume-set',level:12,endpoint}]);
  s.input('begin',35,2);s.input('end',35,2);await vi.advanceTimersByTimeAsync(200);
  expect(s.remote.send).toHaveBeenCalledTimes(2);
 }finally{s.scope.stop();}
});
it('keeps a second slider from taking over an unfinished gesture on the same output',async()=>{
 const s=setup();try{
  s.input('begin',25);s.input('begin',88,1,'two');s.input('end',88,1,'two');
  expect(s.control.draft.value?.widget).toBe('one');
  s.input('end',36);await vi.advanceTimersByTimeAsync(280);
  s.input('begin',44,2,'two');s.input('end',44,2,'two');await vi.advanceTimersByTimeAsync(180);
  expect(s.remote.send.mock.calls.map(([cmd])=>cmd.type==='volume-set'?cmd.level:null)).toEqual([25,36,44]);
 }finally{s.scope.stop();}
});
it('sends the final level on time when the system clock moves backward mid-drag',async()=>{
 const s=setup();try{
  s.input('begin',20);await vi.advanceTimersByTimeAsync(1);
  vi.setSystemTime(Date.now()-3600000);
  s.input('end',32);await vi.advanceTimersByTimeAsync(200);
  expect(s.remote.send.mock.calls.at(-1)?.[0]).toEqual({type:'volume-set',level:32,endpoint});
  expect(s.control.busy.value).toBe(false);
 }finally{s.scope.stop();}
});
