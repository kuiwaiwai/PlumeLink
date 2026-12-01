import {parseHub,hubLimits,type HubDocument} from '../../../shared/hub/model';
import {invokeWithTimeout} from '../bridge';
import {readPetAsset} from './usePetLibrary';
import {readHubImage} from './useHubImages';
export const planPackageLimit=128*1024*1024;
function petAssets(document:HubDocument){
 const pages=[...document.pages,...(document.backup?.pages??[])];
 return [...new Set(pages.flatMap(page=>page.widgets.map(w=>w.options?.petAsset).filter((id):id is string=>!!id)))];
}
function imageAssets(document:HubDocument){return [...new Set([...document.pages,...(document.backup?.pages??[])].flatMap(page=>page.widgets.map(w=>w.options?.imageAsset).filter((id):id is string=>!!id)))];}
export async function exportPetPlan(document:HubDocument,name?:string){
 const ids=petAssets(document);
 const imageIds=imageAssets(document);
 if(!ids.length&&!imageIds.length&&!name)return JSON.stringify(document);
 const assets:Record<string,string>={};let size=JSON.stringify(document).length;
 for(const id of ids){const source=await readPetAsset(id);size+=source.length+id.length+8;if(size>planPackageLimit)throw Error('HuB 配置超出限制或包含无效内容。');assets[id]=source;}
 const images:Record<string,string>={};
 for(const id of imageIds){const source=await readHubImage(id);size+=source.length+id.length+8;if(size>planPackageLimit)throw Error('HuB 配置超出限制或包含无效内容。');images[id]=source;}
 const encoded=JSON.stringify({format:'plumelink-hub',version:1,...(name?{name}:{}),document,assets,...(imageIds.length?{images}:{})});
 if(encoded.length>planPackageLimit)throw Error('HuB 配置超出限制或包含无效内容。');
 return encoded;
}
export function importedPlanName(source:string,fallback:string){try{const data=JSON.parse(source);const name=data?.format==='plumelink-hub'?data.name:undefined;return typeof name==='string'&&name.trim()&&name.length<=48&&!/[\x00-\x1f\x7f]/.test(name)?name.trim():fallback;}catch{return fallback;}}
export async function importPetPlan(source:string){
 if(source.length>planPackageLimit)throw Error('HuB 配置超出限制或包含无效内容。');
 let data:unknown;try{data=JSON.parse(source);}catch{return null;}
 const bundle=data as {format?:string;version?:number;document?:unknown;assets?:Record<string,unknown>;images?:Record<string,unknown>};
 if(bundle?.format!=='plumelink-hub')return parseHub(source);
 if(bundle.version!==1||!bundle.assets||typeof bundle.assets!=='object'||Array.isArray(bundle.assets))return null;
 const document=parseHub(JSON.stringify(bundle.document));if(!document)return null;
 const ids=petAssets(document);
 if(Object.keys(bundle.assets).length!==ids.length||ids.length>hubLimits.widgets*2)return null;
 for(const id of ids){
  const image=bundle.assets[id];if(typeof image!=='string'||image.length>27962060)return null;
  const info=await invokeWithTimeout<{id:string}>('pet_asset_action',{action:'put',source:image});
  if(info.id!==id)return null;
 }
 const imageIds=imageAssets(document);
 if(bundle.images!==undefined&&(typeof bundle.images!=='object'||bundle.images===null||Array.isArray(bundle.images)))return null;
 if(Object.keys(bundle.images??{}).length!==imageIds.length||imageIds.length>hubLimits.widgets*2)return null;
 for(const id of imageIds){
  const source=bundle.images?.[id];if(typeof source!=='string'||source.length>4893388)return null;
  const info=await invokeWithTimeout<{id:string}>('pet_asset_action',{action:'image-put',source});if(info.id!==id)return null;
 }
 return document;
}
