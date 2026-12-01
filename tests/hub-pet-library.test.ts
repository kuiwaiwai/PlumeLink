import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {createHash} from 'node:crypto';
vi.mock('../apps/desktop-ui/bridge',()=>({invokeWithTimeout:vi.fn(async(_command:string,args:{action:string;source:string;id:string})=>{
 if(args.action==='read')return {source:sheet};
 return {id:createHash('sha256').update(args.source).digest('hex'),width:1536,height:args.source===sheet?2288:1872,version:args.source===sheet?2:1};
})}));
let values:Map<string,string>;
beforeEach(()=>{vi.resetModules();values=new Map();vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)});});
afterEach(()=>vi.unstubAllGlobals());
const sheet='data:image/webp;base64,AA==';
it('protects unused library companions and recoverable asset references during cleanup',async()=>{
 const {petLibraryAssetReferences}=await import('../apps/desktop-ui/composables/usePetLibrary');const id='a'.repeat(64);values.set('plumelink-pet-library',JSON.stringify({version:1,pets:[{id,asset:id,name:'Unused'}]}));expect(petLibraryAssetReferences()).toEqual([{kind:'pet',id}]);values.set('plumelink-pet-library','{"broken":true,"asset":"'+id+'"');expect(petLibraryAssetReferences()).toEqual([{kind:'pet',id}]);
});
it('deduplicates original assets and persists only metadata and thumbnails',async()=>{
 const first=await import('../apps/desktop-ui/composables/usePetLibrary');
 const library=first.usePetLibrary();
 const item=await library.add('Companion',sheet,2);
 expect(item?.version).toBe(2);expect(item?.width).toBe(1536);expect(item?.sheet).toBeUndefined();
 expect(values.get('plumelink-pet-library')).not.toContain('base64');
 expect(await library.add('Other name',sheet,2)).toEqual(item);
 expect(library.entries.value).toHaveLength(1);
 expect(await first.readPetAsset(item!.id)).toBe(sheet);
 vi.resetModules();
 const reloaded=(await import('../apps/desktop-ui/composables/usePetLibrary')).usePetLibrary();
 expect(reloaded.entries.value).toEqual([item]);
 expect(reloaded.remove(item!.id)).toBe(true);
 expect(reloaded.entries.value).toHaveLength(0);
});
it('keeps the imported asset usable in the widget if library metadata cannot be saved',async()=>{
 const library=(await import('../apps/desktop-ui/composables/usePetLibrary')).usePetLibrary();
 const original=await library.add('First',sheet,2),saved=[...values.values()][0];
 vi.stubGlobal('localStorage',{getItem:()=>saved,setItem:()=>{throw new Error('quota');}});
 expect(await library.add('Second','data:image/png;base64,AQ==',1)).toHaveProperty('asset');
 expect(library.issue.value).toBe(true);expect(library.entries.value).toEqual([original]);
 expect([...values.values()][0]).toBe(saved);
});
it('preserves an unreadable library while allowing original artwork to be applied',async()=>{
 values.set('plumelink-pet-library','invalid');
 const library=(await import('../apps/desktop-ui/composables/usePetLibrary')).usePetLibrary();
 expect(library.issue.value).toBe(true);
 expect(await library.add('First',sheet,2)).toHaveProperty('asset');
 expect(values.get('plumelink-pet-library')).toBe('invalid');
});
it('retains old inline characters without silently upgrading or recompressing them',async()=>{
 const legacy={id:'a'.repeat(64),name:'Legacy',sheet,version:1};
 values.set('plumelink-pet-library',JSON.stringify({version:1,pets:[legacy]}));
 const library=(await import('../apps/desktop-ui/composables/usePetLibrary')).usePetLibrary();
 expect(library.entries.value).toEqual([legacy]);expect(library.issue.value).toBe(false);
});
