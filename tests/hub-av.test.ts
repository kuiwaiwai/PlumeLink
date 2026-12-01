import {expect,it,vi,afterEach} from 'vitest';
import {effectScope,ref,nextTick} from 'vue';
import {avStateSchema} from '../shared/hub/av-state';
import {readAvBytes,useHubAv} from '../apps/mobile/hub/av';
const value=()=>({version:1,timestamp:1234,media:{state:'ready',session:'a'.repeat(32),app:'Player',title:'A track',artist:'Artist',album:'Album',playing:true,positionMs:12000,durationMs:240000,artwork:null,controls:{playpause:true,previous:false,next:true}},volume:{state:'ready',level:32,muted:false,endpoint:'b'.repeat(32)}});
const flush=async()=>{await vi.advanceTimersByTimeAsync(0);};
afterEach(()=>vi.useRealTimers());
it('validates actual media and device-bound absolute volume readings',()=>{expect(avStateSchema.safeParse(value()).success).toBe(true);const invalid=value();invalid.media.positionMs=240001;expect(avStateSchema.safeParse(invalid).success).toBe(false);const art=value();(art.media as {artwork:unknown}).artwork='https://example.com/image.png';expect(avStateSchema.safeParse(art).success).toBe(false);});
it('polls once for the visible board and stops after leaving',async()=>{vi.useFakeTimers();const active=ref(true),remote={api:vi.fn(async()=>Response.json(value()))},scope=effectScope();const av=scope.run(()=>useHubAv(remote,active))!;await flush();expect(av.state.value).toEqual(value());await vi.advanceTimersByTimeAsync(3100);expect(remote.api).toHaveBeenCalledTimes(4);active.value=false;await nextTick();await vi.advanceTimersByTimeAsync(10000);expect(remote.api).toHaveBeenCalledTimes(4);scope.stop();});
it('never overlaps requests and discards a reply from an old connection',async()=>{vi.useFakeTimers();let release!:(value:Response)=>void;const active=ref(true),remote={api:vi.fn(()=>new Promise<Response>(resolve=>release=resolve))},scope=effectScope();const av=scope.run(()=>useHubAv(remote,active))!;await flush();await vi.advanceTimersByTimeAsync(2000);expect(remote.api).toHaveBeenCalledTimes(1);active.value=false;await nextTick();release(Response.json(value()));await flush();expect(av.state.value.media.state).toBe('loading');scope.stop();});
it('backs off unsupported or failed sources and retains no stale metadata',async()=>{vi.useFakeTimers();const active=ref(true),remote={api:vi.fn(async()=>new Response('',{status:404}))},scope=effectScope();const av=scope.run(()=>useHubAv(remote,active))!;await flush();expect(av.issue.value).toBe('unsupported');expect(av.state.value.media.state).toBe('unavailable');await vi.advanceTimersByTimeAsync(3999);expect(remote.api).toHaveBeenCalledTimes(1);await vi.advanceTimersByTimeAsync(1);expect(remote.api).toHaveBeenCalledTimes(2);scope.stop();});
it('cancels oversized streaming responses without trusting a missing length header',async()=>{let cancelled=false;const stream=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new Uint8Array(8193));},cancel(){cancelled=true;}});await expect(readAvBytes(new Response(stream),8192)).rejects.toThrow('oversize');expect(cancelled).toBe(true);});
it('does not read when inactive or continue polling after disposal',async()=>{vi.useFakeTimers();const active=ref(false),remote={api:vi.fn(async()=>Response.json(value()))},scope=effectScope();scope.run(()=>useHubAv(remote,active));await flush();expect(remote.api).not.toHaveBeenCalled();active.value=true;await nextTick();await flush();expect(remote.api).toHaveBeenCalledTimes(1);scope.stop();await vi.advanceTimersByTimeAsync(30000);expect(remote.api).toHaveBeenCalledTimes(1);});

it('discards an overdue success, clears stale controls and resumes polling',async()=>{
 vi.useFakeTimers();
 const scope=effectScope(),active=ref(true);
 let release!:(r:Response)=>void;
 const api=vi.fn(async()=>Response.json(value())).mockResolvedValueOnce(Response.json(value()))
   .mockImplementationOnce(()=>new Promise<Response>(resolve=>release=resolve));
 try{
  const av=scope.run(()=>useHubAv({api},active))!;
  await vi.advanceTimersByTimeAsync(5600);release(Response.json(value()));await flush();
  expect(av.issue.value).toBe('unavailable');expect(av.state.value.media.state).toBe('unavailable');
  await vi.advanceTimersByTimeAsync(4000);
  expect(api).toHaveBeenCalledTimes(3);expect(av.issue.value).toBe('');expect(av.state.value.media.state).toBe('ready');
 }finally{scope.stop();}
});

it('accepts a valid media item header while reading older snapshots without one',async()=>{
 vi.useFakeTimers();const active=ref(true),item='f'.repeat(32);
 const api=vi.fn(async()=>Response.json(value())).mockResolvedValueOnce(Response.json(value(),{headers:{'x-plumelink-media-item':item}}));
 const scope=effectScope();const av=scope.run(()=>useHubAv({api},active))!;
 try{
  await flush();expect(av.state.value.media).toMatchObject({state:'ready',item});
  await vi.advanceTimersByTimeAsync(1000);expect(av.state.value.media).not.toHaveProperty('item');
 }finally{scope.stop();}
});

it('drops the previous media session across a same-turn permission change',async()=>{
 vi.useFakeTimers();const active=ref(true),scope=effectScope();
 const pending:Array<{signal?:AbortSignal|null;finish:(r:Response)=>void}>=[];
 const remote={api:(_p:string,init?:RequestInit)=>new Promise<Response>(finish=>pending.push({signal:init?.signal,finish}))};
 const av=scope.run(()=>useHubAv(remote,active))!;
 try{
  active.value=false;active.value=true;await nextTick();
  expect(pending[0].signal?.aborted).toBe(true);expect(pending).toHaveLength(2);
  const state=value();state.media.title='Current track';
  pending[1].finish(Response.json(state));await flush();pending[0].finish(Response.json(value()));await flush();
  expect(av.state.value.media).toMatchObject({state:'ready',title:'Current track'});
 }finally{scope.stop();}
});

it('shows acknowledged playback immediately, then yields to the PC or a new track',async()=>{
 vi.useFakeTimers();
 const scope=effectScope(),sample=value();
 const av=scope.run(()=>useHubAv({api:async()=>Response.json(sample)},ref(true)))!;
 try{
  await flush();
  av.refresh(false);
  expect(av.state.value.media).toMatchObject({playing:false});
  await vi.advanceTimersByTimeAsync(1000);
  expect(av.state.value.media).toMatchObject({playing:false});
  await vi.advanceTimersByTimeAsync(500);
  expect(av.state.value.media).toMatchObject({playing:true});
  av.refresh(false);
  sample.media.title='Next track';
  await vi.advanceTimersByTimeAsync(250);
  expect(av.state.value.media).toMatchObject({playing:true,title:'Next track'});
 }finally{scope.stop();}
});
