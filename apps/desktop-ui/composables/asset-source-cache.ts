export function assetSourceCache(maxEntries:number,maxBytes:number){
 const entries=new Map<string,{promise:Promise<string>;bytes:number}>();let bytes=0;
 function remove(id:string){const value=entries.get(id);if(value){bytes-=value.bytes;entries.delete(id);}}
 function trim(){while(entries.size>maxEntries||bytes>maxBytes)remove(entries.keys().next().value!);}
 return {read(id:string,load:()=>Promise<string>){
  let entry=entries.get(id);if(entry){entries.delete(id);entries.set(id,entry);return entry.promise;}
  entry={bytes:0,promise:Promise.resolve().then(load)};const current=entry;entries.set(id,current);trim();
  void current.promise.then(source=>{if(entries.get(id)!==current)return;current.bytes=source.length*2;bytes+=current.bytes;trim();},()=>{if(entries.get(id)===current)remove(id);});return current.promise;
 }};
}
