import {assetSourceCache} from './asset-source-cache';
import {invokeWithTimeout} from '../bridge';
import {hubImageLimits,inspectGif,validImageDimensions,isGifImage,imageByteLimit} from '../../../shared/hub/image';
export type HubImageInfo={id:string;width:number;height:number;size:number;mime:string};
const sources=assetSourceCache(4,16*1024*1024);
export function readHubImage(id:string){return sources.read(id,()=>invokeWithTimeout<{source:string}>('pet_asset_action',{action:'image-read',id}).then(result=>result.source));}
export function imageDimensions(bytes:Uint8Array){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),at=(p:number,n:number)=>String.fromCharCode(...bytes.subarray(p,p+n));
 if(at(0,3)==='GIF')return inspectGif(bytes);
 if(bytes.length>=24&&at(1,3)==='PNG')return {width:view.getUint32(16),height:view.getUint32(20)};
 if(bytes.length>=26&&at(0,2)==='BM')return view.getUint32(14,true)===12?{width:view.getUint16(18,true),height:view.getUint16(20,true)}:{width:Math.abs(view.getInt32(18,true)),height:Math.abs(view.getInt32(22,true))};
 if(bytes.length>=30&&at(0,4)==='RIFF'&&at(8,4)==='WEBP'){
  if(at(12,4)==='VP8X')return {width:1+bytes[24]+bytes[25]*256+bytes[26]*65536,height:1+bytes[27]+bytes[28]*256+bytes[29]*65536};
  if(at(12,4)==='VP8L')return {width:1+bytes[21]+((bytes[22]&63)<<8),height:1+(bytes[22]>>6)+(bytes[23]<<2)+((bytes[24]&15)<<10)};
  if(at(12,4)==='VP8 ')return {width:view.getUint16(26,true)&16383,height:view.getUint16(28,true)&16383};
 }
 if(bytes[0]===255&&bytes[1]===216){
  let p=2;
  while(p+4<bytes.length){
   if(bytes[p++]!==255)break;
   while(bytes[p]===255)p++;
   const marker=bytes[p++];if(marker===218||marker===217)break;if(marker===1||marker>=208&&marker<=215)continue;
   const length=view.getUint16(p);if(length<2||p+length>bytes.length)break;
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&length>=7)return {width:view.getUint16(p+5),height:view.getUint16(p+3)};
   p+=length;
  }
 }
 throw Error('请选择 PNG、JPEG、WebP、BMP 或 GIF 图片。');
}
export async function importHubImage(file:File){
 const header=new Uint8Array(await file.slice(0,6).arrayBuffer());
 if(!file.size||file.size>imageByteLimit(header))throw Error(isGifImage(header)?'GIF 文件不能超过 3.5 MB。':'图片文件不能超过 2.5 MB。');
 const bytes=new Uint8Array(await file.arrayBuffer()),dimensions=imageDimensions(bytes);
 if(!validImageDimensions(dimensions.width,dimensions.height))throw Error('图片宽度和高度均不能超过 1000 像素。');
 const gif=isGifImage(bytes);
 let data='';for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const mime=gif?'image/gif':bytes[0]===255?'image/jpeg':bytes[0]===137?'image/png':bytes[0]===66?'image/bmp':'image/webp';
 const url='data:'+mime+';base64,'+btoa(data),image=new Image();
 try{
  image.src=url;await image.decode().catch(()=>{throw Error('图片无法读取，请重新选择。');});
  let source:string;
  if(gif)source=url;
  else{
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   const context=canvas.getContext('2d');if(!context)throw Error('图片无法读取，请重新选择。');
   context.drawImage(image,0,0);
   const encode=()=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('图片无法读取，请重新选择。')),'image/png'));
   let blob=await encode();
   for(let attempt=0;blob.size>hubImageLimits.bytes&&attempt<4;attempt++){
    const factor=Math.min(.9,Math.sqrt(hubImageLimits.bytes/blob.size)*.9);canvas.width=Math.max(1,Math.round(canvas.width*factor));canvas.height=Math.max(1,Math.round(canvas.height*factor));context.drawImage(image,0,0,canvas.width,canvas.height);blob=await encode();
   }
   canvas.width=canvas.height=0;
   if(blob.size>hubImageLimits.bytes)throw Error('图片处理后超过 2.5 MB，请缩小图片后重试。');
   source=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('图片无法读取，请重新选择。'));reader.onerror=reader.onabort=()=>reject(Error('图片无法读取，请重新选择。'));reader.readAsDataURL(blob);});
  }
  return await invokeWithTimeout<HubImageInfo>('pet_asset_action',{action:'image-put',source});
 }finally{image.src='';}
}
