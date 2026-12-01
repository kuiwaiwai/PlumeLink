import {afterEach,expect,it,vi} from 'vitest';
import {effectScope,ref} from 'vue';
import {useHubDeviceExchange} from '../apps/mobile/hub/device-exchange';
import type {HubLibrary} from '../shared/hub/library';
afterEach(()=>vi.useRealTimers());
it('uploads cached assets in bounded chunks and stops polling when closed',async()=>{
 vi.useFakeTimers();const scope=effectScope(),active=ref(true),id='a'.repeat(64),job='b'.repeat(16),library=ref<HubLibrary>({version:1,revision:0,plans:[]});let offset=0;
 const api=vi.fn(async(path:string,init?:RequestInit)=>{if(path==='/api/hub/exchange')return Response.json(offset<700000?{id:job,action:'asset',asset:{id,kind:'image'},offset}:{});if(init?.method==='PUT'){const bytes=init.body as Uint8Array;expect(bytes.length).toBeLessThanOrEqual(256*1024);offset+=bytes.length;}return Response.json({ok:true});});
 const android={getHubAssetInfo:vi.fn(()=>JSON.stringify({size:700000})),readHubAssetChunk:vi.fn((_kind:string,_id:string,_offset:number,length:number)=>Buffer.alloc(length,42).toString('base64'))};scope.run(()=>useHubDeviceExchange(android,{api},library,active));await vi.advanceTimersByTimeAsync(500);expect(offset).toBe(700000);expect(android.getHubAssetInfo).toHaveBeenCalledTimes(1);active.value=false;const calls=api.mock.calls.length;await vi.advanceTimersByTimeAsync(10000);expect(api).toHaveBeenCalledTimes(calls);scope.stop();
});
it('reports a missing cache asset instead of importing an incomplete layout',async()=>{vi.useFakeTimers();const scope=effectScope(),api=vi.fn(async(path:string)=>Response.json(path==='/api/hub/exchange'?{id:'b'.repeat(16),action:'asset',asset:{kind:'image',id:'a'.repeat(64)},offset:0}:{}));scope.run(()=>useHubDeviceExchange({getHubAssetInfo:()=>'',readHubAssetChunk:()=>''},{api},ref({version:1,revision:0,plans:[]}),ref(true)));await vi.advanceTimersByTimeAsync(1);expect(api.mock.calls.some(([path])=>path.endsWith('/error'))).toBe(true);scope.stop();});
