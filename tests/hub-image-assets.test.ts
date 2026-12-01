import {afterEach,expect,it,vi} from 'vitest';
import {effectScope,ref} from 'vue';
import {useHubImageAssets} from '../apps/mobile/hub/image-assets';
afterEach(()=>vi.useRealTimers());
function setup(apiBytes=vi.fn(async()=>new Uint8Array([1,2,3]))){
 vi.useFakeTimers();const scope=effectScope(),ids=ref(['a'.repeat(64),'a'.repeat(64)]),active=ref(true),cached=new Set<string>();
 const android={hasHubImageAsset:vi.fn((id:string)=>cached.has(id)),cacheHubImageAsset:vi.fn((id:string)=>cached.add(id)),failHubImageAsset:vi.fn()};
 scope.run(()=>useHubImageAssets(android,{apiBytes},ids,active));return {scope,ids,active,android,apiBytes,cached};
}
it('fetches deduplicated originals separately from UI snapshots and reuses native disk cache',async()=>{
 const s=setup();await vi.advanceTimersByTimeAsync(10000);
 expect(s.apiBytes).toHaveBeenCalledExactlyOnceWith('/api/hub/images/'+'a'.repeat(64),expect.anything(),7*1024*1024/2);
 expect(s.android.cacheHubImageAsset).toHaveBeenCalledExactlyOnceWith('a'.repeat(64),'AQID');
 s.active.value=false;s.active.value=true;await vi.advanceTimersByTimeAsync(0);
 expect(s.apiBytes).toHaveBeenCalledTimes(1);s.scope.stop();
});
it('discards an original arriving after leaving its page',async()=>{
 let release!:(bytes:Uint8Array<ArrayBuffer>)=>void;const s=setup(vi.fn(()=>new Promise(resolve=>release=resolve)));
 s.active.value=false;release(new Uint8Array([1]));await vi.advanceTimersByTimeAsync(0);
 expect(s.android.cacheHubImageAsset).not.toHaveBeenCalled();s.scope.stop();
});
it('refetches a cached image invalidated during native decoding',async()=>{
 const s=setup();await vi.advanceTimersByTimeAsync(10000);const id='b'.repeat(64);s.cached.add(id);s.ids.value=[id];s.cached.delete(id);await vi.advanceTimersByTimeAsync(3500);expect(s.apiBytes).toHaveBeenCalledTimes(2);expect(s.android.cacheHubImageAsset).toHaveBeenLastCalledWith(id,'AQID');s.scope.stop();
});
it('retries failed transfers within bounds and stops on disposal',async()=>{
 const s=setup(vi.fn(async()=>{throw Error('offline');}));await vi.advanceTimersByTimeAsync(200000);
 expect(s.apiBytes).toHaveBeenCalledTimes(5);expect(s.android.failHubImageAsset).toHaveBeenCalledExactlyOnceWith('a'.repeat(64));s.scope.stop();await vi.advanceTimersByTimeAsync(200000);
 expect(s.apiBytes).toHaveBeenCalledTimes(5);
});
it('writes large images in bounded chunks and commits only complete uploads',async()=>{
 const bytes=Uint8Array.from({length:700000},(_,i)=>i%251),s=setup(vi.fn(async()=>bytes)),chunks:Uint8Array[]=[];
 const bridge=Object.assign(s.android,{beginHubImageAsset:vi.fn(()=> 'upload'),appendHubImageAsset:vi.fn((_token:string,encoded:string)=>{chunks.push(Buffer.from(encoded,'base64'));return true;}),finishHubImageAsset:vi.fn(()=>{s.cached.add('a'.repeat(64));return true;}),cancelHubImageAsset:vi.fn()});
 await vi.advanceTimersByTimeAsync(10000);expect(chunks).toHaveLength(3);expect(chunks.every(chunk=>chunk.length<=256*1024)).toBe(true);expect(Buffer.concat(chunks).equals(Buffer.from(bytes))).toBe(true);expect(bridge.finishHubImageAsset).toHaveBeenCalledOnce();expect(bridge.cancelHubImageAsset).toHaveBeenCalledWith('upload');s.scope.stop();
});
it('cancels a partial upload when its page is left, without committing it',async()=>{
 const s=setup(vi.fn(async()=>new Uint8Array(700000)));
 const bridge=Object.assign(s.android,{beginHubImageAsset:vi.fn(()=> 'upload'),appendHubImageAsset:vi.fn(()=>{s.active.value=false;return true;}),finishHubImageAsset:vi.fn(()=>true),cancelHubImageAsset:vi.fn()});
 await vi.advanceTimersByTimeAsync(10000);expect(bridge.finishHubImageAsset).not.toHaveBeenCalled();expect(bridge.cancelHubImageAsset).toHaveBeenCalledWith('upload');s.scope.stop();
});
