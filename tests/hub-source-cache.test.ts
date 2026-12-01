import {expect,it,vi} from 'vitest';
import {assetSourceCache} from '../apps/desktop-ui/composables/asset-source-cache';
it('bounds retained source bytes, deduplicates reads and evicts failed requests',async()=>{
 const cache=assetSourceCache(4,30),load=vi.fn(async()=>'1234567890');expect(await cache.read('a',load)).toBe('1234567890');await cache.read('a',load);expect(load).toHaveBeenCalledTimes(1);await cache.read('b',load);await cache.read('a',load);expect(load).toHaveBeenCalledTimes(3);
 await expect(cache.read('bad',async()=>{throw Error('offline');})).rejects.toThrow();await expect(cache.read('bad',async()=>'ok')).resolves.toBe('ok');
});
