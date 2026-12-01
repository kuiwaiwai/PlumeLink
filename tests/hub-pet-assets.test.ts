import {afterEach,expect,it,vi} from 'vitest';
import {effectScope,ref} from 'vue';
import {useHubPetAssets} from '../apps/mobile/hub/pet-assets';
afterEach(()=>vi.useRealTimers());
function setup(apiBytes=vi.fn(async()=>new Uint8Array([1,2,3]))){
 vi.useFakeTimers();const scope=effectScope(),ids=ref(['a'.repeat(64),'a'.repeat(64)]),active=ref(true),cached=new Set<string>();
 const android={hasHubPetAsset:vi.fn((id:string)=>cached.has(id)),cacheHubPetAsset:vi.fn((id:string)=>cached.add(id))};
 scope.run(()=>useHubPetAssets(android,{apiBytes},ids,active));return {scope,ids,active,android,apiBytes};
}
it('fetches deduplicated originals separately from UI snapshots and reuses native disk cache',async()=>{
 const s=setup();await vi.advanceTimersByTimeAsync(10000);
 expect(s.apiBytes).toHaveBeenCalledExactlyOnceWith('/api/hub/pets/'+'a'.repeat(64),expect.anything(),20*1024*1024);
 expect(s.android.cacheHubPetAsset).toHaveBeenCalledExactlyOnceWith('a'.repeat(64),'AQID');
 s.active.value=false;s.active.value=true;await vi.advanceTimersByTimeAsync(0);
 expect(s.apiBytes).toHaveBeenCalledTimes(1);s.scope.stop();
});
it('discards an original arriving after leaving its page',async()=>{
 let release!:(bytes:Uint8Array<ArrayBuffer>)=>void;const s=setup(vi.fn(()=>new Promise(resolve=>release=resolve)));
 s.active.value=false;release(new Uint8Array([1]));await vi.advanceTimersByTimeAsync(0);
 expect(s.android.cacheHubPetAsset).not.toHaveBeenCalled();s.scope.stop();
});
it('retries failed transfers within bounds and stops on disposal',async()=>{
 const s=setup(vi.fn(async()=>{throw Error('offline');}));await vi.advanceTimersByTimeAsync(200000);
 expect(s.apiBytes).toHaveBeenCalledTimes(5);s.scope.stop();await vi.advanceTimersByTimeAsync(200000);
 expect(s.apiBytes).toHaveBeenCalledTimes(5);
});
