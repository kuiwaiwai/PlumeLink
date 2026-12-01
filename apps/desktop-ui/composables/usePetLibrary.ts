import {assetSourceCache} from './asset-source-cache';
import { z } from 'zod';
import { computed, ref } from 'vue';
import { invokeWithTimeout } from '../bridge';
const key='plumelink-pet-library';
export function petLibraryAssetReferences(){
 try{return [...new Set([...(localStorage.getItem(key)||'').matchAll(/"(?:asset|id)"\s*:\s*"([a-f0-9]{64})"/g)].map(match=>match[1]))].map(id=>({kind:'pet',id}));}catch{return [];}
}
const image=z.string().max(90000).regex(/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+=*$/);
const petSchema=z.object({
 id:z.string().regex(/^[a-f0-9]{64}$/),
 name:z.string().trim().min(1).max(48).refine(name=>!/[\x00-\x1f\x7f]/.test(name)),
 sheet:image.optional(),
 asset:z.string().regex(/^[a-f0-9]{64}$/).optional(),
 width:z.number().int().min(384).max(1536).optional(),
 height:z.number().int().min(1).max(2288).optional(),
 thumbnail:image.optional(),
 version:z.union([z.literal(1),z.literal(2)]),
}).strict().refine(pet=>pet.asset?pet.asset===pet.id&&!!pet.width&&!!pet.height&&!pet.sheet:!!pet.sheet);
const librarySchema=z.object({version:z.literal(1),pets:z.array(petSchema).max(32)}).strict().refine(value=>new Set(value.pets.map(pet=>pet.id)).size===value.pets.length);
export type PetLibraryEntry=z.infer<typeof petSchema>;
type AssetInfo={id:string;width:number;height:number;version:1|2;mime:string;size:number};
export function parsePetLibrary(value:string){
 try{return librarySchema.parse(JSON.parse(value));}catch{return null;}
}
const entries=ref<PetLibraryEntry[]>([]);
let initialized=false,readable=true;
const storageIssue=ref(false);
const sources=assetSourceCache(8,32*1024*1024);
export function readPetAsset(id:string){return sources.read(id,()=>invokeWithTimeout<{source:string}>('pet_asset_action',{action:'read',id}).then(result=>result.source));}
export function usePetLibrary(){
 const issue=storageIssue;
 if(!initialized){
  initialized=true;
  try{
   const saved=localStorage.getItem(key);
   if(saved){const parsed=parsePetLibrary(saved);if(parsed)entries.value=parsed.pets;else{issue.value=true;readable=false;}}
  }catch{issue.value=true;readable=false;}
 }
 function persist(pets:PetLibraryEntry[]){
  if(!readable){issue.value=true;return false;}
  const next=librarySchema.safeParse({version:1,pets});
  if(!next.success){issue.value=true;return false;}
  try{localStorage.setItem(key,JSON.stringify(next.data));entries.value=next.data.pets;issue.value=false;return true;}
  catch{issue.value=true;return false;}
 }
 async function add(name:string,source:string,_version:1|2,thumbnail?:string){
  const info=await invokeWithTimeout<AssetInfo>('pet_asset_action',{action:'put',source});
  const existing=entries.value.find(pet=>pet.asset===info.id);
  if(existing)return existing;
  const entry:PetLibraryEntry={id:info.id,asset:info.id,width:info.width,height:info.height,version:info.version,
   name:name.replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,48).replace(/[\uD800-\uDBFF]$/,'')||'Companion',...(thumbnail?{thumbnail}:{})};
  persist([...entries.value,entry]);
  return entry;
 }
 function remove(id:string){return persist(entries.value.filter(pet=>pet.id!==id));}
 return {entries:computed(()=>entries.value),issue,add,remove};
}
