import {afterEach,expect,it,vi} from 'vitest';
import {effectScope,nextTick,ref} from 'vue';
import type {HubAvState} from '../shared/hub/av-state';
import {useHubArtwork} from '../apps/mobile/hub/artwork';
afterEach(()=>vi.useRealTimers());
function setup(api=vi.fn(async()=>new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/png'}}))){vi.useFakeTimers();const scope=effectScope(),active=ref(true),state=ref<HubAvState>({version:1,media:{state:'ready',session:'a'.repeat(32),title:'Track',app:'Player',artist:'',album:'',playing:true,positionMs:null,durationMs:null,controls:{next:true,previous:true,playpause:true},artwork:'c'.repeat(32)},volume:{state:'unavailable'}}),android={cacheHubArtwork:vi.fn(),clearHubArtwork:vi.fn()};scope.run(()=>useHubArtwork(android, {api},state,active));return {scope,active,state,android,api};}
it('fetches a cover once per content key outside the UI snapshot',async()=>{const s=setup();await vi.advanceTimersByTimeAsync(0);expect(s.api).toHaveBeenCalledWith('/api/hub/artwork/'+'c'.repeat(32),expect.anything(),262144);expect(s.android.cacheHubArtwork).toHaveBeenCalledWith('c'.repeat(32),'AQID');s.state.value={...s.state.value,timestamp:123};await nextTick();expect(s.api).toHaveBeenCalledTimes(1);s.active.value=false;await nextTick();expect(s.android.clearHubArtwork).toHaveBeenCalled();s.scope.stop();});
it('discards old artwork after the session leaves the foreground',async()=>{let release!:(response:Response)=>void;const s=setup(vi.fn(()=>new Promise(resolve=>release=resolve)));s.active.value=false;await nextTick();release(new Response(new Uint8Array([1]),{headers:{'content-type':'image/png'}}));await vi.advanceTimersByTimeAsync(0);expect(s.android.cacheHubArtwork).not.toHaveBeenCalled();s.scope.stop();});
it('bounds retries for invalid images and cancels retry timers on disposal',async()=>{const s=setup(vi.fn(async()=>new Response('not an image',{headers:{'content-type':'text/html'}})));await vi.advanceTimersByTimeAsync(60000);expect(s.api).toHaveBeenCalledTimes(4);expect(s.android.cacheHubArtwork).not.toHaveBeenCalled();s.scope.stop();await vi.advanceTimersByTimeAsync(60000);expect(s.api).toHaveBeenCalledTimes(4);});

it('clears decoded covers when the server withdraws a cover or denies media access',async()=>{
 const s=setup();
 try{
  await vi.advanceTimersByTimeAsync(0);
  const ready=s.state.value.media;
  if(ready.state!=='ready')throw new Error('expected ready media');
  s.state.value.media={...ready,artwork:null};
  await nextTick();
  expect(s.android.clearHubArtwork).toHaveBeenCalledTimes(1);
  s.state.value.media=ready;
  await nextTick();
  s.state.value.media={state:'unavailable'};
  await nextTick();
  expect(s.android.clearHubArtwork).toHaveBeenCalledTimes(2);
 }finally{s.scope.stop();}
});

it('recovers from an empty cover and ignores a previous track arriving during the retry',async()=>{
 let release!:(r:Response)=>void;
 const reply=(bytes:number[])=>new Response(new Uint8Array(bytes),{headers:{'content-type':'image/png'}});
 const api=vi.fn(async()=>reply([7])).mockResolvedValueOnce(reply([]))
   .mockImplementationOnce(()=>new Promise<Response>(resolve=>release=resolve));
 const s=setup(api);
 try{
  await vi.advanceTimersByTimeAsync(5000);expect(api).toHaveBeenCalledTimes(2);
  const media=s.state.value.media;if(media.state!=='ready')throw Error('fixture');
  s.state.value.media={...media,artwork:'f'.repeat(32)};await nextTick();release(reply([9]));
  await vi.advanceTimersByTimeAsync(60000);
  expect(s.android.cacheHubArtwork).toHaveBeenCalledExactlyOnceWith('f'.repeat(32),'Bw==');
 }finally{s.scope.stop();}
});

it('discards in-flight cover bytes even if the same artwork becomes visible immediately',async()=>{
 let release!:(response:Response)=>void;
 const png=(byte:number)=>new Response(new Uint8Array([byte]),{headers:{'content-type':'image/png'}});
 const api=vi.fn(async()=>png(2)).mockImplementationOnce(()=>new Promise<Response>(resolve=>release=resolve));
 const s=setup(api);
 try{
  s.active.value=false;s.active.value=true;
  await vi.advanceTimersByTimeAsync(0);
  release(png(1));await vi.advanceTimersByTimeAsync(0);
  expect(s.android.cacheHubArtwork).toHaveBeenCalledExactlyOnceWith('c'.repeat(32),'Ag==');
 }finally{s.scope.stop();}
});
